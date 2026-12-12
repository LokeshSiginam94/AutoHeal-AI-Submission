import fs from "node:fs";
import path from "node:path";

// ============================================
// AUTOHEAL AI
// Product Database Import Generator
// ============================================

const ROOT = process.cwd();

const CATALOG_FILE = path.join(
  ROOT,
  "data",
  "product-catalog.json"
);

const REPORT_FILE = path.join(
  ROOT,
  "reports",
  "imports",
  "image-upload-report.json"
);

const OUTPUT_DIRECTORY = path.join(
  ROOT,
  "database",
  "seeds"
);

const OUTPUT_FILE = path.join(
  OUTPUT_DIRECTORY,
  "003_import_product_catalog.sql"
);

const EXPECTED_PRODUCTS = 200;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function readJson(filePath) {
  assert(
    fs.existsSync(filePath),
    `File not found: ${filePath}`
  );

  return JSON.parse(
    fs.readFileSync(filePath, "utf8")
  );
}

// Convert JavaScript values into SQL literals.

function sql(value) {
  if (value === null || value === undefined) {
    return "NULL";
  }

  if (typeof value === "boolean") {
    return value ? "TRUE" : "FALSE";
  }

  if (typeof value === "number") {
    assert(
      Number.isFinite(value),
      "Invalid numeric value."
    );

    return String(value);
  }

  return (
    "'" +
    String(value).replace(/'/g, "''") +
    "'"
  );
}

function sqlJson(value) {
  return `${sql(JSON.stringify(value))}::jsonb`;
}

function sqlArray(values) {
  assert(
    Array.isArray(values),
    "Invalid array value."
  );

  if (values.length === 0) {
    return "ARRAY[]::text[]";
  }

  return (
    "ARRAY[" +
    values.map(sql).join(", ") +
    "]::text[]"
  );
}

function loadConfiguration() {
  process.loadEnvFile(
    path.join(ROOT, ".env")
  );

  const url =
    process.env.SUPABASE_URL?.trim();

  const bucket =
    process.env.SUPABASE_PRODUCT_BUCKET?.trim() ||
    "product-images";

  assert(
    url &&
      /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url),
    "Invalid Supabase URL."
  );

  assert(
    bucket === "product-images",
    "Unexpected storage bucket."
  );

  return {
    url: url.replace(/\/+$/, ""),
    bucket,
  };
}

function validateData(
  catalog,
  report,
  config
) {
  assert(
    Array.isArray(catalog.products),
    "Invalid product catalog."
  );

  assert(
    catalog.products.length === EXPECTED_PRODUCTS,
    "Expected exactly 200 products."
  );

  assert(
    report.bucket === config.bucket,
    "Upload report bucket mismatch."
  );

  assert(
    Array.isArray(report.images),
    "Invalid upload report."
  );

  assert(
    report.images.length === EXPECTED_PRODUCTS,
    "Expected exactly 200 uploaded images."
  );

  assert(
    report.failed === 0,
    "Upload report contains failed images."
  );

  const images = new Map();

  for (const image of report.images) {
    assert(
      image.success === true,
      `Unverified image: ${image.productId}`
    );

    assert(
      !images.has(image.productId),
      `Duplicate image: ${image.productId}`
    );

    images.set(
      image.productId,
      image
    );
  }

  const ids = new Set();
  const skus = new Set();
  const slugs = new Set();

  for (const product of catalog.products) {
    assert(
      /^prod-\d{3}$/.test(product.id),
      `Invalid product ID: ${product.id}`
    );

    assert(
      !ids.has(product.id),
      `Duplicate product: ${product.id}`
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

    const image = images.get(product.id);

    assert(
      image,
      `Missing uploaded image: ${product.id}`
    );

    assert(
      image.sha256 === product.image.sha256,
      `Image hash mismatch: ${product.id}`
    );

    assert(
      image.storagePath ===
        product.image.storagePath,
      `Storage path mismatch: ${product.id}`
    );

    const expectedUrl =
      `${config.url}/storage/v1/object/public/` +
      `${config.bucket}/` +
      encodeURIComponent(image.storagePath);

    assert(
      image.publicUrl === expectedUrl,
      `Invalid public image URL: ${product.id}`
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
  }

  for (let index = 1; index <= 200; index++) {
    const id =
      `prod-${String(index).padStart(3, "0")}`;

    assert(
      ids.has(id),
      `Missing product: ${id}`
    );
  }

  return images;
}

function generateProductInsert(product) {
  const values = [
    sql(product.id),
    sql(product.sku),
    sql(product.slug),
    sql(product.name),
    sql(product.brand ?? ""),
    sql(product.description ?? ""),
    sql(product.shortDescription ?? ""),
    sql(product.category),
    sql(product.price),
    sql(product.originalPrice),
    sql(product.currency),
    sql(product.rating),
    sql(product.reviewCount),
    sql(product.status),
    sql(product.featured === true),
    sql(product.bestseller === true),
    sql(product.newArrival === true),
    sqlArray(product.tags ?? []),
    sqlJson(product.specifications ?? []),
  ];

  return `
INSERT INTO public.products (
    id,
    sku,
    slug,
    name,
    brand,
    description,
    short_description,
    category_id,
    price,
    original_price,
    currency,
    rating,
    review_count,
    status,
    featured,
    bestseller,
    new_arrival,
    tags,
    specifications
)
VALUES (
    ${values.join(",\n    ")}
);
`;
}

function generateImageInsert(
  product,
  uploadedImage
) {
  const attribution = {
    source: product.image.source ?? null,

    sourceTitle:
      product.image.sourceTitle ?? null,

    sourceUrl:
      product.image.sourceUrl ?? null,

    originalImageUrl:
      product.image.originalImageUrl ?? null,

    license:
      product.image.license ?? null,

    licenseUrl:
      product.image.licenseUrl ?? null,

    artist:
      product.image.artist ?? null,

    credit:
      product.image.credit ?? null,

    sha256:
      product.image.sha256,

    reviewRequired:
      product.image.reviewRequired ?? null,
  };

  const values = [
    sql(`${product.id}-image-001`),
    sql(product.id),
    sql(uploadedImage.publicUrl),
    sql(uploadedImage.storagePath),
    sql(product.name),
    "TRUE",
    "0",
    sqlJson(attribution),
  ];

  return `
INSERT INTO public.product_images (
    id,
    product_id,
    url,
    storage_path,
    alt,
    is_primary,
    display_order,
    attribution
)
VALUES (
    ${values.join(",\n    ")}
);
`;
}

function generateVariantInsert(
  product,
  variant
) {
  const values = [
    sql(variant.id),
    sql(product.id),
    sql(variant.name),
    sql(variant.value),
    sql(variant.priceAdjustment ?? 0),
    sql(variant.stock ?? 0),
    "TRUE",
  ];

  return `
INSERT INTO public.product_variants (
    id,
    product_id,
    name,
    value,
    price_adjustment,
    stock,
    is_active
)
VALUES (
    ${values.join(",\n    ")}
);
`;
}

function main() {
  console.log("");
  console.log("======================================");
  console.log(" AUTOHEAL AI - PRODUCT IMPORT");
  console.log("======================================");
  console.log("");

  const config = loadConfiguration();

  const catalog = readJson(CATALOG_FILE);

  const report = readJson(REPORT_FILE);

  const images = validateData(
    catalog,
    report,
    config
  );

  console.log(
    "[VERIFIED] 200 catalog products"
  );

  console.log(
    "[VERIFIED] 200 uploaded images"
  );

  const statements = [];

  statements.push(`
-- ============================================
-- AUTOHEAL AI
-- 003: PRODUCT CATALOG SEED
-- ============================================

BEGIN;

SET LOCAL standard_conforming_strings = on;

-- Prevent concurrent catalog modifications
-- during the initial seed.

LOCK TABLE
    public.products,
    public.product_images,
    public.product_variants
IN SHARE ROW EXCLUSIVE MODE;

-- This is an initial seed, not an overwrite.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.products
    ) THEN
        RAISE EXCEPTION
            'Product table is not empty. Import stopped to protect existing data.';
    END IF;

    IF (
        SELECT COUNT(*)
        FROM public.categories
        WHERE id IN (
            'electronics',
            'fashion',
            'home-living',
            'beauty',
            'sports-fitness',
            'accessories'
        )
    ) <> 6 THEN
        RAISE EXCEPTION
            'Required product categories are missing.';
    END IF;
END;
$$;

-- Preserve image licensing and attribution.

ALTER TABLE public.product_images
ADD COLUMN IF NOT EXISTS attribution
jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN
public.product_images.attribution
IS 'Original image source, license, credit and content hash';

-- ============================================
-- PRODUCT RECORDS
-- ============================================
`);

  let totalVariants = 0;
  let totalStock = 0;

  for (const product of catalog.products) {
    statements.push(
      generateProductInsert(product)
    );

    totalStock += product.stock;

    console.log(
      `[PREPARED] ${product.id} - ${product.name}`
    );
  }

  statements.push(`
-- ============================================
-- PRODUCT IMAGE RECORDS
-- ============================================
`);

  for (const product of catalog.products) {
    statements.push(
      generateImageInsert(
        product,
        images.get(product.id)
      )
    );
  }

  statements.push(`
-- ============================================
-- PRODUCT VARIANT RECORDS
-- ============================================
`);

  for (const product of catalog.products) {
    for (const variant of product.variants ?? []) {
      statements.push(
        generateVariantInsert(
          product,
          variant
        )
      );

      totalVariants++;
    }
  }

  statements.push(`
-- ============================================
-- DATABASE VALIDATION
-- ============================================

DO $$
DECLARE
    product_count integer;
    image_count integer;
    variant_count integer;
    missing_images integer;
BEGIN
    SELECT COUNT(*)
    INTO product_count
    FROM public.products;

    SELECT COUNT(*)
    INTO image_count
    FROM public.product_images
    WHERE is_primary = TRUE;

    SELECT COUNT(*)
    INTO variant_count
    FROM public.product_variants;

    SELECT COUNT(*)
    INTO missing_images
    FROM public.products AS p
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.product_images AS i
        WHERE i.product_id = p.id
          AND i.is_primary = TRUE
    );

    IF product_count <> 200 THEN
        RAISE EXCEPTION
            'Expected 200 products, found %',
            product_count;
    END IF;

    IF image_count <> 200 THEN
        RAISE EXCEPTION
            'Expected 200 primary images, found %',
            image_count;
    END IF;

    IF variant_count <> ${totalVariants} THEN
        RAISE EXCEPTION
            'Unexpected product variant count: %',
            variant_count;
    END IF;

    IF missing_images <> 0 THEN
        RAISE EXCEPTION
            'Products with missing images: %',
            missing_images;
    END IF;
END;
$$;

COMMIT;

-- ============================================
-- IMPORT SUMMARY
-- ============================================

SELECT
    (SELECT COUNT(*)
     FROM public.categories)
        AS total_categories,

    (SELECT COUNT(*)
     FROM public.products)
        AS total_products,

    (SELECT COUNT(*)
     FROM public.product_images)
        AS total_images,

    (SELECT COUNT(*)
     FROM public.product_variants)
        AS total_variants,

    (SELECT COUNT(*)
     FROM public.products AS p
     WHERE NOT EXISTS (
         SELECT 1
         FROM public.product_images AS i
         WHERE i.product_id = p.id
           AND i.is_primary = TRUE
     ))
        AS missing_images;
`);

  fs.mkdirSync(
    OUTPUT_DIRECTORY,
    { recursive: true }
  );

  fs.writeFileSync(
    OUTPUT_FILE,
    statements.join("\n"),
    "utf8"
  );

  console.log("");
  console.log("======================================");
  console.log(" SQL IMPORT FILE GENERATED");
  console.log("======================================");

  console.log(
    `Products prepared : ${catalog.products.length}`
  );

  console.log(
    `Images prepared   : ${images.size}`
  );

  console.log(
    `Variants prepared : ${totalVariants}`
  );

  console.log(
    `Stock for next step: ${totalStock}`
  );

  console.log(
    "Missing images    : 0"
  );

  console.log(
    "Image attribution : Included"
  );

  console.log(
    "Transaction safety: Enabled"
  );

  console.log("");
  console.log(`SQL file: ${OUTPUT_FILE}`);
  console.log("");
  console.log(
    "Ready to execute in Supabase SQL Editor."
  );

  console.log("======================================");
}

try {
  main();
} catch (error) {
  console.error("");
  console.error("IMPORT GENERATION FAILED");
  console.error(error.message);

  process.exitCode = 1;
}