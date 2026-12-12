import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const IMAGE_DIR = path.join(
  ROOT,
  "assets",
  "images",
  "products"
);

const MANIFEST = path.join(
  IMAGE_DIR,
  "image-manifest.json"
);

const FAILED = path.join(
  IMAGE_DIR,
  "failed-products.json"
);

const CONFIG = {
  totalProducts: 200,
  timeout: 25000,
  delay: 1500,
  minimumBytes: 4000,
  maximumBytes: 8000000,
  searchLimit: 20,
};

const USER_AGENT =
  "AutoHealDemoCatalog/2.0 educational project";

const usedHashes = new Set();
const usedUrls = new Set();

const searchCache = new Map();

const sleep = (ms) =>
  new Promise((resolve) =>
    setTimeout(resolve, ms)
  );

const SEARCH_GROUPS = [
  [/smartphone/i, "smartphone"],
  [/laptop|notebook/i, "laptop computer"],
  [/keyboard/i, "computer keyboard"],
  [/gaming mouse/i, "gaming mouse"],
  [/mouse/i, "computer mouse"],
  [/earbuds/i, "wireless earbuds"],
  [/headphones|headset/i, "headphones"],
  [/smartwatch/i, "smartwatch"],
  [/fitness band/i, "fitness tracker"],
  [/speaker/i, "bluetooth speaker"],
  [/monitor/i, "computer monitor"],
  [/camera/i, "digital camera"],

  [/black tee/i, "black t-shirt"],
  [/white tee/i, "white t-shirt"],
  [/graphic t-shirt/i, "graphic t-shirt"],
  [/polo/i, "polo shirt"],
  [/t-shirt|crew neck/i, "t-shirt"],
  [/black denim/i, "black jeans"],
  [/jeans|denim/i, "denim jeans"],
  [/checked.*shirt/i, "plaid shirt"],
  [/shirt/i, "button shirt"],
  [/jacket/i, "jacket"],
  [/hoodie/i, "hoodie"],
  [/floral.*dress/i, "floral dress"],
  [/evening dress/i, "evening dress"],
  [/maxi dress/i, "maxi dress"],
  [/dress/i, "summer dress"],
  [/white sneakers/i, "white sneakers"],
  [/canvas shoes/i, "canvas sneakers"],
  [/running shoes/i, "running shoes"],
  [/training shoes|training sneakers/i, "athletic shoes"],
  [/walking shoes/i, "walking shoes"],
  [/sneakers|shoes/i, "sneakers"],

  [/office chair/i, "office chair"],
  [/dining chair/i, "dining chair"],
  [/chair/i, "armchair"],
  [/sofa/i, "sofa"],
  [/coffee table/i, "coffee table"],
  [/side table/i, "side table"],
  [/study desk/i, "writing desk"],
  [/dining table/i, "dining table"],
  [/console table/i, "console table"],
  [/desk lamp/i, "desk lamp"],
  [/lamp/i, "table lamp"],
  [/succulent/i, "potted succulent"],
  [/planter/i, "ceramic plant pot"],
  [/plant/i, "potted houseplant"],
  [/cookware/i, "cooking pots pans"],
  [/kitchen/i, "kitchen utensils"],
  [/dining set/i, "dinnerware plates"],
  [/cushion|pillow/i, "decorative cushion"],

  [/cleanser/i, "facial cleanser"],
  [/moisturizer/i, "face moisturizer"],
  [/sunscreen/i, "sunscreen bottle"],
  [/serum/i, "cosmetic serum bottle"],
  [/toner/i, "facial toner"],
  [/cream/i, "cosmetic cream"],
  [/scrub/i, "facial scrub"],
  [/lotion/i, "body lotion"],
  [/body wash/i, "shower gel"],
  [/skincare/i, "skincare products"],
  [/lipstick|lip collection/i, "lipstick"],
  [/foundation/i, "makeup foundation"],
  [/concealer/i, "makeup concealer"],
  [/brush set/i, "makeup brushes"],
  [/eyeshadow/i, "eyeshadow palette"],
  [/blush/i, "cosmetic blush"],
  [/makeup|beauty collection/i, "makeup cosmetics"],
  [/perfume|fragrance|parfum/i, "perfume bottle"],

  [/yoga mat/i, "yoga mat"],
  [/yoga/i, "yoga equipment"],
  [/dumbbell/i, "dumbbells"],
  [/weight kit/i, "exercise weights"],
  [/resistance/i, "resistance bands"],
  [/workout|fitness kit|training set/i, "exercise equipment"],
  [/mountain bicycle/i, "mountain bike"],
  [/road bicycle/i, "road bicycle"],
  [/bicycle/i, "bicycle"],
  [/bottle/i, "sports water bottle"],

  [/backpack|daypack/i, "backpack"],
  [/tote bag/i, "tote bag"],
  [/crossbody/i, "crossbody bag"],
  [/shoulder bag/i, "shoulder bag"],
  [/handbag/i, "handbag"],
  [/aviator/i, "aviator sunglasses"],
  [/sunglasses|eyewear/i, "sunglasses"],
  [/card holder/i, "leather card holder"],
  [/wallet/i, "wallet"],
  [/necklace/i, "necklace"],
  [/bracelet/i, "bracelet"],
  [/jewellery/i, "jewelry set"],
  [/cap/i, "baseball cap"],
];

const BRAND_WORDS = [
  "Studio",
  "Pulse",
  "Stride",
  "Carry",
  "Forma",
  "Bloom",
  "Focus",
  "Sol",
  "Essential",
  "Nova",
  "PixelWave",
  "Orbit",
  "Vertex",
  "NovaBook",
  "Urban",
  "Aura",
  "Glow",
  "Leaf",
  "Nest",
  "Motion",
  "Trail",
];

function hash(buffer) {
  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");
}

function clean(value = "") {
  return String(value)
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeUrl(value) {
  try {
    const url = new URL(value);

    url.search = "";
    url.hash = "";

    return url.href;
  } catch {
    return value;
  }
}

async function request(url) {
  await sleep(CONFIG.delay);

  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "*/*",
    },
    signal: AbortSignal.timeout(
      CONFIG.timeout
    ),
  });

  if (response.status === 429) {
    const retryAfter = Number(
      response.headers.get("retry-after")
    );

    const wait = Number.isFinite(retryAfter) &&
      retryAfter > 0
      ? Math.min(retryAfter * 1000, 120000)
      : 30000;

    console.log(
      `  Rate limited. Waiting ${wait / 1000}s.`
    );

    await sleep(wait);

    throw new Error("HTTP 429");
  }

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}`
    );
  }

  return response;
}

function getQueries(product) {
  let specific = product.name;

  for (const brand of BRAND_WORDS) {
    const pattern = new RegExp(
      `^${brand}\\s+`,
      "i"
    );

    if (pattern.test(specific)) {
      specific = specific.replace(
        pattern,
        ""
      );

      break;
    }
  }

  specific = specific
    .replace(
      /\b(premium|everyday|professional|classic|signature|complete|elite|ultra|modern|minimal|nordic|compact|essential)\b/gi,
      ""
    )
    .replace(/\s+/g, " ")
    .trim();

  const group = SEARCH_GROUPS.find(
    ([pattern]) =>
      pattern.test(product.name)
  );

  const broad = group
    ? group[1]
    : specific;

  return [
    ...new Set([
      specific,
      broad,
    ].filter(Boolean)),
  ];
}

function isAllowedLicense(value) {
  return /^(CC0|Public domain|CC BY [\d.]+|CC BY-SA [\d.]+)$/i
    .test(value.trim());
}

function imageExtension(type) {
  if (type.includes("image/jpeg")) {
    return "jpg";
  }

  if (type.includes("image/png")) {
    return "png";
  }

  if (type.includes("image/webp")) {
    return "webp";
  }

  return null;
}

function validImageSignature(
  buffer,
  extension
) {
  if (extension === "jpg") {
    return buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff;
  }

  if (extension === "png") {
    return buffer
      .subarray(0, 8)
      .equals(
        Buffer.from([
          137, 80, 78, 71,
          13, 10, 26, 10,
        ])
      );
  }

  if (extension === "webp") {
    return buffer
      .subarray(0, 4)
      .toString() === "RIFF" &&
      buffer
        .subarray(8, 12)
        .toString() === "WEBP";
  }

  return false;
}

async function searchCommons(query) {
  const key = `commons:${query}`;

  if (searchCache.has(key)) {
    return searchCache.get(key);
  }

  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "6",
    gsrlimit: String(
      CONFIG.searchLimit
    ),
    prop: "imageinfo",
    iiprop: "url|mime|size|extmetadata",
    iiurlwidth: "640",
    format: "json",
    formatversion: "2",
  });

  const response = await request(
    "https://commons.wikimedia.org/w/api.php?" +
    params.toString()
  );

  const data = await response.json();

  const results = (
    data.query?.pages ?? []
  ).flatMap((page) => {
    const info = page.imageinfo?.[0];

    if (!info) {
      return [];
    }

    const metadata =
      info.extmetadata ?? {};

    return [{
      title: page.title,

      url:
        info.thumburl ?? info.url,

      originalUrl: info.url,

      sourceUrl:
        info.descriptionurl ?? info.url,

      width: info.width,
      height: info.height,

      license: clean(
        metadata.LicenseShortName?.value
      ),

      licenseUrl: clean(
        metadata.LicenseUrl?.value
      ),

      artist: clean(
        metadata.Artist?.value
      ),

      credit: clean(
        metadata.Credit?.value
      ),

      source: "Wikimedia Commons",
    }];
  });

  searchCache.set(key, results);

  return results;
}

async function searchOpenverse(query) {
  const key = `openverse:${query}`;

  if (searchCache.has(key)) {
    return searchCache.get(key);
  }

  const params = new URLSearchParams({
    q: query,
    page_size: String(
      CONFIG.searchLimit
    ),
    license: "cc0,pdm,by,by-sa",
    mature: "false",
  });

  const response = await request(
    "https://api.openverse.org/v1/images/?" +
    params.toString()
  );

  const data = await response.json();

  const results = (
    data.results ?? []
  ).map((item) => {
    let license = "";

    switch (item.license) {
      case "cc0":
        license = "CC0";
        break;

      case "pdm":
        license = "Public domain";
        break;

      case "by":
        license =
          `CC BY ${item.license_version}`;
        break;

      case "by-sa":
        license =
          `CC BY-SA ${item.license_version}`;
        break;
    }

    return {
      title: item.title ?? "",

      url:
        item.thumbnail ?? item.url,

      originalUrl: item.url,

      sourceUrl:
        item.foreign_landing_url ??
        item.url,

      width: item.width,
      height: item.height,

      license,

      licenseUrl:
        item.license_url ?? "",

      artist:
        item.creator ?? "",

      credit:
        item.attribution ?? "",

      source: "Openverse",
    };
  });

  searchCache.set(key, results);

  return results;
}

function scoreCandidate(candidate, query) {
  const title =
    candidate.title.toLowerCase();

  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter(
      (word) => word.length > 2
    );

  let score = 0;

  for (const word of words) {
    if (title.includes(word)) {
      score += 10;
    }
  }

  if (
    title.includes(
      query.toLowerCase()
    )
  ) {
    score += 25;
  }

  if (
    /\b(logo|diagram|map|screenshot|certificate|document|icon|advertisement)\b/i
      .test(title)
  ) {
    return -100;
  }

  if (
    /\b(white background|product|isolated|studio)\b/i
      .test(title)
  ) {
    score += 5;
  }

  return score;
}

async function download(
  product,
  candidate,
  query
) {
  if (
    !candidate.url ||
    !candidate.originalUrl
  ) {
    return null;
  }

  if (
    !isAllowedLicense(
      candidate.license
    )
  ) {
    return null;
  }

  if (
    candidate.width &&
    candidate.width < 300
  ) {
    return null;
  }

  if (
    candidate.height &&
    candidate.height < 250
  ) {
    return null;
  }

  const originalKey =
    normalizeUrl(
      candidate.originalUrl
    );

  const downloadKey =
    normalizeUrl(
      candidate.url
    );

  if (
    usedUrls.has(originalKey) ||
    usedUrls.has(downloadKey)
  ) {
    return null;
  }

  const response = await request(
    candidate.url
  );

  const type =
    response.headers.get(
      "content-type"
    ) ?? "";

  const extension =
    imageExtension(type);

  if (!extension) {
    return null;
  }

  const declaredSize = Number(
    response.headers.get(
      "content-length"
    )
  );

  if (
    declaredSize >
    CONFIG.maximumBytes
  ) {
    return null;
  }

  const buffer = Buffer.from(
    await response.arrayBuffer()
  );

  if (
    buffer.length <
      CONFIG.minimumBytes ||
    buffer.length >
      CONFIG.maximumBytes
  ) {
    return null;
  }

  if (
    !validImageSignature(
      buffer,
      extension
    )
  ) {
    return null;
  }

  const sha256 = hash(buffer);

  if (usedHashes.has(sha256)) {
    return null;
  }

  const filename =
    `${product.id}.${extension}`;

  await fs.writeFile(
    path.join(
      IMAGE_DIR,
      filename
    ),
    buffer
  );

  usedHashes.add(sha256);

  usedUrls.add(originalKey);

  usedUrls.add(downloadKey);

  return {
    productId: product.id,

    productName: product.name,

    filename,

    searchQuery: query,

    sourceTitle:
      candidate.title,

    sourceUrl:
      candidate.sourceUrl,

    originalImageUrl:
      candidate.originalUrl,

    downloadUrl:
      candidate.url,

    source:
      candidate.source,

    license:
      candidate.license,

    licenseUrl:
      candidate.licenseUrl,

    artist:
      candidate.artist,

    credit:
      candidate.credit,

    sha256,

    bytes:
      buffer.length,

    reviewRequired: true,
  };
}

async function findImage(product) {
  const queries =
    getQueries(product);

  const sources = [
    {
      name: "Wikimedia",
      search: searchCommons,
    },
    {
      name: "Openverse",
      search: searchOpenverse,
    },
  ];

  for (const query of queries) {
    for (const source of sources) {
      let candidates = [];

      try {
        candidates =
          await source.search(query);
      } catch (error) {
        console.log(
          `  ${source.name}: ${error.message}`
        );

        continue;
      }

      const ranked = candidates
        .map((candidate) => ({
          candidate,

          score: scoreCandidate(
            candidate,
            query
          ),
        }))
        .filter(
          (item) => item.score > 0
        )
        .sort(
          (a, b) =>
            b.score - a.score
        );

      for (
        const { candidate } of ranked
      ) {
        try {
          const result =
            await download(
              product,
              candidate,
              query
            );

          if (result) {
            return result;
          }
        } catch {
          // Continue to next candidate.
        }
      }
    }
  }

  return null;
}

async function readJson(filename) {
  const content =
    await fs.readFile(
      filename,
      "utf8"
    );

  return JSON.parse(content);
}

async function saveJson(
  filename,
  value
) {
  await fs.writeFile(
    filename,
    JSON.stringify(
      value,
      null,
      2
    ),
    "utf8"
  );
}

async function validateExisting(
  records
) {
  const valid = [];

  const ids = new Set();

  for (const record of records) {
    if (
      !/^prod-\d{3}\.(jpg|png|webp)$/
        .test(record.filename)
    ) {
      continue;
    }

    if (
      ids.has(record.productId)
    ) {
      continue;
    }

    try {
      const buffer =
        await fs.readFile(
          path.join(
            IMAGE_DIR,
            record.filename
          )
        );

      const sha256 =
        hash(buffer);

      if (
        sha256 !== record.sha256 ||
        usedHashes.has(sha256)
      ) {
        continue;
      }

      usedHashes.add(sha256);

      usedUrls.add(
        normalizeUrl(
          record.originalImageUrl
        )
      );

      usedUrls.add(
        normalizeUrl(
          record.downloadUrl
        )
      );

      ids.add(record.productId);

      valid.push(record);
    } catch {
      console.log(
        `Invalid existing file: ${record.filename}`
      );
    }
  }

  return valid;
}

async function saveCredits(records) {
  const credits = records
    .map((record) =>
      [
        record.productName,

        `Image: ${record.filename}`,

        `Title: ${record.sourceTitle}`,

        `Artist: ${record.artist}`,

        `Credit: ${record.credit}`,

        `License: ${record.license}`,

        `License URL: ${record.licenseUrl}`,

        `Source: ${record.sourceUrl}`,

        "",
      ].join("\n")
    )
    .join("\n");

  await fs.writeFile(
    path.join(
      IMAGE_DIR,
      "IMAGE-CREDITS.txt"
    ),
    credits,
    "utf8"
  );
}

async function main() {
  console.log(
    "\n======================================"
  );

  console.log(
    " AUTOHEAL IMAGE SETUP V2"
  );

  console.log(
    "======================================\n"
  );

  const previousRecords =
    await readJson(MANIFEST);

  const previousFailures =
    await readJson(FAILED);

  const records =
    await validateExisting(
      previousRecords
    );

  const completed =
    new Set(
      records.map(
        (record) =>
          record.productId
      )
    );

  const pendingMap = new Map();

  for (
    const product of previousFailures
  ) {
    if (!completed.has(product.id)) {
      pendingMap.set(
        product.id,
        product
      );
    }
  }

  for (
    const record of previousRecords
  ) {
    if (
      !completed.has(
        record.productId
      )
    ) {
      pendingMap.set(
        record.productId,
        {
          id: record.productId,

          name: record.productName,
        }
      );
    }
  }

  const pending =
    [...pendingMap.values()];

  if (
    records.length +
      pending.length !==
    CONFIG.totalProducts
  ) {
    throw new Error(
      "Catalog count mismatch. Existing files were not modified."
    );
  }

  console.log(
    `Preserved images: ${records.length}`
  );

  console.log(
    `Remaining products: ${pending.length}`
  );

  console.log(
    "Sources: Wikimedia Commons + Openverse\n"
  );

  const failures = [];

  for (
    let index = 0;
    index < pending.length;
    index++
  ) {
    const product =
      pending[index];

    console.log(
      `[${index + 1}/${pending.length}] ${product.name}`
    );

    const result =
      await findImage(product);

    if (result) {
      records.push(result);

      completed.add(product.id);

      console.log(
        `  SUCCESS: ${result.filename}`
      );

      console.log(
        `  Source: ${result.source}`
      );
    } else {
      failures.push(product);

      console.log(
        "  No suitable candidate found."
      );
    }

    await saveJson(
      MANIFEST,
      records
    );

    await saveJson(
      FAILED,
      [
        ...failures,
        ...pending.slice(index + 1),
      ]
    );
  }

  await saveCredits(records);

  console.log(
    "\n======================================"
  );

  console.log(
    " FINAL IMAGE DOWNLOAD REPORT"
  );

  console.log(
    "======================================"
  );

  console.log(
    `Total products: ${CONFIG.totalProducts}`
  );

  console.log(
    `Downloaded images: ${records.length}`
  );

  console.log(
    `Unique file hashes: ${usedHashes.size}`
  );

  console.log(
    `Missing images: ${failures.length}`
  );

  console.log(
    `Completion: ${(
      records.length /
      CONFIG.totalProducts *
      100
    ).toFixed(1)}%`
  );

  console.log(
    `Image directory: ${IMAGE_DIR}`
  );

  console.log(
    "\nExisting products.ts remains unchanged."
  );

  console.log(
    "Image relevance and licensing require review."
  );

  console.log(
    "\nImage setup finished."
  );
}

main().catch((error) => {
  console.error(
    "\nSETUP ERROR:",
    error.message
  );

  process.exitCode = 1;
});