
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
    ('prod-001', 45),
    ('prod-002', 32),
    ('prod-003', 60),
    ('prod-004', 28),
    ('prod-005', 12),
    ('prod-006', 80),
    ('prod-007', 18),
    ('prod-008', 55),
    ('prod-009', 40),
    ('prod-010', 24),
    ('prod-011', 36),
    ('prod-012', 100),
    ('prod-013', 78),
    ('prod-014', 91),
    ('prod-015', 8),
    ('prod-016', 21),
    ('prod-017', 34),
    ('prod-018', 47),
    ('prod-019', 60),
    ('prod-020', 73),
    ('prod-021', 86),
    ('prod-022', 99),
    ('prod-023', 0),
    ('prod-024', 29),
    ('prod-025', 42),
    ('prod-026', 55),
    ('prod-027', 68),
    ('prod-028', 81),
    ('prod-029', 94),
    ('prod-030', 11),
    ('prod-031', 24),
    ('prod-032', 37),
    ('prod-033', 50),
    ('prod-034', 63),
    ('prod-035', 76),
    ('prod-036', 89),
    ('prod-037', 6),
    ('prod-038', 19),
    ('prod-039', 32),
    ('prod-040', 45),
    ('prod-041', 58),
    ('prod-042', 71),
    ('prod-043', 84),
    ('prod-044', 97),
    ('prod-045', 14),
    ('prod-046', 0),
    ('prod-047', 40),
    ('prod-048', 53),
    ('prod-049', 66),
    ('prod-050', 79),
    ('prod-051', 92),
    ('prod-052', 9),
    ('prod-053', 22),
    ('prod-054', 35),
    ('prod-055', 48),
    ('prod-056', 61),
    ('prod-057', 74),
    ('prod-058', 87),
    ('prod-059', 100),
    ('prod-060', 17),
    ('prod-061', 30),
    ('prod-062', 43),
    ('prod-063', 56),
    ('prod-064', 69),
    ('prod-065', 82),
    ('prod-066', 95),
    ('prod-067', 12),
    ('prod-068', 25),
    ('prod-069', 0),
    ('prod-070', 51),
    ('prod-071', 64),
    ('prod-072', 77),
    ('prod-073', 90),
    ('prod-074', 7),
    ('prod-075', 20),
    ('prod-076', 33),
    ('prod-077', 46),
    ('prod-078', 59),
    ('prod-079', 72),
    ('prod-080', 85),
    ('prod-081', 98),
    ('prod-082', 15),
    ('prod-083', 28),
    ('prod-084', 41),
    ('prod-085', 54),
    ('prod-086', 67),
    ('prod-087', 80),
    ('prod-088', 93),
    ('prod-089', 10),
    ('prod-090', 23),
    ('prod-091', 36),
    ('prod-092', 0),
    ('prod-093', 62),
    ('prod-094', 75),
    ('prod-095', 88),
    ('prod-096', 5),
    ('prod-097', 18),
    ('prod-098', 31),
    ('prod-099', 44),
    ('prod-100', 57),
    ('prod-101', 70),
    ('prod-102', 83),
    ('prod-103', 96),
    ('prod-104', 13),
    ('prod-105', 26),
    ('prod-106', 39),
    ('prod-107', 52),
    ('prod-108', 65),
    ('prod-109', 78),
    ('prod-110', 91),
    ('prod-111', 8),
    ('prod-112', 21),
    ('prod-113', 34),
    ('prod-114', 47),
    ('prod-115', 0),
    ('prod-116', 73),
    ('prod-117', 86),
    ('prod-118', 99),
    ('prod-119', 16),
    ('prod-120', 29),
    ('prod-121', 42),
    ('prod-122', 55),
    ('prod-123', 68),
    ('prod-124', 81),
    ('prod-125', 94),
    ('prod-126', 11),
    ('prod-127', 24),
    ('prod-128', 37),
    ('prod-129', 50),
    ('prod-130', 63),
    ('prod-131', 76),
    ('prod-132', 89),
    ('prod-133', 6),
    ('prod-134', 19),
    ('prod-135', 32),
    ('prod-136', 45),
    ('prod-137', 58),
    ('prod-138', 0),
    ('prod-139', 84),
    ('prod-140', 97),
    ('prod-141', 14),
    ('prod-142', 27),
    ('prod-143', 40),
    ('prod-144', 53),
    ('prod-145', 66),
    ('prod-146', 79),
    ('prod-147', 92),
    ('prod-148', 9),
    ('prod-149', 22),
    ('prod-150', 35),
    ('prod-151', 48),
    ('prod-152', 61),
    ('prod-153', 74),
    ('prod-154', 87),
    ('prod-155', 100),
    ('prod-156', 17),
    ('prod-157', 30),
    ('prod-158', 43),
    ('prod-159', 56),
    ('prod-160', 69),
    ('prod-161', 0),
    ('prod-162', 95),
    ('prod-163', 12),
    ('prod-164', 25),
    ('prod-165', 38),
    ('prod-166', 51),
    ('prod-167', 64),
    ('prod-168', 77),
    ('prod-169', 90),
    ('prod-170', 7),
    ('prod-171', 20),
    ('prod-172', 33),
    ('prod-173', 46),
    ('prod-174', 59),
    ('prod-175', 72),
    ('prod-176', 85),
    ('prod-177', 98),
    ('prod-178', 15),
    ('prod-179', 28),
    ('prod-180', 41),
    ('prod-181', 54),
    ('prod-182', 67),
    ('prod-183', 80),
    ('prod-184', 0),
    ('prod-185', 10),
    ('prod-186', 23),
    ('prod-187', 36),
    ('prod-188', 49),
    ('prod-189', 62),
    ('prod-190', 75),
    ('prod-191', 88),
    ('prod-192', 5),
    ('prod-193', 18),
    ('prod-194', 31),
    ('prod-195', 44),
    ('prod-196', 57),
    ('prod-197', 70),
    ('prod-198', 83),
    ('prod-199', 96),
    ('prod-200', 13);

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
    5,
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
