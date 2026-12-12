import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// ============================================
// AUTOHEAL AI
// Supabase Product Image Upload Utility
// ============================================

const ROOT = process.cwd();

const ENV_FILE = path.join(ROOT, ".env");

const CATALOG_FILE = path.join(
  ROOT,
  "data",
  "product-catalog.json"
);

const REPORT_DIRECTORY = path.join(
  ROOT,
  "reports",
  "imports"
);

const REPORT_FILE = path.join(
  REPORT_DIRECTORY,
  "image-upload-report.json"
);

const EXPECTED_PRODUCTS = 200;

const MAX_RETRIES = 4;

const CONCURRENCY = 4;

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const sleep = (milliseconds) =>
  new Promise((resolve) =>
    setTimeout(resolve, milliseconds)
  );

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function sha256(buffer) {
  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");
}

// Load backend credentials privately.

function loadConfiguration() {
  assert(
    fs.existsSync(ENV_FILE),
    "Backend .env file not found."
  );

  process.loadEnvFile(ENV_FILE);

  const url =
    process.env.SUPABASE_URL?.trim();

  const secretKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  const bucket =
    process.env.SUPABASE_PRODUCT_BUCKET?.trim() ||
    "product-images";

  assert(
    url && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url),
    "Invalid SUPABASE_URL."
  );

  assert(
    secretKey &&
      secretKey.startsWith("sb_secret_"),
    "A valid backend Supabase secret key is required."
  );

  assert(
    bucket === "product-images",
    "Unexpected storage bucket."
  );

  return {
    url: url.replace(/\/+$/, ""),
    secretKey,
    bucket,
  };
}

// Load exported product catalog.

function loadCatalog() {
  assert(
    fs.existsSync(CATALOG_FILE),
    "Product catalog export not found."
  );

  const catalog = JSON.parse(
    fs.readFileSync(
      CATALOG_FILE,
      "utf8"
    )
  );

  assert(
    Array.isArray(catalog.products),
    "Invalid product catalog."
  );

  assert(
    catalog.products.length === EXPECTED_PRODUCTS,
    `Expected 200 products, found ${catalog.products.length}`
  );

  return catalog.products;
}

function encodeStoragePath(storagePath) {
  return storagePath
    .split("/")
    .map(encodeURIComponent)
    .join("/");
}

function getPublicUrl(config, storagePath) {
  return (
    `${config.url}/storage/v1/object/public/` +
    `${config.bucket}/` +
    encodeStoragePath(storagePath)
  );
}

// Validate every image before uploading.

function validateImages(products) {
  const ids = new Set();
  const paths = new Set();
  const hashes = new Set();

  for (const product of products) {
    const image = product.image;

    assert(
      /^prod-\d{3}$/.test(product.id),
      `Invalid product ID: ${product.id}`
    );

    assert(
      !ids.has(product.id),
      `Duplicate product ID: ${product.id}`
    );

    assert(
      image &&
        typeof image.localPath === "string",
      `Missing image: ${product.id}`
    );

    assert(
      new RegExp(
        `^${product.id}\\.(jpg|jpeg|png|webp)$`
      ).test(image.storagePath),
      `Invalid storage path: ${product.id}`
    );

    assert(
      fs.existsSync(image.localPath),
      `Image file missing: ${product.id}`
    );

    assert(
      !paths.has(image.storagePath),
      `Duplicate storage path: ${product.id}`
    );

    const buffer = fs.readFileSync(
      image.localPath
    );

    assert(
      buffer.length > 0 &&
        buffer.length <= MAX_IMAGE_SIZE,
      `Invalid image size: ${product.id}`
    );

    assert(
      [
        "image/jpeg",
        "image/png",
        "image/webp",
      ].includes(image.mimeType),
      `Invalid image format: ${product.id}`
    );

    const hash = sha256(buffer);

    assert(
      hash === image.sha256,
      `Image hash mismatch: ${product.id}`
    );

    assert(
      !hashes.has(hash),
      `Duplicate image hash: ${product.id}`
    );

    ids.add(product.id);
    paths.add(image.storagePath);
    hashes.add(hash);
  }

  console.log(
    `[VERIFIED] ${products.length} local images`
  );
}

// Verify that the target bucket exists.

async function verifyBucket(config) {
  const response = await fetch(
    `${config.url}/storage/v1/bucket/${config.bucket}`,
    {
      headers: {
        apikey: config.secretKey,
      },

      signal: AbortSignal.timeout(30000),
    }
  );

  assert(
    response.ok,
    `Storage bucket verification failed: HTTP ${response.status}`
  );

  const bucket = await response.json();

  assert(
    bucket.public === true,
    "The product-images bucket must be public."
  );

  console.log(
    "[CONNECTED] Supabase Storage"
  );

  console.log(
    `[VERIFIED] Bucket: ${config.bucket}`
  );
}

// Verify an uploaded image by downloading
// the public object and comparing its hash.

async function verifyRemoteImage(
  config,
  image
) {
  const publicUrl = getPublicUrl(
    config,
    image.storagePath
  );

  const response = await fetch(
    publicUrl,
    {
      cache: "no-store",

      signal: AbortSignal.timeout(60000),
    }
  );

  if (!response.ok) {
    await response.body?.cancel();

    return {
      valid: false,
      status: response.status,
    };
  }

  const buffer = Buffer.from(
    await response.arrayBuffer()
  );

  const remoteHash = sha256(buffer);

  return {
    valid: remoteHash === image.sha256,

    status: response.status,

    sha256: remoteHash,

    bytes: buffer.length,
  };
}

// Upload one image with retry protection.

async function uploadImage(
  config,
  product
) {
  const image = product.image;

  const publicUrl = getPublicUrl(
    config,
    image.storagePath
  );

  const uploadUrl =
    `${config.url}/storage/v1/object/` +
    `${config.bucket}/` +
    encodeStoragePath(image.storagePath);

  const buffer = fs.readFileSync(
    image.localPath
  );

  let lastError = null;

  for (
    let attempt = 1;
    attempt <= MAX_RETRIES;
    attempt++
  ) {
    try {
      // Check whether an identical object
      // is already available.

      const existing = await verifyRemoteImage(
        config,
        image
      );

      if (existing.valid) {
        return {
          success: true,

          status: "already_uploaded",

          productId: product.id,

          productName: product.name,

          storagePath: image.storagePath,

          publicUrl,

          sha256: image.sha256,

          bytes: image.bytes,
        };
      }

      if (existing.status === 200) {
        throw new Error(
          "Existing remote image has a different hash. Overwrite blocked."
        );
      }

      const response = await fetch(
        uploadUrl,
        {
          method: "POST",

          headers: {
            apikey: config.secretKey,

            "Content-Type": image.mimeType,

            "Cache-Control": "max-age=3600",

            "x-upsert": "false",
          },

          body: buffer,

          signal: AbortSignal.timeout(60000),
        }
      );

      const responseText =
        await response.text();

      if (!response.ok) {
        // Storage may report an existing
        // object after a previous upload.

        if (
          response.status === 409 ||
          /already exists|duplicate/i.test(
            responseText
          )
        ) {
          const duplicate =
            await verifyRemoteImage(
              config,
              image
            );

          if (duplicate.valid) {
            return {
              success: true,

              status: "already_uploaded",

              productId: product.id,

              productName: product.name,

              storagePath: image.storagePath,

              publicUrl,

              sha256: image.sha256,

              bytes: image.bytes,
            };
          }
        }

        throw new Error(
          `Upload failed: HTTP ${response.status}`
        );
      }

      const verified =
        await verifyRemoteImage(
          config,
          image
        );

      assert(
        verified.valid,
        "Remote image hash verification failed."
      );

      return {
        success: true,

        status: "uploaded",

        productId: product.id,

        productName: product.name,

        storagePath: image.storagePath,

        publicUrl,

        sha256: image.sha256,

        bytes: image.bytes,
      };

    } catch (error) {
      lastError = error.message;

      if (attempt < MAX_RETRIES) {
        await sleep(
          1000 * Math.pow(2, attempt - 1)
        );
      }
    }
  }

  return {
    success: false,

    status: "failed",

    productId: product.id,

    productName: product.name,

    storagePath: image.storagePath,

    error: lastError,
  };
}

// Save progress after each completed image.

function saveReport(results, config) {
  fs.mkdirSync(
    REPORT_DIRECTORY,
    { recursive: true }
  );

  const report = {
    version: "1.0.0",

    updatedAt: new Date().toISOString(),

    bucket: config.bucket,

    totalExpected: EXPECTED_PRODUCTS,

    totalProcessed: results.length,

    uploaded: results.filter(
      (item) => item.status === "uploaded"
    ).length,

    alreadyUploaded: results.filter(
      (item) =>
        item.status === "already_uploaded"
    ).length,

    failed: results.filter(
      (item) => !item.success
    ).length,

    images: [...results].sort(
      (a, b) =>
        a.productId.localeCompare(b.productId)
    ),
  };

  fs.writeFileSync(
    REPORT_FILE,
    JSON.stringify(report, null, 2),
    "utf8"
  );
}

// Process images in parallel with a
// limited number of concurrent requests.

async function main() {
  console.log("");
  console.log("======================================");
  console.log(" AUTOHEAL AI - SUPABASE IMAGE UPLOAD");
  console.log("======================================");
  console.log("");

  const config = loadConfiguration();

  const products = loadCatalog();

  validateImages(products);

  await verifyBucket(config);

  const results = [];

  let nextIndex = 0;

  let completed = 0;

  const startedAt = Date.now();

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= products.length) {
        return;
      }

      const product = products[index];

      const result = await uploadImage(
        config,
        product
      );

      results.push(result);

      completed++;

      const progress = (
        completed / products.length * 100
      ).toFixed(1);

      const label = result.success
        ? result.status === "already_uploaded"
          ? "EXISTS"
          : "UPLOADED"
        : "FAILED";

      console.log(
        `[${completed}/${products.length}] ` +
        `[${progress}%] ` +
        `[${label}] ` +
        `${product.id} - ${product.name}`
      );

      if (!result.success) {
        console.log(
          `  Error: ${result.error}`
        );
      }

      saveReport(results, config);
    }
  }

  await Promise.all(
    Array.from(
      { length: CONCURRENCY },
      () => worker()
    )
  );

  const uploaded = results.filter(
    (item) => item.status === "uploaded"
  ).length;

  const alreadyUploaded = results.filter(
    (item) =>
      item.status === "already_uploaded"
  ).length;

  const failed = results.filter(
    (item) => !item.success
  );

  const verified = results.filter(
    (item) => item.success
  );

  const duration = (
    (Date.now() - startedAt) / 1000
  ).toFixed(1);

  console.log("");
  console.log("======================================");
  console.log(" IMAGE UPLOAD SUMMARY");
  console.log("======================================");

  console.log(
    `Total images      : ${products.length}`
  );

  console.log(
    `New uploads       : ${uploaded}`
  );

  console.log(
    `Already uploaded  : ${alreadyUploaded}`
  );

  console.log(
    `Verified images   : ${verified.length}`
  );

  console.log(
    `Failed images     : ${failed.length}`
  );

  console.log(
    `Duration          : ${duration} seconds`
  );

  console.log("");
  console.log(`Report: ${REPORT_FILE}`);

  if (failed.length > 0) {
    console.log("");
    console.log("FAILED PRODUCTS:");

    for (const item of failed) {
      console.log(
        ` - ${item.productId}: ${item.error}`
      );
    }

    console.log("");
    console.log(
      "Run the script again to retry failed images."
    );

    process.exitCode = 1;
  } else {
    console.log("");
    console.log(
      "ALL 200 IMAGES UPLOADED AND VERIFIED."
    );

    console.log(
      "Ready for product database import."
    );
  }

  console.log("======================================");
}

main().catch((error) => {
  console.error("");
  console.error("IMAGE UPLOAD FAILED");
  console.error(error.message);

  process.exitCode = 1;
});