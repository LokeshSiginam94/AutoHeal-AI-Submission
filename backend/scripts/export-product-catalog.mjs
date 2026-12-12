import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
import { createRequire } from "node:module";

// ============================================
// AUTOHEAL AI
// Product Catalog Export Utility
// ============================================

const BACKEND_ROOT = process.cwd();

const CUSTOMER_ROOT = path.resolve(
  BACKEND_ROOT,
  "../customer"
);

const SOURCE_FILE = path.join(
  CUSTOMER_ROOT,
  "src",
  "constants",
  "products.ts"
);

const IMAGE_DIRECTORY = path.join(
  CUSTOMER_ROOT,
  "assets",
  "images",
  "products"
);

const MANIFEST_FILE = path.join(
  IMAGE_DIRECTORY,
  "image-manifest.json"
);

const OUTPUT_DIRECTORY = path.join(
  BACKEND_ROOT,
  "data"
);

const OUTPUT_FILE = path.join(
  OUTPUT_DIRECTORY,
  "product-catalog.json"
);

const EXPECTED_PRODUCTS = 200;

const ALLOWED_CATEGORIES = new Set([
  "electronics",
  "fashion",
  "home-living",
  "beauty",
  "sports-fitness",
  "accessories",
]);

const MIME_TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function requireFile(filePath) {
  assert(
    fs.existsSync(filePath) &&
      fs.statSync(filePath).isFile(),
    `Required file missing: ${filePath}`
  );
}

function sha256(buffer) {
  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");
}

function loadProducts() {
  requireFile(SOURCE_FILE);

  const customerRequire = createRequire(
    path.join(CUSTOMER_ROOT, "package.json")
  );

  const ts = customerRequire("typescript");

  const source = fs.readFileSync(
    SOURCE_FILE,
    "utf8"
  );

  const compiled = ts.transpileModule(
    source,
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }
  );

  const moduleObject = {
    exports: {},
  };

  function restrictedRequire(moduleName) {
    if (
      moduleName === "./productImages" ||
      moduleName === "./productImages.ts"
    ) {
      return {
        getProductImageUrl: (
          productId,
          fallbackUrl
        ) => fallbackUrl,

        getProductImageAsset: () => undefined,
      };
    }

    throw new Error(
      `Unexpected catalog dependency: ${moduleName}`
    );
  }

  const sandbox = {
    module: moduleObject,
    exports: moduleObject.exports,
    require: restrictedRequire,
    console,
  };

  vm.runInNewContext(
    compiled.outputText,
    sandbox,
    {
      filename: SOURCE_FILE,
      timeout: 10000,
    }
  );

  const products =
    moduleObject.exports.DEMO_PRODUCTS;

  assert(
    Array.isArray(products),
    "DEMO_PRODUCTS export was not found."
  );

  return products;
}

function loadImageManifest() {
  requireFile(MANIFEST_FILE);

  const parsed = JSON.parse(
    fs.readFileSync(
      MANIFEST_FILE,
      "utf8"
    )
  );

  const records = Array.isArray(parsed)
    ? parsed
    : parsed.images ?? parsed.products;

  assert(
    Array.isArray(records),
    "Invalid image manifest format."
  );

  const manifest = new Map();

  for (const record of records) {
    assert(
      typeof record.productId === "string",
      "Manifest record has no product ID."
    );

    assert(
      !manifest.has(record.productId),
      `Duplicate manifest ID: ${record.productId}`
    );

    manifest.set(
      record.productId,
      record
    );
  }

  return manifest;
}

function validateProduct(product) {
  assert(
    /^prod-\d{3}$/.test(product.id),
    `Invalid product ID: ${product.id}`
  );

  assert(
    typeof product.name === "string" &&
      product.name.trim().length > 0,
    `Missing product name: ${product.id}`
  );

  assert(
    typeof product.sku === "string" &&
      product.sku.trim().length > 0,
    `Missing SKU: ${product.id}`
  );

  assert(
    typeof product.slug === "string" &&
      product.slug.trim().length > 0,
    `Missing slug: ${product.id}`
  );

  assert(
    ALLOWED_CATEGORIES.has(product.category),
    `Invalid category: ${product.id}`
  );

  assert(
    Number.isFinite(product.price) &&
      product.price >= 0,
    `Invalid price: ${product.id}`
  );

  assert(
    product.originalPrice === null ||
      (
        Number.isFinite(product.originalPrice) &&
        product.originalPrice >= product.price
      ),
    `Invalid original price: ${product.id}`
  );

  assert(
    Number.isInteger(product.stock) &&
      product.stock >= 0,
    `Invalid stock: ${product.id}`
  );

  assert(
    product.currency === "INR",
    `Invalid currency: ${product.id}`
  );

  assert(
    Number.isFinite(product.rating) &&
      product.rating >= 0 &&
      product.rating <= 5,
    `Invalid rating: ${product.id}`
  );

  assert(
    Number.isInteger(product.reviewCount) &&
      product.reviewCount >= 0,
    `Invalid review count: ${product.id}`
  );

  assert(
    [
      "active",
      "inactive",
      "out_of_stock",
    ].includes(product.status),
    `Invalid status: ${product.id}`
  );
}

function prepareImage(product, record) {
  assert(
    record,
    `Missing image manifest: ${product.id}`
  );

  assert(
    typeof record.filename === "string",
    `Missing image filename: ${product.id}`
  );

  assert(
    record.filename === path.basename(record.filename),
    `Unsafe image filename: ${product.id}`
  );

  const imagePath = path.join(
    IMAGE_DIRECTORY,
    record.filename
  );

  requireFile(imagePath);

  const extension = path
    .extname(record.filename)
    .toLowerCase();

  const mimeType = MIME_TYPES[extension];

  assert(
    mimeType,
    `Unsupported image format: ${record.filename}`
  );

  const buffer = fs.readFileSync(imagePath);

  assert(
    buffer.length > 0,
    `Empty image: ${record.filename}`
  );

  assert(
    buffer.length <= MAX_IMAGE_SIZE,
    `Image exceeds 5 MB: ${record.filename}`
  );

  const hash = sha256(buffer);

  if (record.sha256) {
    assert(
      hash === record.sha256.toLowerCase(),
      `Image hash mismatch: ${record.filename}`
    );
  }

  return {
    productId: product.id,

    filename: record.filename,

    localPath: imagePath,

    storagePath:
      `${product.id}${extension}`,

    mimeType,

    bytes: buffer.length,

    sha256: hash,

    alt: product.name,

    source: record.source ?? null,

    sourceTitle: record.sourceTitle ?? null,

    sourceUrl: record.sourceUrl ?? null,

    originalImageUrl:
      record.originalImageUrl ?? null,

    license: record.license ?? null,

    licenseUrl: record.licenseUrl ?? null,

    artist: record.artist ?? null,

    credit: record.credit ?? null,

    reviewRequired:
      record.reviewRequired ?? null,
  };
}

function main() {
  console.log("");
  console.log("======================================");
  console.log(" AUTOHEAL AI - PRODUCT CATALOG EXPORT");
  console.log("======================================");
  console.log("");

  const products = loadProducts();

  const manifest = loadImageManifest();

  assert(
    products.length === EXPECTED_PRODUCTS,
    `Expected 200 products, found ${products.length}`
  );

  const ids = new Set();
  const skus = new Set();
  const slugs = new Set();
  const hashes = new Set();

  const categoryCounts = {};

  const exportedProducts = [];

  let totalImageBytes = 0;
  let totalStock = 0;
  let totalVariants = 0;

  for (const product of products) {
    validateProduct(product);

    assert(
      !ids.has(product.id),
      `Duplicate product ID: ${product.id}`
    );

    assert(
      !skus.has(product.sku),
      `Duplicate SKU: ${product.sku}`
    );

    assert(
      !slugs.has(product.slug),
      `Duplicate slug: ${product.slug}`
    );

    ids.add(product.id);
    skus.add(product.sku);
    slugs.add(product.slug);

    const image = prepareImage(
      product,
      manifest.get(product.id)
    );

    assert(
      !hashes.has(image.sha256),
      `Duplicate image detected: ${product.id}`
    );

    hashes.add(image.sha256);

    categoryCounts[product.category] =
      (categoryCounts[product.category] ?? 0) + 1;

    totalImageBytes += image.bytes;
    totalStock += product.stock;

    totalVariants +=
      product.variants?.length ?? 0;

    exportedProducts.push({
      id: product.id,

      sku: product.sku,

      slug: product.slug,

      name: product.name,

      brand: product.brand,

      description: product.description,

      shortDescription:
        product.shortDescription,

      category: product.category,

      price: product.price,

      originalPrice:
        product.originalPrice,

      currency: product.currency,

      rating: product.rating,

      reviewCount: product.reviewCount,

      stock: product.stock,

      status: product.status,

      featured: product.featured,

      bestseller: product.bestseller,

      newArrival: product.newArrival,

      tags: product.tags ?? [],

      specifications:
        product.specifications ?? [],

      variants: product.variants ?? [],

      image,

      createdAt: product.createdAt,

      updatedAt: product.updatedAt,
    });

    console.log(
      `[VERIFIED] ${product.id} - ${product.name}`
    );
  }

  for (
    let index = 1;
    index <= EXPECTED_PRODUCTS;
    index++
  ) {
    const expectedId =
      `prod-${String(index).padStart(3, "0")}`;

    assert(
      ids.has(expectedId),
      `Missing expected product: ${expectedId}`
    );
  }

  fs.mkdirSync(
    OUTPUT_DIRECTORY,
    { recursive: true }
  );

  const result = {
    version: "1.0.0",

    exportedAt:
      new Date().toISOString(),

    source: "AutoHeal Customer Catalog",

    statistics: {
      totalProducts:
        exportedProducts.length,

      totalCategories:
        Object.keys(categoryCounts).length,

      totalImages: hashes.size,

      totalVariants,

      totalStock,

      totalImageBytes,

      categoryCounts,
    },

    products: exportedProducts,
  };

  fs.writeFileSync(
    OUTPUT_FILE,
    JSON.stringify(result, null, 2),
    "utf8"
  );

  console.log("");
  console.log("======================================");
  console.log(" PRODUCT EXPORT SUCCESSFUL");
  console.log("======================================");

  console.log(
    `Total products    : ${exportedProducts.length}`
  );

  console.log(
    `Unique images     : ${hashes.size}`
  );

  console.log(
    `Categories        : ${Object.keys(categoryCounts).length}`
  );

  console.log(
    `Total variants    : ${totalVariants}`
  );

  console.log(
    `Total stock       : ${totalStock}`
  );

  console.log(
    `Image size        : ${(totalImageBytes / 1024 / 1024).toFixed(2)} MB`
  );

  console.log("");
  console.log("CATEGORY BREAKDOWN");
  console.log("--------------------------------------");

  for (
    const [category, count]
    of Object.entries(categoryCounts)
  ) {
    console.log(
      `${category.padEnd(20)} ${count}`
    );
  }

  console.log("");
  console.log(`Export file: ${OUTPUT_FILE}`);
  console.log("");
  console.log("Duplicate product IDs : 0");
  console.log("Duplicate SKUs        : 0");
  console.log("Duplicate slugs       : 0");
  console.log("Duplicate image hashes: 0");
  console.log("Missing images        : 0");
  console.log("");
  console.log("Ready for Supabase import.");
  console.log("======================================");
}

try {
  main();
} catch (error) {
  console.error("");
  console.error("======================================");
  console.error(" PRODUCT EXPORT FAILED");
  console.error("======================================");
  console.error(error.message);
  console.error("");
  process.exitCode = 1;
}