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

const MANIFEST_FILE = path.join(
  IMAGE_DIR,
  "image-manifest.json"
);

const CONSTANTS_DIR = path.join(
  ROOT,
  "src",
  "constants"
);

const CATALOG_FILE = path.join(
  CONSTANTS_DIR,
  "products.ts"
);

const MAPPING_FILE = path.join(
  CONSTANTS_DIR,
  "productImages.ts"
);

const BACKUP_DIR = path.join(
  ROOT,
  "backup"
);

const BACKUP_FILE = path.join(
  BACKUP_DIR,
  "products-before-image-integration.ts.bak"
);

const EXPECTED_PRODUCTS = 200;

function sha256(buffer) {
  return crypto
    .createHash("sha256")
    .update(buffer)
    .digest("hex");
}

async function exists(filename) {
  try {
    await fs.access(filename);
    return true;
  } catch {
    return false;
  }
}

async function readManifest() {
  const content = await fs.readFile(
    MANIFEST_FILE,
    "utf8"
  );

  const records = JSON.parse(content);

  if (!Array.isArray(records)) {
    throw new Error(
      "Invalid image manifest."
    );
  }

  if (
    records.length !== EXPECTED_PRODUCTS
  ) {
    throw new Error(
      `Expected 200 images, found ${records.length}.`
    );
  }

  return records;
}

async function validateImages(records) {
  const ids = new Set();
  const filenames = new Set();
  const hashes = new Set();

  for (const record of records) {
    if (
      !/^prod-\d{3}$/.test(
        record.productId
      )
    ) {
      throw new Error(
        `Invalid product ID: ${record.productId}`
      );
    }

    if (
      !/^prod-\d{3}\.(jpg|jpeg|png|webp)$/i
        .test(record.filename)
    ) {
      throw new Error(
        `Invalid filename: ${record.filename}`
      );
    }

    const expectedFilename =
      record.filename.split(".")[0];

    if (
      expectedFilename !==
      record.productId
    ) {
      throw new Error(
        `Image ID mismatch: ${record.filename}`
      );
    }

    if (ids.has(record.productId)) {
      throw new Error(
        `Duplicate product ID: ${record.productId}`
      );
    }

    if (
      filenames.has(record.filename)
    ) {
      throw new Error(
        `Duplicate filename: ${record.filename}`
      );
    }

    const imagePath = path.join(
      IMAGE_DIR,
      record.filename
    );

    if (!(await exists(imagePath))) {
      throw new Error(
        `Missing image: ${record.filename}`
      );
    }

    const buffer = await fs.readFile(
      imagePath
    );

    const currentHash =
      sha256(buffer);

    if (
      currentHash !== record.sha256
    ) {
      throw new Error(
        `Image checksum mismatch: ${record.filename}`
      );
    }

    if (hashes.has(currentHash)) {
      throw new Error(
        `Duplicate image: ${record.filename}`
      );
    }

    ids.add(record.productId);
    filenames.add(record.filename);
    hashes.add(currentHash);
  }

  for (
    let number = 1;
    number <= EXPECTED_PRODUCTS;
    number++
  ) {
    const id =
      `prod-${String(number).padStart(3, "0")}`;

    if (!ids.has(id)) {
      throw new Error(
        `Missing product mapping: ${id}`
      );
    }
  }

  return {
    products: ids.size,
    files: filenames.size,
    uniqueHashes: hashes.size,
  };
}

function createMappingSource(records) {
  const sorted = [...records].sort(
    (first, second) =>
      first.productId.localeCompare(
        second.productId
      )
  );

  const entries = sorted.map(
    (record) =>
      `  "${record.productId}": require("../../assets/images/products/${record.filename}"),`
  );

  return [
    'import { Image } from "react-native";',
    "",
    "/*",
    " * AutoHeal local product image registry.",
    " * Generated automatically.",
    " * Do not edit individual image mappings.",
    " */",
    "",
    "const PRODUCT_IMAGE_ASSETS: Readonly<Record<string, number>> = {",
    ...entries,
    "};",
    "",
    "export function getProductImageUrl(",
    "  productId: string,",
    "  fallbackUrl: string",
    "): string {",
    "  const asset = PRODUCT_IMAGE_ASSETS[productId];",
    "",
    "  if (asset === undefined) {",
    "    return fallbackUrl;",
    "  }",
    "",
    "  try {",
    "    const source = Image.resolveAssetSource(asset);",
    "",
    "    if (source && typeof source.uri === 'string' && source.uri.length > 0) {",
    "      return source.uri;",
    "    }",
    "  } catch {",
    "    return fallbackUrl;",
    "  }",
    "",
    "  return fallbackUrl;",
    "}",
    "",
    "export function getProductImageAsset(",
    "  productId: string",
    "): number | undefined {",
    "  return PRODUCT_IMAGE_ASSETS[productId];",
    "}",
    "",
    "export const PRODUCT_IMAGE_COUNT =",
    "  Object.keys(PRODUCT_IMAGE_ASSETS).length;",
    "",
    "export default PRODUCT_IMAGE_ASSETS;",
    "",
  ].join("\n");
}

function updateCatalog(source) {
  const importStatement =
    'import { getProductImageUrl } from "./productImages";';

  const oldImageExpression =
    "url: createImageUrl(item.image),";

  const newImageExpression =
    "url: getProductImageUrl(item.id, createImageUrl(item.image)),";

  let updated = source;

  if (
    !updated.includes(importStatement)
  ) {
    updated =
      importStatement +
      "\n\n" +
      updated;
  }

  if (
    updated.includes(newImageExpression)
  ) {
    return updated;
  }

  const occurrences =
    updated.split(oldImageExpression)
      .length - 1;

  if (occurrences !== 1) {
    throw new Error(
      "Could not safely locate the original product image expression. Catalog was not modified."
    );
  }

  updated = updated.replace(
    oldImageExpression,
    newImageExpression
  );

  return updated;
}

function verifyCatalogChanges(
  original,
  updated
) {
  const restored = updated
    .replace(
      'import { getProductImageUrl } from "./productImages";\n\n',
      ""
    )
    .replace(
      "url: getProductImageUrl(item.id, createImageUrl(item.image)),",
      "url: createImageUrl(item.image),"
    );

  const normalizedOriginal = original
    .replace(
      'import { getProductImageUrl } from "./productImages";\n\n',
      ""
    )
    .replace(
      "url: getProductImageUrl(item.id, createImageUrl(item.image)),",
      "url: createImageUrl(item.image),"
    );

  if (
    restored !== normalizedOriginal
  ) {
    throw new Error(
      "Unexpected catalog changes detected."
    );
  }
}

async function main() {
  console.log(
    "\n======================================"
  );

  console.log(
    " AUTOHEAL PRODUCT IMAGE INTEGRATION"
  );

  console.log(
    "======================================\n"
  );

  console.log(
    "[1/6] Reading image manifest..."
  );

  const records =
    await readManifest();

  console.log(
    `  Found ${records.length} image records.`
  );

  console.log(
    "\n[2/6] Validating all product images..."
  );

  const validation =
    await validateImages(records);

  console.log(
    `  Product IDs: ${validation.products}`
  );

  console.log(
    `  Image files: ${validation.files}`
  );

  console.log(
    `  Unique hashes: ${validation.uniqueHashes}`
  );

  console.log(
    "  Image validation passed."
  );

  console.log(
    "\n[3/6] Preparing product catalog..."
  );

  const originalCatalog =
    await fs.readFile(
      CATALOG_FILE,
      "utf8"
    );

  const updatedCatalog =
    updateCatalog(originalCatalog);

  verifyCatalogChanges(
    originalCatalog,
    updatedCatalog
  );

  const mappingSource =
    createMappingSource(records);

  console.log(
    "  Catalog integrity check passed."
  );

  console.log(
    "\n[4/6] Creating catalog backup..."
  );

  await fs.mkdir(
    BACKUP_DIR,
    {
      recursive: true,
    }
  );

  if (
    !(await exists(BACKUP_FILE))
  ) {
    await fs.copyFile(
      CATALOG_FILE,
      BACKUP_FILE
    );

    console.log(
      "  Original catalog backed up."
    );
  } else {
    console.log(
      "  Existing backup preserved."
    );
  }

  console.log(
    "\n[5/6] Generating image registry..."
  );

  await fs.writeFile(
    MAPPING_FILE,
    mappingSource,
    "utf8"
  );

  console.log(
    "  Created src/constants/productImages.ts"
  );

  console.log(
    "\n[6/6] Connecting images to catalog..."
  );

  await fs.writeFile(
    CATALOG_FILE,
    updatedCatalog,
    "utf8"
  );

  const savedCatalog =
    await fs.readFile(
      CATALOG_FILE,
      "utf8"
    );

  verifyCatalogChanges(
    originalCatalog,
    savedCatalog
  );

  console.log(
    "  Product catalog updated successfully."
  );

  console.log(
    "\n======================================"
  );

  console.log(
    " INTEGRATION REPORT"
  );

  console.log(
    "======================================"
  );

  console.log(
    `Total products: ${EXPECTED_PRODUCTS}`
  );

  console.log(
    `Mapped images: ${validation.files}`
  );

  console.log(
    `Unique image hashes: ${validation.uniqueHashes}`
  );

  console.log(
    "Missing images: 0"
  );

  console.log(
    "Product IDs: PRESERVED"
  );

  console.log(
    "Product names: PRESERVED"
  );

  console.log(
    "Product prices: PRESERVED"
  );

  console.log(
    "Product discounts: PRESERVED"
  );

  console.log(
    "Product stock: PRESERVED"
  );

  console.log(
    "Catalog logic: PRESERVED"
  );

  console.log(
    "Original catalog backup: CREATED OR PRESERVED"
  );

  console.log(
    "Local image integration: SUCCESS"
  );

  console.log(
    "\nRuntime testing and image relevance review are still required."
  );

  console.log(
    "\nNext: Run npx tsc --noEmit"
  );

  console.log(
    "\nIntegration completed."
  );
}

main().catch((error) => {
  console.error(
    "\nINTEGRATION ERROR:",
    error.message
  );

  process.exitCode = 1;
});