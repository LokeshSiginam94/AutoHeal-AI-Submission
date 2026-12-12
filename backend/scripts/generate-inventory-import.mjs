import fs from "node:fs";
import path from "node:path";

// ============================================
// AUTOHEAL AI
// Inventory Initialization Generator
// ============================================

const ROOT = process.cwd();

const CATALOG_FILE = path.join(
  ROOT,
  "data",
  "product-catalog.json"
);

const OUTPUT_DIRECTORY = path.join(
  ROOT,
  "database",
  "seeds"
);

const OUTPUT_FILE = path.join(
  OUTPUT_DIRECTORY,
  "004_initialize_inventory.sql"
);

const EXPECTED_PRODUCTS = 200;
const EXPECTED_STOCK = 9992;
const LOW_STOCK_THRESHOLD = 5;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function sql(value) {
  if (value === null || value === undefined) {
    return "NULL";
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

function loadCatalog() {
  assert(
    fs.existsSync(CATALOG_FILE),
    `Catalog not found: ${CATALOG_FILE}`
  );

  return JSON.parse(
    fs.readFileSync(CATALOG_FILE, "utf8")
  );
}

function validateCatalog(catalog) {
  assert(
    Array.isArray(catalog.products),
    "Invalid catalog structure."
  );

  assert(
    catalog.products.length === EXPECTED_PRODUCTS,
    "Expected exactly 200 products."
  );

  const ids = new Set();

  let totalStock = 0;
  let lowStockProducts = 0;
  let outOfStockProducts = 0;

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
      Number.isSafeInteger(product.stock) &&
        product.stock >= 0,
      `Invalid stock: ${product.id}`
    );

    ids.add(product.id);

    totalStock += product.stock;

    if (product.stock === 0) {
      outOfStockProducts++;
    } else if (
      product.stock <= LOW_STOCK_THRESHOLD
    ) {
      lowStockProducts++;
    }
  }

  for (let index = 1; index <= 200; index++) {
    const id =
      `prod-${String(index).padStart(3, "0")}`;

    assert(
      ids.has(id),
      `Missing product: ${id}`
    );
  }

  assert(
    totalStock === EXPECTED_STOCK,
    `Expected ${EXPECTED_STOCK} stock units, found ${totalStock}.`
  );

  return {
    totalStock,
    lowStockProducts,
    outOfStockProducts,
  };
}

function generateSQL(products) {
  const stockValues = products
    .map(
      (product) =>
        `    (${sql(product.id)}, ${product.stock})`
    )
    .join(",\n");

  return `
-- ============================================
-- AUTOHEAL AI
-- 004: INVENTORY INITIALIZATION
-- ============================================

BEGIN;

SET LOCAL standard_conforming_strings = on;

-- Prevent concurrent modifications.

LOCK TABLE
    public.products,
    public.inventory,
    public.inventory_movements
IN SHARE ROW EXCLUSIVE MODE;

-- Protect existing inventory.

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.inventory
    ) THEN
        RAISE EXCEPTION
            'Inventory is not empty. Initialization stopped.';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.inventory_movements
    ) THEN
        RAISE EXCEPTION
            'Inventory movement ledger is not empty.';
    END IF;

    IF (
        SELECT COUNT(*) FROM public.products
    ) <> 200 THEN
        RAISE EXCEPTION
            'Expected exactly 200 products.';
    END IF;
END;
$$;

-- ============================================
-- TEMPORARY STOCK SEED
-- ============================================

CREATE TEMP TABLE autoheal_inventory_seed (
    product_id text PRIMARY KEY,
    stock_quantity integer NOT NULL
        CHECK (stock_quantity >= 0)
) ON COMMIT DROP;

INSERT INTO autoheal_inventory_seed (
    product_id,
    stock_quantity
)
VALUES
${stockValues};

-- ============================================
-- VALIDATE SEED
-- ============================================

DO $$
BEGIN
    IF (
        SELECT COUNT(*)
        FROM autoheal_inventory_seed
    ) <> 200 THEN
        RAISE EXCEPTION
            'Invalid inventory seed count.';
    END IF;

    IF (
        SELECT SUM(stock_quantity)
        FROM autoheal_inventory_seed
    ) <> 9992 THEN
        RAISE EXCEPTION
            'Invalid inventory seed quantity.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM autoheal_inventory_seed AS s
        LEFT JOIN public.products AS p
            ON p.id = s.product_id
        WHERE p.id IS NULL
    ) THEN
        RAISE EXCEPTION
            'Inventory seed contains unknown products.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.products AS p
        LEFT JOIN autoheal_inventory_seed AS s
            ON s.product_id = p.id
        WHERE s.product_id IS NULL
    ) THEN
        RAISE EXCEPTION
            'Products missing from inventory seed.';
    END IF;
END;
$$;

-- ============================================
-- INITIALIZE INVENTORY
-- ============================================

INSERT INTO public.inventory (
    product_id,
    stock_quantity,
    reserved_quantity,
    low_stock_threshold,
    version,
    last_reconciled_at
)
SELECT
    product_id,
    stock_quantity,
    0,
    ${LOW_STOCK_THRESHOLD},
    1,
    NOW()
FROM autoheal_inventory_seed
ORDER BY product_id;

-- ============================================
-- INITIAL STOCK MOVEMENT LEDGER
-- ============================================

INSERT INTO public.inventory_movements (
    product_id,
    movement_type,
    stock_delta,
    reserved_delta,
    stock_before,
    stock_after,
    reserved_before,
    reserved_after,
    idempotency_key,
    reason,
    metadata
)
SELECT
    product_id,
    'initial_stock',
    stock_quantity,
    0,
    0,
    stock_quantity,
    0,
    0,
    'initial-stock-v1-' || product_id,
    'Initial AutoHeal AI catalog inventory',
    jsonb_build_object(
        'source', 'catalog_seed',
        'seed_version', '1.0.0',
        'operation', 'inventory_initialization',
        'demo_mode', true
    )
FROM autoheal_inventory_seed
ORDER BY product_id;

-- ============================================
-- FINAL TRANSACTION VALIDATION
-- ============================================

DO $$
DECLARE
    inventory_count bigint;
    movement_count bigint;
    stock_total bigint;
    reserved_total bigint;
    available_total bigint;
    ledger_total bigint;
BEGIN
    SELECT
        COUNT(*),
        COALESCE(SUM(stock_quantity), 0),
        COALESCE(SUM(reserved_quantity), 0),
        COALESCE(SUM(available_quantity), 0)
    INTO
        inventory_count,
        stock_total,
        reserved_total,
        available_total
    FROM public.inventory;

    SELECT
        COUNT(*),
        COALESCE(SUM(stock_delta), 0)
    INTO
        movement_count,
        ledger_total
    FROM public.inventory_movements
    WHERE movement_type = 'initial_stock';

    IF inventory_count <> 200 THEN
        RAISE EXCEPTION
            'Expected 200 inventory records, found %',
            inventory_count;
    END IF;

    IF movement_count <> 200 THEN
        RAISE EXCEPTION
            'Expected 200 initial movements, found %',
            movement_count;
    END IF;

    IF stock_total <> 9992 THEN
        RAISE EXCEPTION
            'Invalid total stock: %',
            stock_total;
    END IF;

    IF reserved_total <> 0 THEN
        RAISE EXCEPTION
            'Initial reserved stock must be zero.';
    END IF;

    IF available_total <> stock_total THEN
        RAISE EXCEPTION
            'Available stock does not match initial stock.';
    END IF;

    IF ledger_total <> stock_total THEN
        RAISE EXCEPTION
            'Inventory ledger does not match stock.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM autoheal_inventory_seed AS s
        LEFT JOIN public.inventory AS i
            ON i.product_id = s.product_id
        LEFT JOIN public.inventory_movements AS m
            ON m.product_id = s.product_id
            AND m.movement_type = 'initial_stock'
        WHERE i.product_id IS NULL
           OR m.product_id IS NULL
           OR i.stock_quantity <> s.stock_quantity
           OR m.stock_delta <> s.stock_quantity
           OR m.stock_before <> 0
           OR m.stock_after <> i.stock_quantity
           OR m.reserved_delta <> 0
           OR m.reserved_before <> 0
           OR m.reserved_after <> 0
    ) THEN
        RAISE EXCEPTION
            'Product-level inventory reconciliation failed.';
    END IF;
END;
$$;

COMMIT;

-- ============================================
-- INITIALIZATION SUMMARY
-- ============================================

SELECT
    (SELECT COUNT(*)
     FROM public.products)
        AS total_products,

    (SELECT COUNT(*)
     FROM public.inventory)
        AS inventory_records,

    (SELECT COUNT(*)
     FROM public.inventory_movements)
        AS inventory_movements,

    (SELECT SUM(stock_quantity)
     FROM public.inventory)
        AS total_stock,

    (SELECT SUM(reserved_quantity)
     FROM public.inventory)
        AS reserved_stock,

    (SELECT SUM(available_quantity)
     FROM public.inventory)
        AS available_stock,

    (SELECT SUM(stock_delta)
     FROM public.inventory_movements)
        AS ledger_stock,

    (SELECT COUNT(*)
     FROM public.inventory
     WHERE available_quantity = 0)
        AS out_of_stock_products,

    (SELECT COUNT(*)
     FROM public.inventory
     WHERE available_quantity > 0
       AND available_quantity <= low_stock_threshold)
        AS low_stock_products;
`;
}

function main() {
  console.log("");
  console.log("======================================");
  console.log(" AUTOHEAL AI - INVENTORY INITIALIZATION");
  console.log("======================================");
  console.log("");

  const catalog = loadCatalog();

  const statistics = validateCatalog(catalog);

  console.log(
    "[VERIFIED] 200 catalog products"
  );

  console.log(
    "[VERIFIED] 9992 total stock units"
  );

  for (const product of catalog.products) {
    console.log(
      `[PREPARED] ${product.id} | ` +
      `${product.name} | Stock: ${product.stock}`
    );
  }

  const sqlContent = generateSQL(
    catalog.products
  );

  fs.mkdirSync(
    OUTPUT_DIRECTORY,
    { recursive: true }
  );

  fs.writeFileSync(
    OUTPUT_FILE,
    sqlContent,
    "utf8"
  );

  console.log("");
  console.log("======================================");
  console.log(" INVENTORY SQL GENERATED");
  console.log("======================================");

  console.log(
    `Inventory records  : ${catalog.products.length}`
  );

  console.log(
    `Initial movements  : ${catalog.products.length}`
  );

  console.log(
    `Total stock        : ${statistics.totalStock}`
  );

  console.log(
    "Reserved stock     : 0"
  );

  console.log(
    `Available stock    : ${statistics.totalStock}`
  );

  console.log(
    `Low stock products : ${statistics.lowStockProducts}`
  );

  console.log(
    `Out of stock       : ${statistics.outOfStockProducts}`
  );

  console.log(
    `Low stock threshold: ${LOW_STOCK_THRESHOLD}`
  );

  console.log(
    "Duplicate protection: Enabled"
  );

  console.log(
    "Transaction safety  : Enabled"
  );

  console.log(
    "Ledger reconciliation: Enabled"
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
  console.error(
    "INVENTORY GENERATION FAILED"
  );
  console.error(error.message);

  process.exitCode = 1;
}