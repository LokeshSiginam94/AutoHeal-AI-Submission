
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
    'prod-001',
    'AH-0001',
    'studio-wireless-headphones',
    'Studio Wireless Headphones',
    'Studio',
    'Immersive wireless audio with a comfortable over-ear design.',
    'Immersive wireless audio with a comfortable over-ear design.',
    'electronics',
    4999,
    6999,
    'INR',
    4.8,
    128,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'studio', 'wireless', 'headphones', 'immersive', 'audio', 'with', 'comfortable', 'over', 'ear', 'design', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0001"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-002',
    'AH-0002',
    'everyday-smartwatch',
    'Everyday Smartwatch',
    'Pulse',
    'Stay connected and track your everyday activities.',
    'Stay connected and track your everyday activities.',
    'electronics',
    3499,
    4999,
    'INR',
    4.6,
    96,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'pulse', 'everyday', 'smartwatch', 'stay', 'connected', 'and', 'track', 'your', 'activities', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Pulse"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0002"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-003',
    'AH-0003',
    'essential-urban-sneakers',
    'Essential Urban Sneakers',
    'Stride',
    'Contemporary sneakers designed for everyday comfort.',
    'Contemporary sneakers designed for everyday comfort.',
    'fashion',
    2499,
    3299,
    'INR',
    4.7,
    84,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'stride', 'essential', 'urban', 'sneakers', 'contemporary', 'designed', 'for', 'everyday', 'comfort', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0003"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-004',
    'AH-0004',
    'minimal-everyday-backpack',
    'Minimal Everyday Backpack',
    'Carry',
    'A versatile backpack for work, travel and daily essentials.',
    'A versatile backpack for work, travel and daily essentials.',
    'accessories',
    1899,
    2499,
    'INR',
    4.5,
    72,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['accessories', 'carry', 'minimal', 'everyday', 'backpack', 'versatile', 'for', 'work', 'travel', 'and', 'daily', 'essentials', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0004"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-005',
    'AH-0005',
    'nordic-lounge-chair',
    'Nordic Lounge Chair',
    'Forma',
    'A timeless accent chair with a clean contemporary silhouette.',
    'A timeless accent chair with a clean contemporary silhouette.',
    'home-living',
    7999,
    9999,
    'INR',
    4.9,
    43,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'forma', 'nordic', 'lounge', 'chair', 'timeless', 'accent', 'with', 'clean', 'contemporary', 'silhouette', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0005"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-006',
    'AH-0006',
    'daily-skincare-essentials',
    'Daily Skincare Essentials',
    'Bloom',
    'A thoughtfully curated collection for your daily skincare routine.',
    'A thoughtfully curated collection for your daily skincare routine.',
    'beauty',
    1299,
    1699,
    'INR',
    4.7,
    115,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'bloom', 'daily', 'skincare', 'essentials', 'thoughtfully', 'curated', 'collection', 'for', 'your', 'routine', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0006"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-007',
    'AH-0007',
    'compact-digital-camera',
    'Compact Digital Camera',
    'Focus',
    'Capture everyday moments with a compact digital camera.',
    'Capture everyday moments with a compact digital camera.',
    'electronics',
    12999,
    15999,
    'INR',
    4.8,
    67,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['electronics', 'focus', 'compact', 'digital', 'camera', 'capture', 'everyday', 'moments', 'with', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Focus"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0007"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-008',
    'AH-0008',
    'classic-polarized-sunglasses',
    'Classic Polarized Sunglasses',
    'Sol',
    'Classic frames with polarized lenses for everyday outdoor wear.',
    'Classic frames with polarized lenses for everyday outdoor wear.',
    'accessories',
    999,
    1499,
    'INR',
    4.5,
    91,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'sol', 'classic', 'polarized', 'sunglasses', 'frames', 'with', 'lenses', 'for', 'everyday', 'outdoor', 'wear', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0008"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-009',
    'AH-0009',
    'performance-training-shoes',
    'Performance Training Shoes',
    'Stride',
    'Lightweight training shoes for an active everyday lifestyle.',
    'Lightweight training shoes for an active everyday lifestyle.',
    'sports-fitness',
    2999,
    3999,
    'INR',
    4.6,
    78,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'performance', 'training', 'shoes', 'lightweight', 'for', 'active', 'everyday', 'lifestyle', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0009"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-010',
    'AH-0010',
    'modern-table-lamp',
    'Modern Table Lamp',
    'Forma',
    'Bring warm lighting and contemporary style into your space.',
    'Bring warm lighting and contemporary style into your space.',
    'home-living',
    2199,
    2999,
    'INR',
    4.7,
    36,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'forma', 'modern', 'table', 'lamp', 'bring', 'warm', 'lighting', 'and', 'contemporary', 'style', 'into', 'your', 'space', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0010"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-011',
    'AH-0011',
    'portable-wireless-speaker',
    'Portable Wireless Speaker',
    'Studio',
    'Take your favourite music anywhere with portable wireless audio.',
    'Take your favourite music anywhere with portable wireless audio.',
    'electronics',
    1999,
    2799,
    'INR',
    4.6,
    102,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'studio', 'portable', 'wireless', 'speaker', 'take', 'your', 'favourite', 'music', 'anywhere', 'with', 'audio', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0011"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-012',
    'AH-0012',
    'premium-cotton-t-shirt',
    'Premium Cotton T-Shirt',
    'Essential',
    'A comfortable cotton wardrobe essential with a timeless fit.',
    'A comfortable cotton wardrobe essential with a timeless fit.',
    'fashion',
    799,
    1199,
    'INR',
    4.4,
    142,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'essential', 'premium', 'cotton', 'shirt', 'comfortable', 'wardrobe', 'with', 'timeless', 'fit', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0012"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-013',
    'AH-0013',
    'nova-5g-smartphone',
    'Nova 5G Smartphone',
    'Nova',
    'Nova 5G Smartphone by Nova. Explore our curated electronics collection. Discover mobile android smartphone 5g.',
    'Nova 5G Smartphone by Nova. Explore our curated electronics collection. Discover mobile android smartphone 5g.',
    'electronics',
    15999,
    19999,
    'INR',
    4.5,
    241,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'nova', 'smartphone', 'explore', 'our', 'curated', 'collection', 'discover', 'mobile', 'android', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0013"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-014',
    'AH-0014',
    'nova-pro-smartphone',
    'Nova Pro Smartphone',
    'Nova',
    'Nova Pro Smartphone by Nova. Explore our curated electronics collection. Discover mobile camera android phone.',
    'Nova Pro Smartphone by Nova. Explore our curated electronics collection. Discover mobile camera android phone.',
    'electronics',
    24999,
    33399,
    'INR',
    4.6,
    258,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['electronics', 'nova', 'pro', 'smartphone', 'explore', 'our', 'curated', 'collection', 'discover', 'mobile', 'camera', 'android', 'phone', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0014"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-015',
    'AH-0015',
    'pixelwave-smartphone',
    'PixelWave Smartphone',
    'PixelWave',
    'PixelWave Smartphone by PixelWave. Explore our curated electronics collection. Discover mobile phone touchscreen.',
    'PixelWave Smartphone by PixelWave. Explore our curated electronics collection. Discover mobile phone touchscreen.',
    'electronics',
    18999,
    27199,
    'INR',
    4.7,
    275,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'pixelwave', 'smartphone', 'explore', 'our', 'curated', 'collection', 'discover', 'mobile', 'phone', 'touchscreen', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"PixelWave"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0015"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-016',
    'AH-0016',
    'orbit-ultra-smartphone',
    'Orbit Ultra Smartphone',
    'Orbit',
    'Orbit Ultra Smartphone by Orbit. Explore our curated electronics collection. Discover premium mobile smartphone.',
    'Orbit Ultra Smartphone by Orbit. Explore our curated electronics collection. Discover premium mobile smartphone.',
    'electronics',
    32999,
    50799,
    'INR',
    4.8,
    292,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'orbit', 'ultra', 'smartphone', 'explore', 'our', 'curated', 'collection', 'discover', 'premium', 'mobile', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0016"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-017',
    'AH-0017',
    'vertex-slim-laptop',
    'Vertex Slim Laptop',
    'Vertex',
    'Vertex Slim Laptop by Vertex. Explore our curated electronics collection. Discover computer notebook office student.',
    'Vertex Slim Laptop by Vertex. Explore our curated electronics collection. Discover computer notebook office student.',
    'electronics',
    42999,
    71699,
    'INR',
    4.9,
    309,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'slim', 'laptop', 'explore', 'our', 'curated', 'collection', 'discover', 'computer', 'notebook', 'office', 'student', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0017"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-018',
    'AH-0018',
    'vertex-pro-laptop',
    'Vertex Pro Laptop',
    'Vertex',
    'Vertex Pro Laptop by Vertex. Explore our curated electronics collection. Discover computer programming productivity.',
    'Vertex Pro Laptop by Vertex. Explore our curated electronics collection. Discover computer programming productivity.',
    'electronics',
    64999,
    76499,
    'INR',
    4.1,
    326,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'pro', 'laptop', 'explore', 'our', 'curated', 'collection', 'discover', 'computer', 'programming', 'productivity', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0018"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-019',
    'AH-0019',
    'novabook-air-laptop',
    'NovaBook Air Laptop',
    'Nova',
    'NovaBook Air Laptop by Nova. Explore our curated electronics collection. Discover lightweight notebook computer.',
    'NovaBook Air Laptop by Nova. Explore our curated electronics collection. Discover lightweight notebook computer.',
    'electronics',
    49999,
    62499,
    'INR',
    4.2,
    343,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'nova', 'novabook', 'air', 'laptop', 'explore', 'our', 'curated', 'collection', 'discover', 'lightweight', 'notebook', 'computer', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0019"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-020',
    'AH-0020',
    'orbit-gaming-laptop',
    'Orbit Gaming Laptop',
    'Orbit',
    'Orbit Gaming Laptop by Orbit. Explore our curated electronics collection. Discover gaming computer performance.',
    'Orbit Gaming Laptop by Orbit. Explore our curated electronics collection. Discover gaming computer performance.',
    'electronics',
    74999,
    99999,
    'INR',
    4.3,
    360,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'orbit', 'gaming', 'laptop', 'explore', 'our', 'curated', 'collection', 'discover', 'computer', 'performance', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0020"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-021',
    'AH-0021',
    'studio-noise-cancelling-headphones',
    'Studio Noise Cancelling Headphones',
    'Studio',
    'Studio Noise Cancelling Headphones by Studio. Explore our curated electronics collection. Discover audio music anc wireless.',
    'Studio Noise Cancelling Headphones by Studio. Explore our curated electronics collection. Discover audio music anc wireless.',
    'electronics',
    6999,
    9999,
    'INR',
    4.4,
    377,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['electronics', 'studio', 'noise', 'cancelling', 'headphones', 'explore', 'our', 'curated', 'collection', 'discover', 'audio', 'music', 'anc', 'wireless', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0021"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-022',
    'AH-0022',
    'studio-bass-headphones',
    'Studio Bass Headphones',
    'Studio',
    'Studio Bass Headphones by Studio. Explore our curated electronics collection. Discover audio bass music headset.',
    'Studio Bass Headphones by Studio. Explore our curated electronics collection. Discover audio bass music headset.',
    'electronics',
    2499,
    3899,
    'INR',
    4.5,
    394,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'studio', 'bass', 'headphones', 'explore', 'our', 'curated', 'collection', 'discover', 'audio', 'music', 'headset', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0022"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-023',
    'AH-0023',
    'orbit-gaming-headset',
    'Orbit Gaming Headset',
    'Orbit',
    'Orbit Gaming Headset by Orbit. Explore our curated electronics collection. Discover gaming microphone headphones.',
    'Orbit Gaming Headset by Orbit. Explore our curated electronics collection. Discover gaming microphone headphones.',
    'electronics',
    2999,
    4999,
    'INR',
    4.6,
    411,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'orbit', 'gaming', 'headset', 'explore', 'our', 'curated', 'collection', 'discover', 'microphone', 'headphones', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0023"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-024',
    'AH-0024',
    'pulse-true-wireless-earbuds',
    'Pulse True Wireless Earbuds',
    'Pulse',
    'Pulse True Wireless Earbuds by Pulse. Explore our curated electronics collection. Discover bluetooth earphones tws.',
    'Pulse True Wireless Earbuds by Pulse. Explore our curated electronics collection. Discover bluetooth earphones tws.',
    'electronics',
    1999,
    2399,
    'INR',
    4.7,
    428,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'pulse', 'true', 'wireless', 'earbuds', 'explore', 'our', 'curated', 'collection', 'discover', 'bluetooth', 'earphones', 'tws', 'in-stock']::text[],
    '[{"label":"Brand","value":"Pulse"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0024"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-025',
    'AH-0025',
    'studio-pro-earbuds',
    'Studio Pro Earbuds',
    'Studio',
    'Studio Pro Earbuds by Studio. Explore our curated electronics collection. Discover wireless audio earphones.',
    'Studio Pro Earbuds by Studio. Explore our curated electronics collection. Discover wireless audio earphones.',
    'electronics',
    3499,
    4399,
    'INR',
    4.8,
    445,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'studio', 'pro', 'earbuds', 'explore', 'our', 'curated', 'collection', 'discover', 'wireless', 'audio', 'earphones', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0025"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-026',
    'AH-0026',
    'nova-mini-earbuds',
    'Nova Mini Earbuds',
    'Nova',
    'Nova Mini Earbuds by Nova. Explore our curated electronics collection. Discover compact bluetooth earphones.',
    'Nova Mini Earbuds by Nova. Explore our curated electronics collection. Discover compact bluetooth earphones.',
    'electronics',
    999,
    1399,
    'INR',
    4.9,
    462,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'nova', 'mini', 'earbuds', 'explore', 'our', 'curated', 'collection', 'discover', 'compact', 'bluetooth', 'earphones', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0026"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-027',
    'AH-0027',
    'pulse-active-smartwatch',
    'Pulse Active Smartwatch',
    'Pulse',
    'Pulse Active Smartwatch by Pulse. Explore our curated electronics collection. Discover fitness tracker wearable watch.',
    'Pulse Active Smartwatch by Pulse. Explore our curated electronics collection. Discover fitness tracker wearable watch.',
    'electronics',
    2499,
    3599,
    'INR',
    4.1,
    479,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'pulse', 'active', 'smartwatch', 'explore', 'our', 'curated', 'collection', 'discover', 'fitness', 'tracker', 'wearable', 'watch', 'in-stock']::text[],
    '[{"label":"Brand","value":"Pulse"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0027"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-028',
    'AH-0028',
    'pulse-elite-smartwatch',
    'Pulse Elite Smartwatch',
    'Pulse',
    'Pulse Elite Smartwatch by Pulse. Explore our curated electronics collection. Discover premium wearable fitness.',
    'Pulse Elite Smartwatch by Pulse. Explore our curated electronics collection. Discover premium wearable fitness.',
    'electronics',
    5999,
    9299,
    'INR',
    4.2,
    496,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['electronics', 'pulse', 'elite', 'smartwatch', 'explore', 'our', 'curated', 'collection', 'discover', 'premium', 'wearable', 'fitness', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Pulse"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0028"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-029',
    'AH-0029',
    'orbit-fitness-band',
    'Orbit Fitness Band',
    'Orbit',
    'Orbit Fitness Band by Orbit. Explore our curated electronics collection. Discover activity tracker steps wearable.',
    'Orbit Fitness Band by Orbit. Explore our curated electronics collection. Discover activity tracker steps wearable.',
    'electronics',
    1499,
    2499,
    'INR',
    4.3,
    33,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'orbit', 'fitness', 'band', 'explore', 'our', 'curated', 'collection', 'discover', 'activity', 'tracker', 'steps', 'wearable', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0029"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-030',
    'AH-0030',
    'studio-party-speaker',
    'Studio Party Speaker',
    'Studio',
    'Studio Party Speaker by Studio. Explore our curated electronics collection. Discover bluetooth music party audio.',
    'Studio Party Speaker by Studio. Explore our curated electronics collection. Discover bluetooth music party audio.',
    'electronics',
    4999,
    5899,
    'INR',
    4.4,
    50,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'studio', 'party', 'speaker', 'explore', 'our', 'curated', 'collection', 'discover', 'bluetooth', 'music', 'audio', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0030"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-031',
    'AH-0031',
    'studio-mini-bluetooth-speaker',
    'Studio Mini Bluetooth Speaker',
    'Studio',
    'Studio Mini Bluetooth Speaker by Studio. Explore our curated electronics collection. Discover portable compact audio.',
    'Studio Mini Bluetooth Speaker by Studio. Explore our curated electronics collection. Discover portable compact audio.',
    'electronics',
    899,
    1199,
    'INR',
    4.5,
    67,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'studio', 'mini', 'bluetooth', 'speaker', 'explore', 'our', 'curated', 'collection', 'discover', 'portable', 'compact', 'audio', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0031"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-032',
    'AH-0032',
    'studio-outdoor-speaker',
    'Studio Outdoor Speaker',
    'Studio',
    'Studio Outdoor Speaker by Studio. Explore our curated electronics collection. Discover outdoor music wireless.',
    'Studio Outdoor Speaker by Studio. Explore our curated electronics collection. Discover outdoor music wireless.',
    'electronics',
    2799,
    3799,
    'INR',
    4.6,
    84,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'studio', 'outdoor', 'speaker', 'explore', 'our', 'curated', 'collection', 'discover', 'music', 'wireless', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0032"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-033',
    'AH-0033',
    'vertex-mechanical-keyboard',
    'Vertex Mechanical Keyboard',
    'Vertex',
    'Vertex Mechanical Keyboard by Vertex. Explore our curated electronics collection. Discover computer typing gaming rgb.',
    'Vertex Mechanical Keyboard by Vertex. Explore our curated electronics collection. Discover computer typing gaming rgb.',
    'electronics',
    3499,
    4999,
    'INR',
    4.7,
    101,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'mechanical', 'keyboard', 'explore', 'our', 'curated', 'collection', 'discover', 'computer', 'typing', 'gaming', 'rgb', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0033"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-034',
    'AH-0034',
    'vertex-wireless-keyboard',
    'Vertex Wireless Keyboard',
    'Vertex',
    'Vertex Wireless Keyboard by Vertex. Explore our curated electronics collection. Discover office computer typing.',
    'Vertex Wireless Keyboard by Vertex. Explore our curated electronics collection. Discover office computer typing.',
    'electronics',
    1299,
    1999,
    'INR',
    4.8,
    118,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'wireless', 'keyboard', 'explore', 'our', 'curated', 'collection', 'discover', 'office', 'computer', 'typing', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0034"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-035',
    'AH-0035',
    'orbit-rgb-gaming-keyboard',
    'Orbit RGB Gaming Keyboard',
    'Orbit',
    'Orbit RGB Gaming Keyboard by Orbit. Explore our curated electronics collection. Discover gaming mechanical keyboard.',
    'Orbit RGB Gaming Keyboard by Orbit. Explore our curated electronics collection. Discover gaming mechanical keyboard.',
    'electronics',
    2499,
    4199,
    'INR',
    4.9,
    135,
    'active',
    FALSE,
    TRUE,
    TRUE,
    ARRAY['electronics', 'orbit', 'rgb', 'gaming', 'keyboard', 'explore', 'our', 'curated', 'collection', 'discover', 'mechanical', 'bestseller', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0035"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-036',
    'AH-0036',
    'vertex-compact-keyboard',
    'Vertex Compact Keyboard',
    'Vertex',
    'Vertex Compact Keyboard by Vertex. Explore our curated electronics collection. Discover portable office keyboard.',
    'Vertex Compact Keyboard by Vertex. Explore our curated electronics collection. Discover portable office keyboard.',
    'electronics',
    999,
    1199,
    'INR',
    4.1,
    152,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'compact', 'keyboard', 'explore', 'our', 'curated', 'collection', 'discover', 'portable', 'office', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0036"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-037',
    'AH-0037',
    'vertex-wireless-mouse',
    'Vertex Wireless Mouse',
    'Vertex',
    'Vertex Wireless Mouse by Vertex. Explore our curated electronics collection. Discover computer mouse office.',
    'Vertex Wireless Mouse by Vertex. Explore our curated electronics collection. Discover computer mouse office.',
    'electronics',
    699,
    899,
    'INR',
    4.2,
    169,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'vertex', 'wireless', 'mouse', 'explore', 'our', 'curated', 'collection', 'discover', 'computer', 'office', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0037"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-038',
    'AH-0038',
    'orbit-precision-gaming-mouse',
    'Orbit Precision Gaming Mouse',
    'Orbit',
    'Orbit Precision Gaming Mouse by Orbit. Explore our curated electronics collection. Discover gaming rgb mouse.',
    'Orbit Precision Gaming Mouse by Orbit. Explore our curated electronics collection. Discover gaming rgb mouse.',
    'electronics',
    1499,
    1999,
    'INR',
    4.3,
    186,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'orbit', 'precision', 'gaming', 'mouse', 'explore', 'our', 'curated', 'collection', 'discover', 'rgb', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0038"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-039',
    'AH-0039',
    'nova-silent-mouse',
    'Nova Silent Mouse',
    'Nova',
    'Nova Silent Mouse by Nova. Explore our curated electronics collection. Discover silent wireless computer mouse.',
    'Nova Silent Mouse by Nova. Explore our curated electronics collection. Discover silent wireless computer mouse.',
    'electronics',
    899,
    1299,
    'INR',
    4.4,
    203,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'nova', 'silent', 'mouse', 'explore', 'our', 'curated', 'collection', 'discover', 'wireless', 'computer', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0039"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-040',
    'AH-0040',
    'vertex-24-inch-monitor',
    'Vertex 24 Inch Monitor',
    'Vertex',
    'Vertex 24 Inch Monitor by Vertex. Explore our curated electronics collection. Discover display screen computer full hd.',
    'Vertex 24 Inch Monitor by Vertex. Explore our curated electronics collection. Discover display screen computer full hd.',
    'electronics',
    8999,
    13899,
    'INR',
    4.5,
    220,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'vertex', 'inch', 'monitor', 'explore', 'our', 'curated', 'collection', 'discover', 'display', 'screen', 'computer', 'full', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0040"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-041',
    'AH-0041',
    'orbit-gaming-monitor',
    'Orbit Gaming Monitor',
    'Orbit',
    'Orbit Gaming Monitor by Orbit. Explore our curated electronics collection. Discover gaming display high refresh.',
    'Orbit Gaming Monitor by Orbit. Explore our curated electronics collection. Discover gaming display high refresh.',
    'electronics',
    14999,
    24999,
    'INR',
    4.6,
    237,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'orbit', 'gaming', 'monitor', 'explore', 'our', 'curated', 'collection', 'discover', 'display', 'high', 'refresh', 'in-stock']::text[],
    '[{"label":"Brand","value":"Orbit"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0041"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-042',
    'AH-0042',
    'vertex-ultrawide-monitor',
    'Vertex UltraWide Monitor',
    'Vertex',
    'Vertex UltraWide Monitor by Vertex. Explore our curated electronics collection. Discover wide screen productivity.',
    'Vertex UltraWide Monitor by Vertex. Explore our curated electronics collection. Discover wide screen productivity.',
    'electronics',
    21999,
    25899,
    'INR',
    4.7,
    254,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['electronics', 'vertex', 'ultrawide', 'monitor', 'explore', 'our', 'curated', 'collection', 'discover', 'wide', 'screen', 'productivity', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Vertex"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0042"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-043',
    'AH-0043',
    'focus-travel-camera',
    'Focus Travel Camera',
    'Focus',
    'Focus Travel Camera by Focus. Explore our curated electronics collection. Discover photography travel digital.',
    'Focus Travel Camera by Focus. Explore our curated electronics collection. Discover photography travel digital.',
    'electronics',
    16999,
    21299,
    'INR',
    4.8,
    271,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'focus', 'travel', 'camera', 'explore', 'our', 'curated', 'collection', 'discover', 'photography', 'digital', 'in-stock']::text[],
    '[{"label":"Brand","value":"Focus"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0043"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-044',
    'AH-0044',
    'focus-pro-mirrorless-camera',
    'Focus Pro Mirrorless Camera',
    'Focus',
    'Focus Pro Mirrorless Camera by Focus. Explore our curated electronics collection. Discover professional photography camera.',
    'Focus Pro Mirrorless Camera by Focus. Explore our curated electronics collection. Discover professional photography camera.',
    'electronics',
    54999,
    73399,
    'INR',
    4.9,
    288,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'focus', 'pro', 'mirrorless', 'camera', 'explore', 'our', 'curated', 'collection', 'discover', 'professional', 'photography', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Focus"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0044"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-045',
    'AH-0045',
    'focus-vintage-camera',
    'Focus Vintage Camera',
    'Focus',
    'Focus Vintage Camera by Focus. Explore our curated electronics collection. Discover retro photography digital.',
    'Focus Vintage Camera by Focus. Explore our curated electronics collection. Discover retro photography digital.',
    'electronics',
    9999,
    14299,
    'INR',
    4.1,
    305,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['electronics', 'focus', 'vintage', 'camera', 'explore', 'our', 'curated', 'collection', 'discover', 'retro', 'photography', 'digital', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Focus"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0045"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-046',
    'AH-0046',
    'nova-student-notebook',
    'Nova Student Notebook',
    'Nova',
    'Nova Student Notebook by Nova. Explore our curated electronics collection. Discover budget laptop college study.',
    'Nova Student Notebook by Nova. Explore our curated electronics collection. Discover budget laptop college study.',
    'electronics',
    29999,
    46199,
    'INR',
    4.2,
    322,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'nova', 'student', 'notebook', 'explore', 'our', 'curated', 'collection', 'discover', 'budget', 'laptop', 'college', 'study', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Nova"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0046"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-047',
    'AH-0047',
    'studio-premium-audio-headset',
    'Studio Premium Audio Headset',
    'Studio',
    'Studio Premium Audio Headset by Studio. Explore our curated electronics collection. Discover premium wireless audio.',
    'Studio Premium Audio Headset by Studio. Explore our curated electronics collection. Discover premium wireless audio.',
    'electronics',
    8999,
    14999,
    'INR',
    4.3,
    339,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'studio', 'premium', 'audio', 'headset', 'explore', 'our', 'curated', 'collection', 'discover', 'wireless', 'in-stock']::text[],
    '[{"label":"Brand","value":"Studio"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0047"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-048',
    'AH-0048',
    'pulse-adventure-smartwatch',
    'Pulse Adventure Smartwatch',
    'Pulse',
    'Pulse Adventure Smartwatch by Pulse. Explore our curated electronics collection. Discover outdoor sports wearable.',
    'Pulse Adventure Smartwatch by Pulse. Explore our curated electronics collection. Discover outdoor sports wearable.',
    'electronics',
    4499,
    5299,
    'INR',
    4.4,
    356,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['electronics', 'pulse', 'adventure', 'smartwatch', 'explore', 'our', 'curated', 'collection', 'discover', 'outdoor', 'sports', 'wearable', 'in-stock']::text[],
    '[{"label":"Brand","value":"Pulse"},{"label":"Category","value":"electronics"},{"label":"Product code","value":"AH-0048"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-049',
    'AH-0049',
    'essential-oversized-t-shirt',
    'Essential Oversized T-Shirt',
    'Essential',
    'Essential Oversized T-Shirt by Essential. Explore our curated fashion collection. Discover casual cotton oversized clothing.',
    'Essential Oversized T-Shirt by Essential. Explore our curated fashion collection. Discover casual cotton oversized clothing.',
    'fashion',
    699,
    899,
    'INR',
    4.5,
    373,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'essential', 'oversized', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'cotton', 'clothing', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0049"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-050',
    'AH-0050',
    'essential-classic-crew-neck',
    'Essential Classic Crew Neck',
    'Essential',
    'Essential Classic Crew Neck by Essential. Explore our curated fashion collection. Discover cotton basic casual tshirt.',
    'Essential Classic Crew Neck by Essential. Explore our curated fashion collection. Discover cotton basic casual tshirt.',
    'fashion',
    599,
    799,
    'INR',
    4.6,
    390,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'essential', 'classic', 'crew', 'neck', 'explore', 'our', 'curated', 'collection', 'discover', 'cotton', 'basic', 'casual', 'tshirt', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0050"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-051',
    'AH-0051',
    'urban-graphic-t-shirt',
    'Urban Graphic T-Shirt',
    'Urban',
    'Urban Graphic T-Shirt by Urban. Explore our curated fashion collection. Discover printed streetwear casual.',
    'Urban Graphic T-Shirt by Urban. Explore our curated fashion collection. Discover printed streetwear casual.',
    'fashion',
    899,
    1299,
    'INR',
    4.7,
    407,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'graphic', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'printed', 'streetwear', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0051"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-052',
    'AH-0052',
    'urban-relaxed-fit-t-shirt',
    'Urban Relaxed Fit T-Shirt',
    'Urban',
    'Urban Relaxed Fit T-Shirt by Urban. Explore our curated fashion collection. Discover relaxed casual clothing.',
    'Urban Relaxed Fit T-Shirt by Urban. Explore our curated fashion collection. Discover relaxed casual clothing.',
    'fashion',
    799,
    1299,
    'INR',
    4.8,
    424,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'relaxed', 'fit', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'clothing', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0052"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-053',
    'AH-0053',
    'essential-premium-polo',
    'Essential Premium Polo',
    'Essential',
    'Essential Premium Polo by Essential. Explore our curated fashion collection. Discover polo cotton smart casual.',
    'Essential Premium Polo by Essential. Explore our curated fashion collection. Discover polo cotton smart casual.',
    'fashion',
    1199,
    1999,
    'INR',
    4.9,
    441,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'premium', 'polo', 'explore', 'our', 'curated', 'collection', 'discover', 'cotton', 'smart', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0053"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-054',
    'AH-0054',
    'essential-everyday-black-tee',
    'Essential Everyday Black Tee',
    'Essential',
    'Essential Everyday Black Tee by Essential. Explore our curated fashion collection. Discover black cotton casual tshirt.',
    'Essential Everyday Black Tee by Essential. Explore our curated fashion collection. Discover black cotton casual tshirt.',
    'fashion',
    549,
    699,
    'INR',
    4.1,
    458,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'everyday', 'black', 'tee', 'explore', 'our', 'curated', 'collection', 'discover', 'cotton', 'casual', 'tshirt', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0054"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-055',
    'AH-0055',
    'essential-everyday-white-tee',
    'Essential Everyday White Tee',
    'Essential',
    'Essential Everyday White Tee by Essential. Explore our curated fashion collection. Discover white cotton casual tshirt.',
    'Essential Everyday White Tee by Essential. Explore our curated fashion collection. Discover white cotton casual tshirt.',
    'fashion',
    549,
    699,
    'INR',
    4.2,
    475,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'essential', 'everyday', 'white', 'tee', 'explore', 'our', 'curated', 'collection', 'discover', 'cotton', 'casual', 'tshirt', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0055"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-056',
    'AH-0056',
    'urban-slim-fit-jeans',
    'Urban Slim Fit Jeans',
    'Urban',
    'Urban Slim Fit Jeans by Urban. Explore our curated fashion collection. Discover denim trousers pants.',
    'Urban Slim Fit Jeans by Urban. Explore our curated fashion collection. Discover denim trousers pants.',
    'fashion',
    1499,
    1999,
    'INR',
    4.3,
    492,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'urban', 'slim', 'fit', 'jeans', 'explore', 'our', 'curated', 'collection', 'discover', 'denim', 'trousers', 'pants', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0056"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-057',
    'AH-0057',
    'urban-straight-fit-jeans',
    'Urban Straight Fit Jeans',
    'Urban',
    'Urban Straight Fit Jeans by Urban. Explore our curated fashion collection. Discover denim casual jeans.',
    'Urban Straight Fit Jeans by Urban. Explore our curated fashion collection. Discover denim casual jeans.',
    'fashion',
    1799,
    2599,
    'INR',
    4.4,
    29,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'straight', 'fit', 'jeans', 'explore', 'our', 'curated', 'collection', 'discover', 'denim', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0057"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-058',
    'AH-0058',
    'urban-relaxed-denim-jeans',
    'Urban Relaxed Denim Jeans',
    'Urban',
    'Urban Relaxed Denim Jeans by Urban. Explore our curated fashion collection. Discover relaxed denim trousers.',
    'Urban Relaxed Denim Jeans by Urban. Explore our curated fashion collection. Discover relaxed denim trousers.',
    'fashion',
    1999,
    3099,
    'INR',
    4.5,
    46,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'relaxed', 'denim', 'jeans', 'explore', 'our', 'curated', 'collection', 'discover', 'trousers', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0058"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-059',
    'AH-0059',
    'urban-classic-blue-denim',
    'Urban Classic Blue Denim',
    'Urban',
    'Urban Classic Blue Denim by Urban. Explore our curated fashion collection. Discover blue jeans casual.',
    'Urban Classic Blue Denim by Urban. Explore our curated fashion collection. Discover blue jeans casual.',
    'fashion',
    1599,
    2699,
    'INR',
    4.6,
    63,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'classic', 'blue', 'denim', 'explore', 'our', 'curated', 'collection', 'discover', 'jeans', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0059"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-060',
    'AH-0060',
    'urban-black-denim-jeans',
    'Urban Black Denim Jeans',
    'Urban',
    'Urban Black Denim Jeans by Urban. Explore our curated fashion collection. Discover black jeans trousers.',
    'Urban Black Denim Jeans by Urban. Explore our curated fashion collection. Discover black jeans trousers.',
    'fashion',
    1699,
    1999,
    'INR',
    4.7,
    80,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'urban', 'black', 'denim', 'jeans', 'explore', 'our', 'curated', 'collection', 'discover', 'trousers', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0060"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-061',
    'AH-0061',
    'urban-vintage-wash-jeans',
    'Urban Vintage Wash Jeans',
    'Urban',
    'Urban Vintage Wash Jeans by Urban. Explore our curated fashion collection. Discover vintage denim fashion.',
    'Urban Vintage Wash Jeans by Urban. Explore our curated fashion collection. Discover vintage denim fashion.',
    'fashion',
    1899,
    2399,
    'INR',
    4.8,
    97,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'vintage', 'wash', 'jeans', 'explore', 'our', 'curated', 'collection', 'discover', 'denim', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0061"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-062',
    'AH-0062',
    'essential-oxford-shirt',
    'Essential Oxford Shirt',
    'Essential',
    'Essential Oxford Shirt by Essential. Explore our curated fashion collection. Discover formal cotton office shirt.',
    'Essential Oxford Shirt by Essential. Explore our curated fashion collection. Discover formal cotton office shirt.',
    'fashion',
    1299,
    1799,
    'INR',
    4.9,
    114,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'oxford', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'formal', 'cotton', 'office', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0062"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-063',
    'AH-0063',
    'essential-linen-shirt',
    'Essential Linen Shirt',
    'Essential',
    'Essential Linen Shirt by Essential. Explore our curated fashion collection. Discover summer linen casual shirt.',
    'Essential Linen Shirt by Essential. Explore our curated fashion collection. Discover summer linen casual shirt.',
    'fashion',
    1499,
    2199,
    'INR',
    4.1,
    131,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'essential', 'linen', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'summer', 'casual', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0063"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-064',
    'AH-0064',
    'essential-formal-white-shirt',
    'Essential Formal White Shirt',
    'Essential',
    'Essential Formal White Shirt by Essential. Explore our curated fashion collection. Discover office formal wear.',
    'Essential Formal White Shirt by Essential. Explore our curated fashion collection. Discover office formal wear.',
    'fashion',
    1199,
    1899,
    'INR',
    4.2,
    148,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'formal', 'white', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'office', 'wear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0064"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-065',
    'AH-0065',
    'urban-checked-casual-shirt',
    'Urban Checked Casual Shirt',
    'Urban',
    'Urban Checked Casual Shirt by Urban. Explore our curated fashion collection. Discover checked casual clothing.',
    'Urban Checked Casual Shirt by Urban. Explore our curated fashion collection. Discover checked casual clothing.',
    'fashion',
    999,
    1699,
    'INR',
    4.3,
    165,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'urban', 'checked', 'casual', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'clothing', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0065"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-066',
    'AH-0066',
    'urban-denim-shirt',
    'Urban Denim Shirt',
    'Urban',
    'Urban Denim Shirt by Urban. Explore our curated fashion collection. Discover denim casual shirt.',
    'Urban Denim Shirt by Urban. Explore our curated fashion collection. Discover denim casual shirt.',
    'fashion',
    1399,
    1699,
    'INR',
    4.4,
    182,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'denim', 'shirt', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0066"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-067',
    'AH-0067',
    'urban-classic-jacket',
    'Urban Classic Jacket',
    'Urban',
    'Urban Classic Jacket by Urban. Explore our curated fashion collection. Discover winter outerwear jacket.',
    'Urban Classic Jacket by Urban. Explore our curated fashion collection. Discover winter outerwear jacket.',
    'fashion',
    2999,
    3799,
    'INR',
    4.5,
    199,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'classic', 'jacket', 'explore', 'our', 'curated', 'collection', 'discover', 'winter', 'outerwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0067"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-068',
    'AH-0068',
    'urban-premium-biker-jacket',
    'Urban Premium Biker Jacket',
    'Urban',
    'Urban Premium Biker Jacket by Urban. Explore our curated fashion collection. Discover biker outerwear fashion.',
    'Urban Premium Biker Jacket by Urban. Explore our curated fashion collection. Discover biker outerwear fashion.',
    'fashion',
    3999,
    5399,
    'INR',
    4.6,
    216,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'premium', 'biker', 'jacket', 'explore', 'our', 'curated', 'collection', 'discover', 'outerwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0068"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-069',
    'AH-0069',
    'urban-lightweight-jacket',
    'Urban Lightweight Jacket',
    'Urban',
    'Urban Lightweight Jacket by Urban. Explore our curated fashion collection. Discover lightweight casual outerwear.',
    'Urban Lightweight Jacket by Urban. Explore our curated fashion collection. Discover lightweight casual outerwear.',
    'fashion',
    1999,
    2899,
    'INR',
    4.7,
    233,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'lightweight', 'jacket', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'outerwear', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0069"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-070',
    'AH-0070',
    'urban-streetwear-jacket',
    'Urban Streetwear Jacket',
    'Urban',
    'Urban Streetwear Jacket by Urban. Explore our curated fashion collection. Discover streetwear winter jacket.',
    'Urban Streetwear Jacket by Urban. Explore our curated fashion collection. Discover streetwear winter jacket.',
    'fashion',
    2499,
    3899,
    'INR',
    4.8,
    250,
    'active',
    FALSE,
    TRUE,
    TRUE,
    ARRAY['fashion', 'urban', 'streetwear', 'jacket', 'explore', 'our', 'curated', 'collection', 'discover', 'winter', 'bestseller', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0070"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-071',
    'AH-0071',
    'essential-classic-hoodie',
    'Essential Classic Hoodie',
    'Essential',
    'Essential Classic Hoodie by Essential. Explore our curated fashion collection. Discover winter sweatshirt hoodie.',
    'Essential Classic Hoodie by Essential. Explore our curated fashion collection. Discover winter sweatshirt hoodie.',
    'fashion',
    1499,
    2499,
    'INR',
    4.9,
    267,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'classic', 'hoodie', 'explore', 'our', 'curated', 'collection', 'discover', 'winter', 'sweatshirt', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0071"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-072',
    'AH-0072',
    'urban-oversized-hoodie',
    'Urban Oversized Hoodie',
    'Urban',
    'Urban Oversized Hoodie by Urban. Explore our curated fashion collection. Discover streetwear oversized sweatshirt.',
    'Urban Oversized Hoodie by Urban. Explore our curated fashion collection. Discover streetwear oversized sweatshirt.',
    'fashion',
    1799,
    2199,
    'INR',
    4.1,
    284,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'oversized', 'hoodie', 'explore', 'our', 'curated', 'collection', 'discover', 'streetwear', 'sweatshirt', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0072"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-073',
    'AH-0073',
    'essential-everyday-hoodie',
    'Essential Everyday Hoodie',
    'Essential',
    'Essential Everyday Hoodie by Essential. Explore our curated fashion collection. Discover casual winter clothing.',
    'Essential Everyday Hoodie by Essential. Explore our curated fashion collection. Discover casual winter clothing.',
    'fashion',
    1299,
    1699,
    'INR',
    4.2,
    301,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'essential', 'everyday', 'hoodie', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'winter', 'clothing', 'in-stock']::text[],
    '[{"label":"Brand","value":"Essential"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0073"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-074',
    'AH-0074',
    'urban-premium-hoodie',
    'Urban Premium Hoodie',
    'Urban',
    'Urban Premium Hoodie by Urban. Explore our curated fashion collection. Discover premium cotton sweatshirt.',
    'Urban Premium Hoodie by Urban. Explore our curated fashion collection. Discover premium cotton sweatshirt.',
    'fashion',
    2199,
    2999,
    'INR',
    4.3,
    318,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'urban', 'premium', 'hoodie', 'explore', 'our', 'curated', 'collection', 'discover', 'cotton', 'sweatshirt', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0074"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-075',
    'AH-0075',
    'aura-summer-dress',
    'Aura Summer Dress',
    'Aura',
    'Aura Summer Dress by Aura. Explore our curated fashion collection. Discover women summer casual dress.',
    'Aura Summer Dress by Aura. Explore our curated fashion collection. Discover women summer casual dress.',
    'fashion',
    1499,
    2199,
    'INR',
    4.4,
    335,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'aura', 'summer', 'dress', 'explore', 'our', 'curated', 'collection', 'discover', 'women', 'casual', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0075"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-076',
    'AH-0076',
    'aura-floral-midi-dress',
    'Aura Floral Midi Dress',
    'Aura',
    'Aura Floral Midi Dress by Aura. Explore our curated fashion collection. Discover floral women fashion.',
    'Aura Floral Midi Dress by Aura. Explore our curated fashion collection. Discover floral women fashion.',
    'fashion',
    1999,
    3099,
    'INR',
    4.5,
    352,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'aura', 'floral', 'midi', 'dress', 'explore', 'our', 'curated', 'collection', 'discover', 'women', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0076"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-077',
    'AH-0077',
    'aura-classic-evening-dress',
    'Aura Classic Evening Dress',
    'Aura',
    'Aura Classic Evening Dress by Aura. Explore our curated fashion collection. Discover evening party fashion.',
    'Aura Classic Evening Dress by Aura. Explore our curated fashion collection. Discover evening party fashion.',
    'fashion',
    2999,
    4999,
    'INR',
    4.6,
    369,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'aura', 'classic', 'evening', 'dress', 'explore', 'our', 'curated', 'collection', 'discover', 'party', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0077"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-078',
    'AH-0078',
    'aura-everyday-maxi-dress',
    'Aura Everyday Maxi Dress',
    'Aura',
    'Aura Everyday Maxi Dress by Aura. Explore our curated fashion collection. Discover long casual dress.',
    'Aura Everyday Maxi Dress by Aura. Explore our curated fashion collection. Discover long casual dress.',
    'fashion',
    1799,
    2199,
    'INR',
    4.7,
    386,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'aura', 'everyday', 'maxi', 'dress', 'explore', 'our', 'curated', 'collection', 'discover', 'long', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0078"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-079',
    'AH-0079',
    'aura-weekend-dress',
    'Aura Weekend Dress',
    'Aura',
    'Aura Weekend Dress by Aura. Explore our curated fashion collection. Discover weekend women clothing.',
    'Aura Weekend Dress by Aura. Explore our curated fashion collection. Discover weekend women clothing.',
    'fashion',
    1299,
    1699,
    'INR',
    4.8,
    403,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'aura', 'weekend', 'dress', 'explore', 'our', 'curated', 'collection', 'discover', 'women', 'clothing', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0079"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-080',
    'AH-0080',
    'stride-classic-white-sneakers',
    'Stride Classic White Sneakers',
    'Stride',
    'Stride Classic White Sneakers by Stride. Explore our curated fashion collection. Discover white casual shoes footwear.',
    'Stride Classic White Sneakers by Stride. Explore our curated fashion collection. Discover white casual shoes footwear.',
    'fashion',
    1999,
    2699,
    'INR',
    4.9,
    420,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'stride', 'classic', 'white', 'sneakers', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'shoes', 'footwear', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0080"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-081',
    'AH-0081',
    'stride-retro-sneakers',
    'Stride Retro Sneakers',
    'Stride',
    'Stride Retro Sneakers by Stride. Explore our curated fashion collection. Discover retro casual footwear.',
    'Stride Retro Sneakers by Stride. Explore our curated fashion collection. Discover retro casual footwear.',
    'fashion',
    2799,
    3999,
    'INR',
    4.1,
    437,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'stride', 'retro', 'sneakers', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'footwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0081"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-082',
    'AH-0082',
    'stride-street-sneakers',
    'Stride Street Sneakers',
    'Stride',
    'Stride Street Sneakers by Stride. Explore our curated fashion collection. Discover streetwear casual shoes.',
    'Stride Street Sneakers by Stride. Explore our curated fashion collection. Discover streetwear casual shoes.',
    'fashion',
    2299,
    3599,
    'INR',
    4.2,
    454,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'stride', 'street', 'sneakers', 'explore', 'our', 'curated', 'collection', 'discover', 'streetwear', 'casual', 'shoes', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0082"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-083',
    'AH-0083',
    'stride-everyday-canvas-shoes',
    'Stride Everyday Canvas Shoes',
    'Stride',
    'Stride Everyday Canvas Shoes by Stride. Explore our curated fashion collection. Discover canvas footwear casual.',
    'Stride Everyday Canvas Shoes by Stride. Explore our curated fashion collection. Discover canvas footwear casual.',
    'fashion',
    1299,
    2199,
    'INR',
    4.3,
    471,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'stride', 'everyday', 'canvas', 'shoes', 'explore', 'our', 'curated', 'collection', 'discover', 'footwear', 'casual', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0083"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-084',
    'AH-0084',
    'stride-premium-urban-shoes',
    'Stride Premium Urban Shoes',
    'Stride',
    'Stride Premium Urban Shoes by Stride. Explore our curated fashion collection. Discover premium casual footwear.',
    'Stride Premium Urban Shoes by Stride. Explore our curated fashion collection. Discover premium casual footwear.',
    'fashion',
    3499,
    4199,
    'INR',
    4.4,
    488,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['fashion', 'stride', 'premium', 'urban', 'shoes', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'footwear', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0084"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-085',
    'AH-0085',
    'stride-weekend-sneakers',
    'Stride Weekend Sneakers',
    'Stride',
    'Stride Weekend Sneakers by Stride. Explore our curated fashion collection. Discover weekend casual shoes.',
    'Stride Weekend Sneakers by Stride. Explore our curated fashion collection. Discover weekend casual shoes.',
    'fashion',
    1799,
    2299,
    'INR',
    4.5,
    25,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['fashion', 'stride', 'weekend', 'sneakers', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'shoes', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0085"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-086',
    'AH-0086',
    'stride-minimal-sneakers',
    'Stride Minimal Sneakers',
    'Stride',
    'Stride Minimal Sneakers by Stride. Explore our curated fashion collection. Discover minimal lifestyle footwear.',
    'Stride Minimal Sneakers by Stride. Explore our curated fashion collection. Discover minimal lifestyle footwear.',
    'fashion',
    2199,
    2999,
    'INR',
    4.6,
    42,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['fashion', 'stride', 'minimal', 'sneakers', 'explore', 'our', 'curated', 'collection', 'discover', 'lifestyle', 'footwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"fashion"},{"label":"Product code","value":"AH-0086"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-087',
    'AH-0087',
    'forma-scandinavian-accent-chair',
    'Forma Scandinavian Accent Chair',
    'Forma',
    'Forma Scandinavian Accent Chair by Forma. Explore our curated home living collection. Discover furniture seating living room.',
    'Forma Scandinavian Accent Chair by Forma. Explore our curated home living collection. Discover furniture seating living room.',
    'home-living',
    6499,
    9299,
    'INR',
    4.7,
    59,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'scandinavian', 'accent', 'chair', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'furniture', 'seating', 'room', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0087"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-088',
    'AH-0088',
    'forma-classic-dining-chair',
    'Forma Classic Dining Chair',
    'Forma',
    'Forma Classic Dining Chair by Forma. Explore our curated home living collection. Discover dining furniture seating.',
    'Forma Classic Dining Chair by Forma. Explore our curated home living collection. Discover dining furniture seating.',
    'home-living',
    3999,
    6199,
    'INR',
    4.8,
    76,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'classic', 'dining', 'chair', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'furniture', 'seating', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0088"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-089',
    'AH-0089',
    'forma-modern-reading-chair',
    'Forma Modern Reading Chair',
    'Forma',
    'Forma Modern Reading Chair by Forma. Explore our curated home living collection. Discover reading furniture lounge.',
    'Forma Modern Reading Chair by Forma. Explore our curated home living collection. Discover reading furniture lounge.',
    'home-living',
    8999,
    14999,
    'INR',
    4.9,
    93,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'modern', 'reading', 'chair', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'furniture', 'lounge', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0089"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-090',
    'AH-0090',
    'forma-minimal-office-chair',
    'Forma Minimal Office Chair',
    'Forma',
    'Forma Minimal Office Chair by Forma. Explore our curated home living collection. Discover office seating furniture.',
    'Forma Minimal Office Chair by Forma. Explore our curated home living collection. Discover office seating furniture.',
    'home-living',
    5999,
    7099,
    'INR',
    4.1,
    110,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'minimal', 'office', 'chair', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'seating', 'furniture', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0090"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-091',
    'AH-0091',
    'forma-premium-lounge-chair',
    'Forma Premium Lounge Chair',
    'Forma',
    'Forma Premium Lounge Chair by Forma. Explore our curated home living collection. Discover premium living room furniture.',
    'Forma Premium Lounge Chair by Forma. Explore our curated home living collection. Discover premium living room furniture.',
    'home-living',
    11999,
    14999,
    'INR',
    4.2,
    127,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'forma', 'premium', 'lounge', 'chair', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'room', 'furniture', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0091"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-092',
    'AH-0092',
    'forma-compact-two-seater-sofa',
    'Forma Compact Two Seater Sofa',
    'Forma',
    'Forma Compact Two Seater Sofa by Forma. Explore our curated home living collection. Discover couch living room furniture.',
    'Forma Compact Two Seater Sofa by Forma. Explore our curated home living collection. Discover couch living room furniture.',
    'home-living',
    15999,
    21399,
    'INR',
    4.3,
    144,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'compact', 'two', 'seater', 'sofa', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'couch', 'room', 'furniture', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0092"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-093',
    'AH-0093',
    'forma-modern-three-seater-sofa',
    'Forma Modern Three Seater Sofa',
    'Forma',
    'Forma Modern Three Seater Sofa by Forma. Explore our curated home living collection. Discover sofa couch furniture.',
    'Forma Modern Three Seater Sofa by Forma. Explore our curated home living collection. Discover sofa couch furniture.',
    'home-living',
    24999,
    35799,
    'INR',
    4.4,
    161,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'modern', 'three', 'seater', 'sofa', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'couch', 'furniture', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0093"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-094',
    'AH-0094',
    'forma-nordic-fabric-sofa',
    'Forma Nordic Fabric Sofa',
    'Forma',
    'Forma Nordic Fabric Sofa by Forma. Explore our curated home living collection. Discover fabric seating home decor.',
    'Forma Nordic Fabric Sofa by Forma. Explore our curated home living collection. Discover fabric seating home decor.',
    'home-living',
    21999,
    33899,
    'INR',
    4.5,
    178,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'nordic', 'fabric', 'sofa', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'seating', 'decor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0094"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-095',
    'AH-0095',
    'forma-premium-lounge-sofa',
    'Forma Premium Lounge Sofa',
    'Forma',
    'Forma Premium Lounge Sofa by Forma. Explore our curated home living collection. Discover premium living room couch.',
    'Forma Premium Lounge Sofa by Forma. Explore our curated home living collection. Discover premium living room couch.',
    'home-living',
    34999,
    58399,
    'INR',
    4.6,
    195,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'premium', 'lounge', 'sofa', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'room', 'couch', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0095"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-096',
    'AH-0096',
    'forma-minimal-coffee-table',
    'Forma Minimal Coffee Table',
    'Forma',
    'Forma Minimal Coffee Table by Forma. Explore our curated home living collection. Discover wooden table living room.',
    'Forma Minimal Coffee Table by Forma. Explore our curated home living collection. Discover wooden table living room.',
    'home-living',
    4499,
    5299,
    'INR',
    4.7,
    212,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'minimal', 'coffee', 'table', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'wooden', 'room', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0096"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-097',
    'AH-0097',
    'forma-compact-side-table',
    'Forma Compact Side Table',
    'Forma',
    'Forma Compact Side Table by Forma. Explore our curated home living collection. Discover side table furniture.',
    'Forma Compact Side Table by Forma. Explore our curated home living collection. Discover side table furniture.',
    'home-living',
    2499,
    3199,
    'INR',
    4.8,
    229,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'compact', 'side', 'table', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'furniture', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0097"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-098',
    'AH-0098',
    'forma-modern-study-desk',
    'Forma Modern Study Desk',
    'Forma',
    'Forma Modern Study Desk by Forma. Explore our curated home living collection. Discover study office desk furniture.',
    'Forma Modern Study Desk by Forma. Explore our curated home living collection. Discover study office desk furniture.',
    'home-living',
    6999,
    9399,
    'INR',
    4.9,
    246,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'forma', 'modern', 'study', 'desk', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'office', 'furniture', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0098"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-099',
    'AH-0099',
    'forma-nordic-dining-table',
    'Forma Nordic Dining Table',
    'Forma',
    'Forma Nordic Dining Table by Forma. Explore our curated home living collection. Discover dining room furniture.',
    'Forma Nordic Dining Table by Forma. Explore our curated home living collection. Discover dining room furniture.',
    'home-living',
    12999,
    18599,
    'INR',
    4.1,
    263,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'nordic', 'dining', 'table', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'room', 'furniture', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0099"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-100',
    'AH-0100',
    'forma-wooden-console-table',
    'Forma Wooden Console Table',
    'Forma',
    'Forma Wooden Console Table by Forma. Explore our curated home living collection. Discover wood furniture home.',
    'Forma Wooden Console Table by Forma. Explore our curated home living collection. Discover wood furniture home.',
    'home-living',
    5499,
    8499,
    'INR',
    4.2,
    280,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['home-living', 'home living', 'forma', 'wooden', 'console', 'table', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'wood', 'furniture', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Forma"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0100"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-101',
    'AH-0101',
    'glow-ambient-table-lamp',
    'Glow Ambient Table Lamp',
    'Glow',
    'Glow Ambient Table Lamp by Glow. Explore our curated home living collection. Discover lighting bedside decor.',
    'Glow Ambient Table Lamp by Glow. Explore our curated home living collection. Discover lighting bedside decor.',
    'home-living',
    1499,
    2499,
    'INR',
    4.3,
    297,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'glow', 'ambient', 'table', 'lamp', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'lighting', 'bedside', 'decor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Glow"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0101"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-102',
    'AH-0102',
    'glow-minimal-desk-lamp',
    'Glow Minimal Desk Lamp',
    'Glow',
    'Glow Minimal Desk Lamp by Glow. Explore our curated home living collection. Discover study lighting desk.',
    'Glow Minimal Desk Lamp by Glow. Explore our curated home living collection. Discover study lighting desk.',
    'home-living',
    999,
    1199,
    'INR',
    4.4,
    314,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'glow', 'minimal', 'desk', 'lamp', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'study', 'lighting', 'in-stock']::text[],
    '[{"label":"Brand","value":"Glow"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0102"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-103',
    'AH-0103',
    'glow-premium-bedside-lamp',
    'Glow Premium Bedside Lamp',
    'Glow',
    'Glow Premium Bedside Lamp by Glow. Explore our curated home living collection. Discover bedroom warm lighting.',
    'Glow Premium Bedside Lamp by Glow. Explore our curated home living collection. Discover bedroom warm lighting.',
    'home-living',
    2799,
    3499,
    'INR',
    4.5,
    331,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'glow', 'premium', 'bedside', 'lamp', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'bedroom', 'warm', 'lighting', 'in-stock']::text[],
    '[{"label":"Brand","value":"Glow"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0103"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-104',
    'AH-0104',
    'glow-classic-reading-lamp',
    'Glow Classic Reading Lamp',
    'Glow',
    'Glow Classic Reading Lamp by Glow. Explore our curated home living collection. Discover reading study light.',
    'Glow Classic Reading Lamp by Glow. Explore our curated home living collection. Discover reading study light.',
    'home-living',
    1799,
    2399,
    'INR',
    4.6,
    348,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'glow', 'classic', 'reading', 'lamp', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'study', 'light', 'in-stock']::text[],
    '[{"label":"Brand","value":"Glow"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0104"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-105',
    'AH-0105',
    'glow-nordic-accent-lamp',
    'Glow Nordic Accent Lamp',
    'Glow',
    'Glow Nordic Accent Lamp by Glow. Explore our curated home living collection. Discover decorative lighting home.',
    'Glow Nordic Accent Lamp by Glow. Explore our curated home living collection. Discover decorative lighting home.',
    'home-living',
    2499,
    3599,
    'INR',
    4.7,
    365,
    'active',
    FALSE,
    TRUE,
    TRUE,
    ARRAY['home-living', 'home living', 'glow', 'nordic', 'accent', 'lamp', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'decorative', 'lighting', 'bestseller', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Glow"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0105"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-106',
    'AH-0106',
    'leaf-indoor-plant',
    'Leaf Indoor Plant',
    'Leaf',
    'Leaf Indoor Plant by Leaf. Explore our curated home living collection. Discover green indoor gardening decor.',
    'Leaf Indoor Plant by Leaf. Explore our curated home living collection. Discover green indoor gardening decor.',
    'home-living',
    499,
    799,
    'INR',
    4.8,
    382,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'leaf', 'indoor', 'plant', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'green', 'gardening', 'decor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Leaf"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0106"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-107',
    'AH-0107',
    'leaf-desktop-succulent',
    'Leaf Desktop Succulent',
    'Leaf',
    'Leaf Desktop Succulent by Leaf. Explore our curated home living collection. Discover small plant office desk.',
    'Leaf Desktop Succulent by Leaf. Explore our curated home living collection. Discover small plant office desk.',
    'home-living',
    299,
    499,
    'INR',
    4.9,
    399,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'leaf', 'desktop', 'succulent', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'small', 'plant', 'office', 'desk', 'in-stock']::text[],
    '[{"label":"Brand","value":"Leaf"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0107"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-108',
    'AH-0108',
    'leaf-premium-ceramic-planter',
    'Leaf Premium Ceramic Planter',
    'Leaf',
    'Leaf Premium Ceramic Planter by Leaf. Explore our curated home living collection. Discover ceramic pot gardening.',
    'Leaf Premium Ceramic Planter by Leaf. Explore our curated home living collection. Discover ceramic pot gardening.',
    'home-living',
    799,
    999,
    'INR',
    4.1,
    416,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'leaf', 'premium', 'ceramic', 'planter', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'pot', 'gardening', 'in-stock']::text[],
    '[{"label":"Brand","value":"Leaf"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0108"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-109',
    'AH-0109',
    'leaf-living-room-plant',
    'Leaf Living Room Plant',
    'Leaf',
    'Leaf Living Room Plant by Leaf. Explore our curated home living collection. Discover indoor greenery decor.',
    'Leaf Living Room Plant by Leaf. Explore our curated home living collection. Discover indoor greenery decor.',
    'home-living',
    999,
    1299,
    'INR',
    4.2,
    433,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'leaf', 'living', 'room', 'plant', 'explore', 'our', 'curated', 'home', 'collection', 'discover', 'indoor', 'greenery', 'decor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Leaf"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0109"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-110',
    'AH-0110',
    'leaf-minimal-plant-set',
    'Leaf Minimal Plant Set',
    'Leaf',
    'Leaf Minimal Plant Set by Leaf. Explore our curated home living collection. Discover plant collection home.',
    'Leaf Minimal Plant Set by Leaf. Explore our curated home living collection. Discover plant collection home.',
    'home-living',
    1299,
    1799,
    'INR',
    4.3,
    450,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['home-living', 'home living', 'leaf', 'minimal', 'plant', 'set', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Leaf"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0110"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-111',
    'AH-0111',
    'nest-kitchen-essentials-set',
    'Nest Kitchen Essentials Set',
    'Nest',
    'Nest Kitchen Essentials Set by Nest. Explore our curated home living collection. Discover kitchen cooking utensils.',
    'Nest Kitchen Essentials Set by Nest. Explore our curated home living collection. Discover kitchen cooking utensils.',
    'home-living',
    2499,
    3599,
    'INR',
    4.4,
    467,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'kitchen', 'essentials', 'set', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'cooking', 'utensils', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0111"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-112',
    'AH-0112',
    'nest-premium-cookware-set',
    'Nest Premium Cookware Set',
    'Nest',
    'Nest Premium Cookware Set by Nest. Explore our curated home living collection. Discover cooking kitchen cookware.',
    'Nest Premium Cookware Set by Nest. Explore our curated home living collection. Discover cooking kitchen cookware.',
    'home-living',
    4999,
    7699,
    'INR',
    4.5,
    484,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'nest', 'premium', 'cookware', 'set', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'cooking', 'kitchen', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0112"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-113',
    'AH-0113',
    'nest-everyday-kitchen-kit',
    'Nest Everyday Kitchen Kit',
    'Nest',
    'Nest Everyday Kitchen Kit by Nest. Explore our curated home living collection. Discover kitchen accessories cooking.',
    'Nest Everyday Kitchen Kit by Nest. Explore our curated home living collection. Discover kitchen accessories cooking.',
    'home-living',
    1499,
    2499,
    'INR',
    4.6,
    21,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'everyday', 'kitchen', 'kit', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'accessories', 'cooking', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0113"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-114',
    'AH-0114',
    'nest-modern-dining-set',
    'Nest Modern Dining Set',
    'Nest',
    'Nest Modern Dining Set by Nest. Explore our curated home living collection. Discover dinnerware kitchen dining.',
    'Nest Modern Dining Set by Nest. Explore our curated home living collection. Discover dinnerware kitchen dining.',
    'home-living',
    2999,
    3599,
    'INR',
    4.7,
    38,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'modern', 'dining', 'set', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'dinnerware', 'kitchen', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0114"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-115',
    'AH-0115',
    'nest-soft-cushion',
    'Nest Soft Cushion',
    'Nest',
    'Nest Soft Cushion by Nest. Explore our curated home living collection. Discover pillow sofa decor.',
    'Nest Soft Cushion by Nest. Explore our curated home living collection. Discover pillow sofa decor.',
    'home-living',
    499,
    699,
    'INR',
    4.8,
    55,
    'out_of_stock',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'soft', 'cushion', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'pillow', 'sofa', 'decor', 'bestseller', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0115"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-116',
    'AH-0116',
    'nest-premium-cushion-set',
    'Nest Premium Cushion Set',
    'Nest',
    'Nest Premium Cushion Set by Nest. Explore our curated home living collection. Discover cushions home decor.',
    'Nest Premium Cushion Set by Nest. Explore our curated home living collection. Discover cushions home decor.',
    'home-living',
    1299,
    1799,
    'INR',
    4.9,
    72,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'premium', 'cushion', 'set', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'cushions', 'decor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0116"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-117',
    'AH-0117',
    'nest-textured-throw-pillow',
    'Nest Textured Throw Pillow',
    'Nest',
    'Nest Textured Throw Pillow by Nest. Explore our curated home living collection. Discover decorative pillow bedroom.',
    'Nest Textured Throw Pillow by Nest. Explore our curated home living collection. Discover decorative pillow bedroom.',
    'home-living',
    699,
    999,
    'INR',
    4.1,
    89,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'textured', 'throw', 'pillow', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'decorative', 'bedroom', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0117"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-118',
    'AH-0118',
    'nest-nordic-cushion-collection',
    'Nest Nordic Cushion Collection',
    'Nest',
    'Nest Nordic Cushion Collection by Nest. Explore our curated home living collection. Discover living room cushions.',
    'Nest Nordic Cushion Collection by Nest. Explore our curated home living collection. Discover living room cushions.',
    'home-living',
    1499,
    2399,
    'INR',
    4.2,
    106,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['home-living', 'home living', 'nest', 'nordic', 'cushion', 'collection', 'explore', 'our', 'curated', 'home', 'living', 'discover', 'room', 'cushions', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0118"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-119',
    'AH-0119',
    'nest-everyday-comfort-pillow',
    'Nest Everyday Comfort Pillow',
    'Nest',
    'Nest Everyday Comfort Pillow by Nest. Explore our curated home living collection. Discover soft pillow home.',
    'Nest Everyday Comfort Pillow by Nest. Explore our curated home living collection. Discover soft pillow home.',
    'home-living',
    899,
    1499,
    'INR',
    4.3,
    123,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['home-living', 'home living', 'nest', 'everyday', 'comfort', 'pillow', 'explore', 'our', 'curated', 'home', 'living', 'collection', 'discover', 'soft', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Nest"},{"label":"Category","value":"home living"},{"label":"Product code","value":"AH-0119"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-120',
    'AH-0120',
    'bloom-gentle-face-cleanser',
    'Bloom Gentle Face Cleanser',
    'Bloom',
    'Bloom Gentle Face Cleanser by Bloom. Explore our curated beauty collection. Discover face wash skincare cleanser.',
    'Bloom Gentle Face Cleanser by Bloom. Explore our curated beauty collection. Discover face wash skincare cleanser.',
    'beauty',
    399,
    499,
    'INR',
    4.4,
    140,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'bloom', 'gentle', 'face', 'cleanser', 'explore', 'our', 'curated', 'collection', 'discover', 'wash', 'skincare', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0120"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-121',
    'AH-0121',
    'bloom-hydrating-moisturizer',
    'Bloom Hydrating Moisturizer',
    'Bloom',
    'Bloom Hydrating Moisturizer by Bloom. Explore our curated beauty collection. Discover face cream hydration.',
    'Bloom Hydrating Moisturizer by Bloom. Explore our curated beauty collection. Discover face cream hydration.',
    'beauty',
    599,
    799,
    'INR',
    4.5,
    157,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'hydrating', 'moisturizer', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'cream', 'hydration', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0121"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-122',
    'AH-0122',
    'bloom-daily-sunscreen',
    'Bloom Daily Sunscreen',
    'Bloom',
    'Bloom Daily Sunscreen by Bloom. Explore our curated beauty collection. Discover sun protection skincare.',
    'Bloom Daily Sunscreen by Bloom. Explore our curated beauty collection. Discover sun protection skincare.',
    'beauty',
    699,
    999,
    'INR',
    4.6,
    174,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'daily', 'sunscreen', 'explore', 'our', 'curated', 'collection', 'discover', 'sun', 'protection', 'skincare', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0122"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-123',
    'AH-0123',
    'bloom-vitamin-c-serum',
    'Bloom Vitamin C Serum',
    'Bloom',
    'Bloom Vitamin C Serum by Bloom. Explore our curated beauty collection. Discover face serum skincare.',
    'Bloom Vitamin C Serum by Bloom. Explore our curated beauty collection. Discover face serum skincare.',
    'beauty',
    799,
    1199,
    'INR',
    4.7,
    191,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'vitamin', 'serum', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'skincare', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0123"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-124',
    'AH-0124',
    'bloom-hydrating-face-serum',
    'Bloom Hydrating Face Serum',
    'Bloom',
    'Bloom Hydrating Face Serum by Bloom. Explore our curated beauty collection. Discover hydration face serum.',
    'Bloom Hydrating Face Serum by Bloom. Explore our curated beauty collection. Discover hydration face serum.',
    'beauty',
    899,
    1399,
    'INR',
    4.8,
    208,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'hydrating', 'face', 'serum', 'explore', 'our', 'curated', 'collection', 'discover', 'hydration', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0124"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-125',
    'AH-0125',
    'bloom-daily-face-toner',
    'Bloom Daily Face Toner',
    'Bloom',
    'Bloom Daily Face Toner by Bloom. Explore our curated beauty collection. Discover toner facial skincare.',
    'Bloom Daily Face Toner by Bloom. Explore our curated beauty collection. Discover toner facial skincare.',
    'beauty',
    449,
    799,
    'INR',
    4.9,
    225,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'bloom', 'daily', 'face', 'toner', 'explore', 'our', 'curated', 'collection', 'discover', 'facial', 'skincare', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0125"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-126',
    'AH-0126',
    'bloom-night-care-cream',
    'Bloom Night Care Cream',
    'Bloom',
    'Bloom Night Care Cream by Bloom. Explore our curated beauty collection. Discover night moisturizer face.',
    'Bloom Night Care Cream by Bloom. Explore our curated beauty collection. Discover night moisturizer face.',
    'beauty',
    999,
    1199,
    'INR',
    4.1,
    242,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['beauty', 'bloom', 'night', 'care', 'cream', 'explore', 'our', 'curated', 'collection', 'discover', 'moisturizer', 'face', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0126"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-127',
    'AH-0127',
    'bloom-gentle-exfoliating-scrub',
    'Bloom Gentle Exfoliating Scrub',
    'Bloom',
    'Bloom Gentle Exfoliating Scrub by Bloom. Explore our curated beauty collection. Discover face scrub skincare.',
    'Bloom Gentle Exfoliating Scrub by Bloom. Explore our curated beauty collection. Discover face scrub skincare.',
    'beauty',
    499,
    699,
    'INR',
    4.2,
    259,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'gentle', 'exfoliating', 'scrub', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'skincare', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0127"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-128',
    'AH-0128',
    'bloom-daily-body-lotion',
    'Bloom Daily Body Lotion',
    'Bloom',
    'Bloom Daily Body Lotion by Bloom. Explore our curated beauty collection. Discover body care moisturizer.',
    'Bloom Daily Body Lotion by Bloom. Explore our curated beauty collection. Discover body care moisturizer.',
    'beauty',
    549,
    799,
    'INR',
    4.3,
    276,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'daily', 'body', 'lotion', 'explore', 'our', 'curated', 'collection', 'discover', 'care', 'moisturizer', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0128"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-129',
    'AH-0129',
    'bloom-refreshing-body-wash',
    'Bloom Refreshing Body Wash',
    'Bloom',
    'Bloom Refreshing Body Wash by Bloom. Explore our curated beauty collection. Discover bath shower body care.',
    'Bloom Refreshing Body Wash by Bloom. Explore our curated beauty collection. Discover bath shower body care.',
    'beauty',
    399,
    599,
    'INR',
    4.4,
    293,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'refreshing', 'body', 'wash', 'explore', 'our', 'curated', 'collection', 'discover', 'bath', 'shower', 'care', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0129"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-130',
    'AH-0130',
    'bloom-nourishing-hand-cream',
    'Bloom Nourishing Hand Cream',
    'Bloom',
    'Bloom Nourishing Hand Cream by Bloom. Explore our curated beauty collection. Discover hand moisturizer cream.',
    'Bloom Nourishing Hand Cream by Bloom. Explore our curated beauty collection. Discover hand moisturizer cream.',
    'beauty',
    299,
    499,
    'INR',
    4.5,
    310,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'bloom', 'nourishing', 'hand', 'cream', 'explore', 'our', 'curated', 'collection', 'discover', 'moisturizer', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0130"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-131',
    'AH-0131',
    'bloom-complete-skincare-kit',
    'Bloom Complete Skincare Kit',
    'Bloom',
    'Bloom Complete Skincare Kit by Bloom. Explore our curated beauty collection. Discover skincare gift collection.',
    'Bloom Complete Skincare Kit by Bloom. Explore our curated beauty collection. Discover skincare gift collection.',
    'beauty',
    1999,
    3399,
    'INR',
    4.6,
    327,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'complete', 'skincare', 'kit', 'explore', 'our', 'curated', 'collection', 'discover', 'gift', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0131"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-132',
    'AH-0132',
    'bloom-travel-skincare-set',
    'Bloom Travel Skincare Set',
    'Bloom',
    'Bloom Travel Skincare Set by Bloom. Explore our curated beauty collection. Discover travel face care kit.',
    'Bloom Travel Skincare Set by Bloom. Explore our curated beauty collection. Discover travel face care kit.',
    'beauty',
    899,
    1099,
    'INR',
    4.7,
    344,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'bloom', 'travel', 'skincare', 'set', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'care', 'kit', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Bloom"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0132"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-133',
    'AH-0133',
    'aura-everyday-lipstick',
    'Aura Everyday Lipstick',
    'Aura',
    'Aura Everyday Lipstick by Aura. Explore our curated beauty collection. Discover lip makeup cosmetics.',
    'Aura Everyday Lipstick by Aura. Explore our curated beauty collection. Discover lip makeup cosmetics.',
    'beauty',
    499,
    699,
    'INR',
    4.8,
    361,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['beauty', 'aura', 'everyday', 'lipstick', 'explore', 'our', 'curated', 'collection', 'discover', 'lip', 'makeup', 'cosmetics', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0133"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-134',
    'AH-0134',
    'aura-matte-lip-collection',
    'Aura Matte Lip Collection',
    'Aura',
    'Aura Matte Lip Collection by Aura. Explore our curated beauty collection. Discover lipstick matte makeup.',
    'Aura Matte Lip Collection by Aura. Explore our curated beauty collection. Discover lipstick matte makeup.',
    'beauty',
    899,
    1199,
    'INR',
    4.9,
    378,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'matte', 'lip', 'collection', 'explore', 'our', 'curated', 'discover', 'lipstick', 'makeup', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0134"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-135',
    'AH-0135',
    'aura-natural-makeup-kit',
    'Aura Natural Makeup Kit',
    'Aura',
    'Aura Natural Makeup Kit by Aura. Explore our curated beauty collection. Discover makeup cosmetics face.',
    'Aura Natural Makeup Kit by Aura. Explore our curated beauty collection. Discover makeup cosmetics face.',
    'beauty',
    1499,
    2199,
    'INR',
    4.1,
    395,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'aura', 'natural', 'makeup', 'kit', 'explore', 'our', 'curated', 'collection', 'discover', 'cosmetics', 'face', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0135"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-136',
    'AH-0136',
    'aura-premium-foundation',
    'Aura Premium Foundation',
    'Aura',
    'Aura Premium Foundation by Aura. Explore our curated beauty collection. Discover face foundation makeup.',
    'Aura Premium Foundation by Aura. Explore our curated beauty collection. Discover face foundation makeup.',
    'beauty',
    999,
    1599,
    'INR',
    4.2,
    412,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'premium', 'foundation', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'makeup', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0136"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-137',
    'AH-0137',
    'aura-everyday-concealer',
    'Aura Everyday Concealer',
    'Aura',
    'Aura Everyday Concealer by Aura. Explore our curated beauty collection. Discover concealer face cosmetics.',
    'Aura Everyday Concealer by Aura. Explore our curated beauty collection. Discover concealer face cosmetics.',
    'beauty',
    599,
    999,
    'INR',
    4.3,
    429,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'everyday', 'concealer', 'explore', 'our', 'curated', 'collection', 'discover', 'face', 'cosmetics', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0137"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-138',
    'AH-0138',
    'aura-professional-brush-set',
    'Aura Professional Brush Set',
    'Aura',
    'Aura Professional Brush Set by Aura. Explore our curated beauty collection. Discover makeup brushes tools.',
    'Aura Professional Brush Set by Aura. Explore our curated beauty collection. Discover makeup brushes tools.',
    'beauty',
    1299,
    1599,
    'INR',
    4.4,
    446,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'professional', 'brush', 'set', 'explore', 'our', 'curated', 'collection', 'discover', 'makeup', 'brushes', 'tools', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0138"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-139',
    'AH-0139',
    'aura-classic-eyeshadow-palette',
    'Aura Classic Eyeshadow Palette',
    'Aura',
    'Aura Classic Eyeshadow Palette by Aura. Explore our curated beauty collection. Discover eye shadow makeup.',
    'Aura Classic Eyeshadow Palette by Aura. Explore our curated beauty collection. Discover eye shadow makeup.',
    'beauty',
    899,
    1199,
    'INR',
    4.5,
    463,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'classic', 'eyeshadow', 'palette', 'explore', 'our', 'curated', 'collection', 'discover', 'eye', 'shadow', 'makeup', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0139"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-140',
    'AH-0140',
    'aura-everyday-blush',
    'Aura Everyday Blush',
    'Aura',
    'Aura Everyday Blush by Aura. Explore our curated beauty collection. Discover cheek blush cosmetics.',
    'Aura Everyday Blush by Aura. Explore our curated beauty collection. Discover cheek blush cosmetics.',
    'beauty',
    499,
    699,
    'INR',
    4.6,
    480,
    'active',
    FALSE,
    TRUE,
    TRUE,
    ARRAY['beauty', 'aura', 'everyday', 'blush', 'explore', 'our', 'curated', 'collection', 'discover', 'cheek', 'cosmetics', 'bestseller', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0140"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-141',
    'AH-0141',
    'aura-complete-beauty-collection',
    'Aura Complete Beauty Collection',
    'Aura',
    'Aura Complete Beauty Collection by Aura. Explore our curated beauty collection. Discover beauty makeup gift set.',
    'Aura Complete Beauty Collection by Aura. Explore our curated beauty collection. Discover beauty makeup gift set.',
    'beauty',
    2499,
    3599,
    'INR',
    4.7,
    497,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'aura', 'complete', 'collection', 'explore', 'our', 'curated', 'discover', 'makeup', 'gift', 'set', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0141"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-142',
    'AH-0142',
    'sol-fresh-eau-de-parfum',
    'Sol Fresh Eau De Parfum',
    'Sol',
    'Sol Fresh Eau De Parfum by Sol. Explore our curated beauty collection. Discover fragrance perfume fresh.',
    'Sol Fresh Eau De Parfum by Sol. Explore our curated beauty collection. Discover fragrance perfume fresh.',
    'beauty',
    1299,
    1999,
    'INR',
    4.8,
    34,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'sol', 'fresh', 'eau', 'parfum', 'explore', 'our', 'curated', 'collection', 'discover', 'fragrance', 'perfume', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0142"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-143',
    'AH-0143',
    'sol-midnight-fragrance',
    'Sol Midnight Fragrance',
    'Sol',
    'Sol Midnight Fragrance by Sol. Explore our curated beauty collection. Discover evening perfume fragrance.',
    'Sol Midnight Fragrance by Sol. Explore our curated beauty collection. Discover evening perfume fragrance.',
    'beauty',
    1799,
    2999,
    'INR',
    4.9,
    51,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'sol', 'midnight', 'fragrance', 'explore', 'our', 'curated', 'collection', 'discover', 'evening', 'perfume', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0143"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-144',
    'AH-0144',
    'sol-floral-eau-de-parfum',
    'Sol Floral Eau De Parfum',
    'Sol',
    'Sol Floral Eau De Parfum by Sol. Explore our curated beauty collection. Discover floral perfume scent.',
    'Sol Floral Eau De Parfum by Sol. Explore our curated beauty collection. Discover floral perfume scent.',
    'beauty',
    1499,
    1799,
    'INR',
    4.1,
    68,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'sol', 'floral', 'eau', 'parfum', 'explore', 'our', 'curated', 'collection', 'discover', 'perfume', 'scent', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0144"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-145',
    'AH-0145',
    'sol-classic-signature-perfume',
    'Sol Classic Signature Perfume',
    'Sol',
    'Sol Classic Signature Perfume by Sol. Explore our curated beauty collection. Discover signature fragrance.',
    'Sol Classic Signature Perfume by Sol. Explore our curated beauty collection. Discover signature fragrance.',
    'beauty',
    1999,
    2499,
    'INR',
    4.2,
    85,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['beauty', 'sol', 'classic', 'signature', 'perfume', 'explore', 'our', 'curated', 'collection', 'discover', 'fragrance', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0145"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-146',
    'AH-0146',
    'sol-ocean-breeze-perfume',
    'Sol Ocean Breeze Perfume',
    'Sol',
    'Sol Ocean Breeze Perfume by Sol. Explore our curated beauty collection. Discover fresh ocean fragrance.',
    'Sol Ocean Breeze Perfume by Sol. Explore our curated beauty collection. Discover fresh ocean fragrance.',
    'beauty',
    999,
    1399,
    'INR',
    4.3,
    102,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'sol', 'ocean', 'breeze', 'perfume', 'explore', 'our', 'curated', 'collection', 'discover', 'fresh', 'fragrance', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0146"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-147',
    'AH-0147',
    'sol-luxury-fragrance-collection',
    'Sol Luxury Fragrance Collection',
    'Sol',
    'Sol Luxury Fragrance Collection by Sol. Explore our curated beauty collection. Discover premium perfume gift set.',
    'Sol Luxury Fragrance Collection by Sol. Explore our curated beauty collection. Discover premium perfume gift set.',
    'beauty',
    2999,
    4299,
    'INR',
    4.4,
    119,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['beauty', 'sol', 'luxury', 'fragrance', 'collection', 'explore', 'our', 'curated', 'discover', 'premium', 'perfume', 'gift', 'set', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0147"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-148',
    'AH-0148',
    'sol-everyday-travel-perfume',
    'Sol Everyday Travel Perfume',
    'Sol',
    'Sol Everyday Travel Perfume by Sol. Explore our curated beauty collection. Discover portable travel fragrance.',
    'Sol Everyday Travel Perfume by Sol. Explore our curated beauty collection. Discover portable travel fragrance.',
    'beauty',
    599,
    999,
    'INR',
    4.5,
    136,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['beauty', 'sol', 'everyday', 'travel', 'perfume', 'explore', 'our', 'curated', 'collection', 'discover', 'portable', 'fragrance', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"beauty"},{"label":"Product code","value":"AH-0148"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-149',
    'AH-0149',
    'stride-road-running-shoes',
    'Stride Road Running Shoes',
    'Stride',
    'Stride Road Running Shoes by Stride. Explore our curated sports fitness collection. Discover running athletic footwear.',
    'Stride Road Running Shoes by Stride. Explore our curated sports fitness collection. Discover running athletic footwear.',
    'sports-fitness',
    3499,
    5899,
    'INR',
    4.6,
    153,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'road', 'running', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'athletic', 'footwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0149"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-150',
    'AH-0150',
    'stride-marathon-running-shoes',
    'Stride Marathon Running Shoes',
    'Stride',
    'Stride Marathon Running Shoes by Stride. Explore our curated sports fitness collection. Discover marathon running sports.',
    'Stride Marathon Running Shoes by Stride. Explore our curated sports fitness collection. Discover marathon running sports.',
    'sports-fitness',
    4999,
    5899,
    'INR',
    4.7,
    170,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'marathon', 'running', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0150"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-151',
    'AH-0151',
    'stride-gym-training-sneakers',
    'Stride Gym Training Sneakers',
    'Stride',
    'Stride Gym Training Sneakers by Stride. Explore our curated sports fitness collection. Discover gym workout shoes.',
    'Stride Gym Training Sneakers by Stride. Explore our curated sports fitness collection. Discover gym workout shoes.',
    'sports-fitness',
    2499,
    3199,
    'INR',
    4.8,
    187,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'gym', 'training', 'sneakers', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'workout', 'shoes', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0151"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-152',
    'AH-0152',
    'stride-lightweight-running-shoes',
    'Stride Lightweight Running Shoes',
    'Stride',
    'Stride Lightweight Running Shoes by Stride. Explore our curated sports fitness collection. Discover lightweight sports shoes.',
    'Stride Lightweight Running Shoes by Stride. Explore our curated sports fitness collection. Discover lightweight sports shoes.',
    'sports-fitness',
    2799,
    3799,
    'INR',
    4.9,
    204,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'lightweight', 'running', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0152"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-153',
    'AH-0153',
    'stride-trail-running-shoes',
    'Stride Trail Running Shoes',
    'Stride',
    'Stride Trail Running Shoes by Stride. Explore our curated sports fitness collection. Discover trail outdoor footwear.',
    'Stride Trail Running Shoes by Stride. Explore our curated sports fitness collection. Discover trail outdoor footwear.',
    'sports-fitness',
    3999,
    5799,
    'INR',
    4.1,
    221,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'trail', 'running', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'outdoor', 'footwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0153"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-154',
    'AH-0154',
    'stride-everyday-walking-shoes',
    'Stride Everyday Walking Shoes',
    'Stride',
    'Stride Everyday Walking Shoes by Stride. Explore our curated sports fitness collection. Discover walking fitness shoes.',
    'Stride Everyday Walking Shoes by Stride. Explore our curated sports fitness collection. Discover walking fitness shoes.',
    'sports-fitness',
    1999,
    3099,
    'INR',
    4.2,
    238,
    'active',
    TRUE,
    FALSE,
    TRUE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'everyday', 'walking', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'featured', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0154"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-155',
    'AH-0155',
    'stride-professional-training-shoes',
    'Stride Professional Training Shoes',
    'Stride',
    'Stride Professional Training Shoes by Stride. Explore our curated sports fitness collection. Discover professional workout footwear.',
    'Stride Professional Training Shoes by Stride. Explore our curated sports fitness collection. Discover professional workout footwear.',
    'sports-fitness',
    5499,
    9199,
    'INR',
    4.3,
    255,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'stride', 'professional', 'training', 'shoes', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'workout', 'footwear', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Stride"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0155"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-156',
    'AH-0156',
    'motion-classic-yoga-mat',
    'Motion Classic Yoga Mat',
    'Motion',
    'Motion Classic Yoga Mat by Motion. Explore our curated sports fitness collection. Discover yoga exercise mat.',
    'Motion Classic Yoga Mat by Motion. Explore our curated sports fitness collection. Discover yoga exercise mat.',
    'sports-fitness',
    799,
    999,
    'INR',
    4.4,
    272,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'classic', 'yoga', 'mat', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'exercise', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0156"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-157',
    'AH-0157',
    'motion-premium-yoga-mat',
    'Motion Premium Yoga Mat',
    'Motion',
    'Motion Premium Yoga Mat by Motion. Explore our curated sports fitness collection. Discover premium yoga fitness.',
    'Motion Premium Yoga Mat by Motion. Explore our curated sports fitness collection. Discover premium yoga fitness.',
    'sports-fitness',
    1499,
    1899,
    'INR',
    4.5,
    289,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'premium', 'yoga', 'mat', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0157"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-158',
    'AH-0158',
    'motion-travel-yoga-mat',
    'Motion Travel Yoga Mat',
    'Motion',
    'Motion Travel Yoga Mat by Motion. Explore our curated sports fitness collection. Discover portable yoga exercise.',
    'Motion Travel Yoga Mat by Motion. Explore our curated sports fitness collection. Discover portable yoga exercise.',
    'sports-fitness',
    999,
    1399,
    'INR',
    4.6,
    306,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'travel', 'yoga', 'mat', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'portable', 'exercise', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0158"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-159',
    'AH-0159',
    'motion-studio-yoga-kit',
    'Motion Studio Yoga Kit',
    'Motion',
    'Motion Studio Yoga Kit by Motion. Explore our curated sports fitness collection. Discover yoga workout accessories.',
    'Motion Studio Yoga Kit by Motion. Explore our curated sports fitness collection. Discover yoga workout accessories.',
    'sports-fitness',
    1999,
    2899,
    'INR',
    4.7,
    323,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'studio', 'yoga', 'kit', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'workout', 'accessories', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0159"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-160',
    'AH-0160',
    'motion-beginner-yoga-set',
    'Motion Beginner Yoga Set',
    'Motion',
    'Motion Beginner Yoga Set by Motion. Explore our curated sports fitness collection. Discover beginner fitness yoga.',
    'Motion Beginner Yoga Set by Motion. Explore our curated sports fitness collection. Discover beginner fitness yoga.',
    'sports-fitness',
    1299,
    1999,
    'INR',
    4.8,
    340,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'beginner', 'yoga', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0160"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-161',
    'AH-0161',
    'motion-2kg-dumbbell-set',
    'Motion 2kg Dumbbell Set',
    'Motion',
    'Motion 2kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover weights strength workout.',
    'Motion 2kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover weights strength workout.',
    'sports-fitness',
    899,
    1499,
    'INR',
    4.9,
    357,
    'out_of_stock',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', '2kg', 'dumbbell', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'weights', 'strength', 'workout', 'new-arrival', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0161"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-162',
    'AH-0162',
    'motion-5kg-dumbbell-set',
    'Motion 5kg Dumbbell Set',
    'Motion',
    'Motion 5kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover gym strength training weights.',
    'Motion 5kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover gym strength training weights.',
    'sports-fitness',
    1799,
    2199,
    'INR',
    4.1,
    374,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', '5kg', 'dumbbell', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'gym', 'strength', 'training', 'weights', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0162"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-163',
    'AH-0163',
    'motion-10kg-dumbbell-set',
    'Motion 10kg Dumbbell Set',
    'Motion',
    'Motion 10kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover heavy strength training.',
    'Motion 10kg Dumbbell Set by Motion. Explore our curated sports fitness collection. Discover heavy strength training.',
    'sports-fitness',
    2999,
    3799,
    'INR',
    4.2,
    391,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', '10kg', 'dumbbell', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'heavy', 'strength', 'training', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0163"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-164',
    'AH-0164',
    'motion-adjustable-dumbbell',
    'Motion Adjustable Dumbbell',
    'Motion',
    'Motion Adjustable Dumbbell by Motion. Explore our curated sports fitness collection. Discover adjustable gym weights.',
    'Motion Adjustable Dumbbell by Motion. Explore our curated sports fitness collection. Discover adjustable gym weights.',
    'sports-fitness',
    4499,
    5999,
    'INR',
    4.3,
    408,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'adjustable', 'dumbbell', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'gym', 'weights', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0164"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-165',
    'AH-0165',
    'motion-home-gym-weight-kit',
    'Motion Home Gym Weight Kit',
    'Motion',
    'Motion Home Gym Weight Kit by Motion. Explore our curated sports fitness collection. Discover home gym workout weights.',
    'Motion Home Gym Weight Kit by Motion. Explore our curated sports fitness collection. Discover home gym workout weights.',
    'sports-fitness',
    5999,
    8599,
    'INR',
    4.4,
    425,
    'active',
    TRUE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'home', 'gym', 'weight', 'kit', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'workout', 'weights', 'featured', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0165"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-166',
    'AH-0166',
    'motion-resistance-training-kit',
    'Motion Resistance Training Kit',
    'Motion',
    'Motion Resistance Training Kit by Motion. Explore our curated sports fitness collection. Discover resistance bands exercise.',
    'Motion Resistance Training Kit by Motion. Explore our curated sports fitness collection. Discover resistance bands exercise.',
    'sports-fitness',
    799,
    1299,
    'INR',
    4.5,
    442,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'resistance', 'training', 'kit', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'bands', 'exercise', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0166"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-167',
    'AH-0167',
    'motion-home-workout-kit',
    'Motion Home Workout Kit',
    'Motion',
    'Motion Home Workout Kit by Motion. Explore our curated sports fitness collection. Discover home exercise fitness.',
    'Motion Home Workout Kit by Motion. Explore our curated sports fitness collection. Discover home exercise fitness.',
    'sports-fitness',
    1499,
    2499,
    'INR',
    4.6,
    459,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'home', 'workout', 'kit', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'exercise', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0167"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-168',
    'AH-0168',
    'motion-professional-fitness-kit',
    'Motion Professional Fitness Kit',
    'Motion',
    'Motion Professional Fitness Kit by Motion. Explore our curated sports fitness collection. Discover gym training equipment.',
    'Motion Professional Fitness Kit by Motion. Explore our curated sports fitness collection. Discover gym training equipment.',
    'sports-fitness',
    2999,
    3599,
    'INR',
    4.7,
    476,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'professional', 'fitness', 'kit', 'explore', 'our', 'curated', 'sports', 'collection', 'discover', 'gym', 'training', 'equipment', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0168"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-169',
    'AH-0169',
    'motion-strength-training-set',
    'Motion Strength Training Set',
    'Motion',
    'Motion Strength Training Set by Motion. Explore our curated sports fitness collection. Discover strength exercise equipment.',
    'Motion Strength Training Set by Motion. Explore our curated sports fitness collection. Discover strength exercise equipment.',
    'sports-fitness',
    3499,
    4399,
    'INR',
    4.8,
    493,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'strength', 'training', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'exercise', 'equipment', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0169"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-170',
    'AH-0170',
    'motion-core-workout-set',
    'Motion Core Workout Set',
    'Motion',
    'Motion Core Workout Set by Motion. Explore our curated sports fitness collection. Discover core abdominal exercise.',
    'Motion Core Workout Set by Motion. Explore our curated sports fitness collection. Discover core abdominal exercise.',
    'sports-fitness',
    1299,
    1799,
    'INR',
    4.9,
    30,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'core', 'workout', 'set', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'abdominal', 'exercise', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0170"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-171',
    'AH-0171',
    'trail-urban-bicycle',
    'Trail Urban Bicycle',
    'Trail',
    'Trail Urban Bicycle by Trail. Explore our curated sports fitness collection. Discover cycling bicycle city.',
    'Trail Urban Bicycle by Trail. Explore our curated sports fitness collection. Discover cycling bicycle city.',
    'sports-fitness',
    12999,
    18599,
    'INR',
    4.1,
    47,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'trail', 'urban', 'bicycle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'cycling', 'city', 'in-stock']::text[],
    '[{"label":"Brand","value":"Trail"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0171"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-172',
    'AH-0172',
    'trail-mountain-bicycle',
    'Trail Mountain Bicycle',
    'Trail',
    'Trail Mountain Bicycle by Trail. Explore our curated sports fitness collection. Discover mountain cycling outdoor.',
    'Trail Mountain Bicycle by Trail. Explore our curated sports fitness collection. Discover mountain cycling outdoor.',
    'sports-fitness',
    18999,
    29299,
    'INR',
    4.2,
    64,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'trail', 'mountain', 'bicycle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'cycling', 'outdoor', 'in-stock']::text[],
    '[{"label":"Brand","value":"Trail"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0172"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-173',
    'AH-0173',
    'trail-road-bicycle',
    'Trail Road Bicycle',
    'Trail',
    'Trail Road Bicycle by Trail. Explore our curated sports fitness collection. Discover road cycling sports.',
    'Trail Road Bicycle by Trail. Explore our curated sports fitness collection. Discover road cycling sports.',
    'sports-fitness',
    22999,
    38399,
    'INR',
    4.3,
    81,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'trail', 'road', 'bicycle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'cycling', 'in-stock']::text[],
    '[{"label":"Brand","value":"Trail"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0173"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-174',
    'AH-0174',
    'trail-weekend-bicycle',
    'Trail Weekend Bicycle',
    'Trail',
    'Trail Weekend Bicycle by Trail. Explore our curated sports fitness collection. Discover casual cycling bicycle.',
    'Trail Weekend Bicycle by Trail. Explore our curated sports fitness collection. Discover casual cycling bicycle.',
    'sports-fitness',
    9999,
    11799,
    'INR',
    4.4,
    98,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'trail', 'weekend', 'bicycle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'casual', 'cycling', 'in-stock']::text[],
    '[{"label":"Brand","value":"Trail"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0174"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-175',
    'AH-0175',
    'motion-sports-water-bottle',
    'Motion Sports Water Bottle',
    'Motion',
    'Motion Sports Water Bottle by Motion. Explore our curated sports fitness collection. Discover hydration gym water bottle.',
    'Motion Sports Water Bottle by Motion. Explore our curated sports fitness collection. Discover hydration gym water bottle.',
    'sports-fitness',
    499,
    699,
    'INR',
    4.5,
    115,
    'active',
    FALSE,
    TRUE,
    TRUE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'sports', 'water', 'bottle', 'explore', 'our', 'curated', 'fitness', 'collection', 'discover', 'hydration', 'gym', 'bestseller', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0175"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-176',
    'AH-0176',
    'motion-insulated-gym-bottle',
    'Motion Insulated Gym Bottle',
    'Motion',
    'Motion Insulated Gym Bottle by Motion. Explore our curated sports fitness collection. Discover insulated sports hydration.',
    'Motion Insulated Gym Bottle by Motion. Explore our curated sports fitness collection. Discover insulated sports hydration.',
    'sports-fitness',
    899,
    1199,
    'INR',
    4.6,
    132,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'insulated', 'gym', 'bottle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'hydration', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0176"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-177',
    'AH-0177',
    'motion-premium-training-bottle',
    'Motion Premium Training Bottle',
    'Motion',
    'Motion Premium Training Bottle by Motion. Explore our curated sports fitness collection. Discover fitness hydration bottle.',
    'Motion Premium Training Bottle by Motion. Explore our curated sports fitness collection. Discover fitness hydration bottle.',
    'sports-fitness',
    1199,
    1799,
    'INR',
    4.7,
    149,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['sports-fitness', 'sports fitness', 'motion', 'premium', 'training', 'bottle', 'explore', 'our', 'curated', 'sports', 'fitness', 'collection', 'discover', 'hydration', 'in-stock']::text[],
    '[{"label":"Brand","value":"Motion"},{"label":"Category","value":"sports fitness"},{"label":"Product code","value":"AH-0177"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-178',
    'AH-0178',
    'carry-professional-laptop-backpack',
    'Carry Professional Laptop Backpack',
    'Carry',
    'Carry Professional Laptop Backpack by Carry. Explore our curated accessories collection. Discover laptop bag office travel.',
    'Carry Professional Laptop Backpack by Carry. Explore our curated accessories collection. Discover laptop bag office travel.',
    'accessories',
    2499,
    3899,
    'INR',
    4.8,
    166,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'professional', 'laptop', 'backpack', 'explore', 'our', 'curated', 'collection', 'discover', 'bag', 'office', 'travel', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0178"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-179',
    'AH-0179',
    'carry-urban-travel-backpack',
    'Carry Urban Travel Backpack',
    'Carry',
    'Carry Urban Travel Backpack by Carry. Explore our curated accessories collection. Discover travel bag luggage.',
    'Carry Urban Travel Backpack by Carry. Explore our curated accessories collection. Discover travel bag luggage.',
    'accessories',
    2999,
    4999,
    'INR',
    4.9,
    183,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'urban', 'travel', 'backpack', 'explore', 'our', 'curated', 'collection', 'discover', 'bag', 'luggage', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0179"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-180',
    'AH-0180',
    'carry-student-backpack',
    'Carry Student Backpack',
    'Carry',
    'Carry Student Backpack by Carry. Explore our curated accessories collection. Discover school college bag.',
    'Carry Student Backpack by Carry. Explore our curated accessories collection. Discover school college bag.',
    'accessories',
    999,
    1199,
    'INR',
    4.1,
    200,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'carry', 'student', 'backpack', 'explore', 'our', 'curated', 'collection', 'discover', 'school', 'college', 'bag', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0180"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-181',
    'AH-0181',
    'carry-compact-daypack',
    'Carry Compact Daypack',
    'Carry',
    'Carry Compact Daypack by Carry. Explore our curated accessories collection. Discover small backpack everyday.',
    'Carry Compact Daypack by Carry. Explore our curated accessories collection. Discover small backpack everyday.',
    'accessories',
    1299,
    1699,
    'INR',
    4.2,
    217,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'compact', 'daypack', 'explore', 'our', 'curated', 'collection', 'discover', 'small', 'backpack', 'everyday', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0181"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-182',
    'AH-0182',
    'carry-adventure-backpack',
    'Carry Adventure Backpack',
    'Carry',
    'Carry Adventure Backpack by Carry. Explore our curated accessories collection. Discover outdoor travel hiking bag.',
    'Carry Adventure Backpack by Carry. Explore our curated accessories collection. Discover outdoor travel hiking bag.',
    'accessories',
    3499,
    4699,
    'INR',
    4.3,
    234,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['accessories', 'carry', 'adventure', 'backpack', 'explore', 'our', 'curated', 'collection', 'discover', 'outdoor', 'travel', 'hiking', 'bag', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0182"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-183',
    'AH-0183',
    'carry-premium-office-backpack',
    'Carry Premium Office Backpack',
    'Carry',
    'Carry Premium Office Backpack by Carry. Explore our curated accessories collection. Discover business laptop bag.',
    'Carry Premium Office Backpack by Carry. Explore our curated accessories collection. Discover business laptop bag.',
    'accessories',
    3999,
    5799,
    'INR',
    4.4,
    251,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'premium', 'office', 'backpack', 'explore', 'our', 'curated', 'collection', 'discover', 'business', 'laptop', 'bag', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0183"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-184',
    'AH-0184',
    'aura-classic-handbag',
    'Aura Classic Handbag',
    'Aura',
    'Aura Classic Handbag by Aura. Explore our curated accessories collection. Discover women handbag fashion.',
    'Aura Classic Handbag by Aura. Explore our curated accessories collection. Discover women handbag fashion.',
    'accessories',
    1999,
    3099,
    'INR',
    4.5,
    268,
    'out_of_stock',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'classic', 'handbag', 'explore', 'our', 'curated', 'collection', 'discover', 'women', 'fashion', 'out-of-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0184"},{"label":"Availability","value":"Out of stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-185',
    'AH-0185',
    'aura-premium-shoulder-bag',
    'Aura Premium Shoulder Bag',
    'Aura',
    'Aura Premium Shoulder Bag by Aura. Explore our curated accessories collection. Discover shoulder handbag.',
    'Aura Premium Shoulder Bag by Aura. Explore our curated accessories collection. Discover shoulder handbag.',
    'accessories',
    2999,
    4999,
    'INR',
    4.6,
    285,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'aura', 'premium', 'shoulder', 'bag', 'explore', 'our', 'curated', 'collection', 'discover', 'handbag', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0185"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-186',
    'AH-0186',
    'aura-everyday-tote-bag',
    'Aura Everyday Tote Bag',
    'Aura',
    'Aura Everyday Tote Bag by Aura. Explore our curated accessories collection. Discover tote shopping handbag.',
    'Aura Everyday Tote Bag by Aura. Explore our curated accessories collection. Discover tote shopping handbag.',
    'accessories',
    1499,
    1799,
    'INR',
    4.7,
    302,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'everyday', 'tote', 'bag', 'explore', 'our', 'curated', 'collection', 'discover', 'shopping', 'handbag', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0186"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-187',
    'AH-0187',
    'aura-compact-crossbody-bag',
    'Aura Compact Crossbody Bag',
    'Aura',
    'Aura Compact Crossbody Bag by Aura. Explore our curated accessories collection. Discover crossbody fashion bag.',
    'Aura Compact Crossbody Bag by Aura. Explore our curated accessories collection. Discover crossbody fashion bag.',
    'accessories',
    1299,
    1699,
    'INR',
    4.8,
    319,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'compact', 'crossbody', 'bag', 'explore', 'our', 'curated', 'collection', 'discover', 'fashion', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0187"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-188',
    'AH-0188',
    'aura-signature-handbag',
    'Aura Signature Handbag',
    'Aura',
    'Aura Signature Handbag by Aura. Explore our curated accessories collection. Discover premium fashion handbag.',
    'Aura Signature Handbag by Aura. Explore our curated accessories collection. Discover premium fashion handbag.',
    'accessories',
    3999,
    5399,
    'INR',
    4.9,
    336,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'signature', 'handbag', 'explore', 'our', 'curated', 'collection', 'discover', 'premium', 'fashion', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0188"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-189',
    'AH-0189',
    'sol-aviator-sunglasses',
    'Sol Aviator Sunglasses',
    'Sol',
    'Sol Aviator Sunglasses by Sol. Explore our curated accessories collection. Discover aviator eyewear sunglasses.',
    'Sol Aviator Sunglasses by Sol. Explore our curated accessories collection. Discover aviator eyewear sunglasses.',
    'accessories',
    1299,
    1899,
    'INR',
    4.1,
    353,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['accessories', 'sol', 'aviator', 'sunglasses', 'explore', 'our', 'curated', 'collection', 'discover', 'eyewear', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0189"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-190',
    'AH-0190',
    'sol-retro-sunglasses',
    'Sol Retro Sunglasses',
    'Sol',
    'Sol Retro Sunglasses by Sol. Explore our curated accessories collection. Discover retro fashion eyewear.',
    'Sol Retro Sunglasses by Sol. Explore our curated accessories collection. Discover retro fashion eyewear.',
    'accessories',
    899,
    1399,
    'INR',
    4.2,
    370,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'sol', 'retro', 'sunglasses', 'explore', 'our', 'curated', 'collection', 'discover', 'fashion', 'eyewear', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0190"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-191',
    'AH-0191',
    'sol-premium-polarized-eyewear',
    'Sol Premium Polarized Eyewear',
    'Sol',
    'Sol Premium Polarized Eyewear by Sol. Explore our curated accessories collection. Discover polarized sunglasses.',
    'Sol Premium Polarized Eyewear by Sol. Explore our curated accessories collection. Discover polarized sunglasses.',
    'accessories',
    1999,
    3399,
    'INR',
    4.3,
    387,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'sol', 'premium', 'polarized', 'eyewear', 'explore', 'our', 'curated', 'collection', 'discover', 'sunglasses', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0191"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-192',
    'AH-0192',
    'sol-urban-sunglasses',
    'Sol Urban Sunglasses',
    'Sol',
    'Sol Urban Sunglasses by Sol. Explore our curated accessories collection. Discover casual eyewear fashion.',
    'Sol Urban Sunglasses by Sol. Explore our curated accessories collection. Discover casual eyewear fashion.',
    'accessories',
    799,
    999,
    'INR',
    4.4,
    404,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'sol', 'urban', 'sunglasses', 'explore', 'our', 'curated', 'collection', 'discover', 'casual', 'eyewear', 'fashion', 'in-stock']::text[],
    '[{"label":"Brand","value":"Sol"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0192"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-193',
    'AH-0193',
    'carry-classic-wallet',
    'Carry Classic Wallet',
    'Carry',
    'Carry Classic Wallet by Carry. Explore our curated accessories collection. Discover wallet card holder.',
    'Carry Classic Wallet by Carry. Explore our curated accessories collection. Discover wallet card holder.',
    'accessories',
    699,
    899,
    'INR',
    4.5,
    421,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'classic', 'wallet', 'explore', 'our', 'curated', 'collection', 'discover', 'card', 'holder', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0193"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-194',
    'AH-0194',
    'carry-premium-slim-wallet',
    'Carry Premium Slim Wallet',
    'Carry',
    'Carry Premium Slim Wallet by Carry. Explore our curated accessories collection. Discover slim wallet accessory.',
    'Carry Premium Slim Wallet by Carry. Explore our curated accessories collection. Discover slim wallet accessory.',
    'accessories',
    1199,
    1599,
    'INR',
    4.6,
    438,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'carry', 'premium', 'slim', 'wallet', 'explore', 'our', 'curated', 'collection', 'discover', 'accessory', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0194"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-195',
    'AH-0195',
    'carry-everyday-card-holder',
    'Carry Everyday Card Holder',
    'Carry',
    'Carry Everyday Card Holder by Carry. Explore our curated accessories collection. Discover compact card holder wallet.',
    'Carry Everyday Card Holder by Carry. Explore our curated accessories collection. Discover compact card holder wallet.',
    'accessories',
    499,
    799,
    'INR',
    4.7,
    455,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'carry', 'everyday', 'card', 'holder', 'explore', 'our', 'curated', 'collection', 'discover', 'compact', 'wallet', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Carry"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0195"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-196',
    'AH-0196',
    'aura-minimal-necklace',
    'Aura Minimal Necklace',
    'Aura',
    'Aura Minimal Necklace by Aura. Explore our curated accessories collection. Discover necklace jewellery fashion.',
    'Aura Minimal Necklace by Aura. Explore our curated accessories collection. Discover necklace jewellery fashion.',
    'accessories',
    999,
    1599,
    'INR',
    4.8,
    472,
    'active',
    FALSE,
    FALSE,
    TRUE,
    ARRAY['accessories', 'aura', 'minimal', 'necklace', 'explore', 'our', 'curated', 'collection', 'discover', 'jewellery', 'fashion', 'new-arrival', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0196"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-197',
    'AH-0197',
    'aura-classic-bracelet',
    'Aura Classic Bracelet',
    'Aura',
    'Aura Classic Bracelet by Aura. Explore our curated accessories collection. Discover bracelet jewellery accessory.',
    'Aura Classic Bracelet by Aura. Explore our curated accessories collection. Discover bracelet jewellery accessory.',
    'accessories',
    799,
    1399,
    'INR',
    4.9,
    489,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'classic', 'bracelet', 'explore', 'our', 'curated', 'collection', 'discover', 'jewellery', 'accessory', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0197"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-198',
    'AH-0198',
    'aura-premium-jewellery-set',
    'Aura Premium Jewellery Set',
    'Aura',
    'Aura Premium Jewellery Set by Aura. Explore our curated accessories collection. Discover fashion jewellery gift set.',
    'Aura Premium Jewellery Set by Aura. Explore our curated accessories collection. Discover fashion jewellery gift set.',
    'accessories',
    2499,
    2999,
    'INR',
    4.1,
    26,
    'active',
    TRUE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'aura', 'premium', 'jewellery', 'set', 'explore', 'our', 'curated', 'collection', 'discover', 'fashion', 'gift', 'featured', 'in-stock']::text[],
    '[{"label":"Brand","value":"Aura"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0198"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-199',
    'AH-0199',
    'urban-classic-baseball-cap',
    'Urban Classic Baseball Cap',
    'Urban',
    'Urban Classic Baseball Cap by Urban. Explore our curated accessories collection. Discover cap hat streetwear.',
    'Urban Classic Baseball Cap by Urban. Explore our curated accessories collection. Discover cap hat streetwear.',
    'accessories',
    499,
    699,
    'INR',
    4.2,
    43,
    'active',
    FALSE,
    FALSE,
    FALSE,
    ARRAY['accessories', 'urban', 'classic', 'baseball', 'cap', 'explore', 'our', 'curated', 'collection', 'discover', 'hat', 'streetwear', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0199"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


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
    'prod-200',
    'AH-0200',
    'urban-premium-casual-cap',
    'Urban Premium Casual Cap',
    'Urban',
    'Urban Premium Casual Cap by Urban. Explore our curated accessories collection. Discover casual hat accessory.',
    'Urban Premium Casual Cap by Urban. Explore our curated accessories collection. Discover casual hat accessory.',
    'accessories',
    699,
    999,
    'INR',
    4.3,
    60,
    'active',
    FALSE,
    TRUE,
    FALSE,
    ARRAY['accessories', 'urban', 'premium', 'casual', 'cap', 'explore', 'our', 'curated', 'collection', 'discover', 'hat', 'accessory', 'bestseller', 'in-stock']::text[],
    '[{"label":"Brand","value":"Urban"},{"label":"Category","value":"accessories"},{"label":"Product code","value":"AH-0200"},{"label":"Availability","value":"In stock"},{"label":"Catalog","value":"AutoHeal Demo Collection"}]'::jsonb
);


-- ============================================
-- PRODUCT IMAGE RECORDS
-- ============================================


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
    'prod-001-image-001',
    'prod-001',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-001.jpg',
    'prod-001.jpg',
    'Studio Wireless Headphones',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Sony S Wireless Headphones (47103208).jpeg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Sony_S_Wireless_Headphones_(47103208).jpeg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a2/Sony_S_Wireless_Headphones_%2847103208%29.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Allan Barger","credit":"Imported from 500px (archived version) by the Archive Team. (detail page)","sha256":"6589b7aec4ef361faada963b1df6d41f0d8e0ce418acc43a8093a63786acddad","reviewRequired":true}'::jsonb
);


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
    'prod-002-image-001',
    'prod-002',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-002.jpg',
    'prod-002.jpg',
    'Everyday Smartwatch',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Huawei Smartwatch (Band 4).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Huawei_Smartwatch_(Band_4).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4e/Huawei_Smartwatch_%28Band_4%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"TheArchivistMan","credit":"Own work","sha256":"fc42b1b5ba8ec8894bc172ba610f0f2153608540a6f32927661aa4ea58c66635","reviewRequired":true}'::jsonb
);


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
    'prod-003-image-001',
    'prod-003',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-003.jpg',
    'prod-003.jpg',
    'Essential Urban Sneakers',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Sneakers Fortepan 88640.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Sneakers_Fortepan_88640.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/08/Sneakers_Fortepan_88640.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"FOTO:Fortepan — ID 88640: Adományozó/Donor: Urbán Tamás.","credit":"http://www.fortepan.hu/_photo/download/fortepan_88640.jpg","sha256":"6e53fd0f612c5743066be29e46f427b88fc0018c354cb4ebda618ec2b0c5ef74","reviewRequired":true}'::jsonb
);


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
    'prod-004-image-001',
    'prod-004',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-004.jpg',
    'prod-004.jpg',
    'Minimal Everyday Backpack',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:A backpack with trekking poles and shoes.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_backpack_with_trekking_poles_and_shoes.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a3/A_backpack_with_trekking_poles_and_shoes.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"SGrabarczuk (WMF)","credit":"Own work","sha256":"b62b9be8b5c0f3c1a243c6516d66c74f790a464e9225e32a3b6672e245db6063","reviewRequired":true}'::jsonb
);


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
    'prod-005-image-001',
    'prod-005',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-005.jpg',
    'prod-005.jpg',
    'Nordic Lounge Chair',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Exploded Eames Lounge Chair and Ottoman (2006) Sculpture designed by Vincent Faust. Components made by Herman Miller. Chair designed by Ray & Charles Eames (ID2008.7.1) - Fully Furnished - Historic Furniture Exhibit - Henry Ford Museum.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Exploded_Eames_Lounge_Chair_and_Ottoman_(2006)_Sculpture_designed_by_Vincent_Faust._Components_made_by_Herman_Miller._Chair_designed_by_Ray_%26_Charles_Eames_(ID2008.7.1)_-_Fully_Furnished_-_Historic_Furniture_Exhibit_-_Henry_Ford_Museum.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/9e/Exploded_Eames_Lounge_Chair_and_Ottoman_%282006%29_Sculpture_designed_by_Vincent_Faust._Components_made_by_Herman_Miller._Chair_designed_by_Ray_%26_Charles_Eames_%28ID2008.7.1%29_-_Fully_Furnished_-_Historic_Furniture_Exhibit_-_Henry_Ford_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Michael Steeber from USA","credit":"Eames Lounge Chair At The Henry Ford- Dearborn, MI","sha256":"ac6ea30ffc69f14fbe4f3e53e12959ada2ffa5c063371f7a065b73fa874f7eda","reviewRequired":true}'::jsonb
);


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
    'prod-006-image-001',
    'prod-006',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-006.jpg',
    'prod-006.jpg',
    'Daily Skincare Essentials',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Young woman applying skincare products in a bathroom.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Young_woman_applying_skincare_products_in_a_bathroom.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f4/Young_woman_applying_skincare_products_in_a_bathroom.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Shixart1985","credit":"Own work","sha256":"58cc2890f669cde804247333be896af7db03cc0193ce9d44c40e3064f0ab63a6","reviewRequired":true}'::jsonb
);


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
    'prod-007-image-001',
    'prod-007',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-007.jpg',
    'prod-007.jpg',
    'Compact Digital Camera',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:A teacher of Baozhong Junior High School photographing with a compact digital camera 20120330.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_teacher_of_Baozhong_Junior_High_School_photographing_with_a_compact_digital_camera_20120330.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/3c/A_teacher_of_Baozhong_Junior_High_School_photographing_with_a_compact_digital_camera_20120330.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"褒忠國中 雲端網","credit":"https://www.flickr.com/photos/pcjh/6891900104/","sha256":"b19152e71a168f472daf6c43657ce4a24f7bb0056c157e9ee4d9170abcacf27d","reviewRequired":true}'::jsonb
);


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
    'prod-008-image-001',
    'prod-008',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-008.jpg',
    'prod-008.jpg',
    'Classic Polarized Sunglasses',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Polarized sunglasses (2026).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Polarized_sunglasses_(2026).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/cc/Polarized_sunglasses_%282026%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Gpkp","credit":"Own work","sha256":"951db0cfad175e116c678a46a1f18018f812ca38661629df2bd0f5c52e1ac568","reviewRequired":true}'::jsonb
);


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
    'prod-009-image-001',
    'prod-009',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-009.jpg',
    'prod-009.jpg',
    'Performance Training Shoes',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Improving product performance through new equipment training (NET) techniques (IA improvingproduct1094510314).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Improving_product_performance_through_new_equipment_training_(NET)_techniques_(IA_improvingproduct1094510314).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/ad/Improving_product_performance_through_new_equipment_training_%28NET%29_techniques_%28IA_improvingproduct1094510314%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Miles, Connie E. Townes, Deirdre","credit":"Internet Archive identifier: improvingproduct1094510314 https://archive.org/download/improvingproduct1094510314/improvingproduct1094510314.pdf","sha256":"4a984d6e71c31df1226b317fe43dc8286acf53ecdbcb845dd17e342434ff188b","reviewRequired":true}'::jsonb
);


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
    'prod-010-image-001',
    'prod-010',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-010.jpg',
    'prod-010.jpg',
    'Modern Table Lamp',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Heart-shaped table lamp.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Heart-shaped_table_lamp.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0e/Heart-shaped_table_lamp.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"EconAmbiente","credit":"Own work","sha256":"9f42c353274ba142636602716b895978cc29d4034eca7480ba870a4d07b9be4a","reviewRequired":true}'::jsonb
);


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
    'prod-011-image-001',
    'prod-011',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-011.jpg',
    'prod-011.jpg',
    'Portable Wireless Speaker',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:SpeakerWirelessMic.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:SpeakerWirelessMic.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/90/SpeakerWirelessMic.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Thelmadatter","credit":"Own work","sha256":"4ca3cf57a1e8880c5cd731d7330b20125fb194d594f4618e5e014cf0ad5855a2","reviewRequired":true}'::jsonb
);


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
    'prod-012-image-001',
    'prod-012',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-012.jpg',
    'prod-012.jpg',
    'Premium Cotton T-Shirt',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Perspiration stain on white cotton T-shirt.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Perspiration_stain_on_white_cotton_T-shirt.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e2/Perspiration_stain_on_white_cotton_T-shirt.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Daniel Case","credit":"Own work","sha256":"7e083fbf7e2a165ce46844670d27794567942e6b66d9b9a9ca71ebb9c3236d3e","reviewRequired":true}'::jsonb
);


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
    'prod-013-image-001',
    'prod-013',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-013.jpg',
    'prod-013.jpg',
    'Nova 5G Smartphone',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Motorola Moto g84 5g and Motorola Moto g54 Power Edition smartphones in Gliwice, Silesian Voivodeship, Poland, May 2024.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Motorola_Moto_g84_5g_and_Motorola_Moto_g54_Power_Edition_smartphones_in_Gliwice,_Silesian_Voivodeship,_Poland,_May_2024.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c7/Motorola_Moto_g84_5g_and_Motorola_Moto_g54_Power_Edition_smartphones_in_Gliwice%2C_Silesian_Voivodeship%2C_Poland%2C_May_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"MichalPL","credit":"Own work","sha256":"047cc13bb085636e6f926c13b697f96f66c6bd2eff001813e4beed0fa5859fc6","reviewRequired":true}'::jsonb
);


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
    'prod-014-image-001',
    'prod-014',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-014.jpg',
    'prod-014.jpg',
    'Nova Pro Smartphone',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Back Smartphone The realme 16 Pro 2026-08-11 Titan battery 03.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Back_Smartphone_The_realme_16_Pro_2026-08-11_Titan_battery_03.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c9/Back_Smartphone_The_realme_16_Pro_2026-08-11_Titan_battery_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"P1898","credit":"Own work","sha256":"25944cf5e42ec7e407d4bd9f51a474135813a90a93a6f36e57cebfb95ab2badc","reviewRequired":true}'::jsonb
);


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
    'prod-015-image-001',
    'prod-015',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-015.jpg',
    'prod-015.jpg',
    'PixelWave Smartphone',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:5 different Smartphones.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:5_different_Smartphones.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c6/5_different_Smartphones.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Kskhh","credit":"Own work","sha256":"d04d438ef4da21a2dbb7f5ea2ebba8f912c5c84d432ff1cdfe5a9d246cb73944","reviewRequired":true}'::jsonb
);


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
    'prod-016-image-001',
    'prod-016',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-016.jpg',
    'prod-016.jpg',
    'Orbit Ultra Smartphone',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Smartphone use at railway station.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Smartphone_use_at_railway_station.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/55/Smartphone_use_at_railway_station.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Rawpixel.com","credit":"https://pxhere.com/en/photo/1559045","sha256":"4fa749ebb06bc7d48f9e8af3a43fd0a46fb469e16b330f404d805b9380fe4238","reviewRequired":true}'::jsonb
);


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
    'prod-017-image-001',
    'prod-017',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-017.png',
    'prod-017.png',
    'Vertex Slim Laptop',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:High-Performance-Desktop-Replacement-Slim-Laptop.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:High-Performance-Desktop-Replacement-Slim-Laptop.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/22/High-Performance-Desktop-Replacement-Slim-Laptop.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Cmccarthy8","credit":"Own work","sha256":"1a60b92ca669eca9b845876672fe0338fb54c122593ac9d900d2fc6aa8c36424","reviewRequired":true}'::jsonb
);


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
    'prod-018-image-001',
    'prod-018',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-018.jpg',
    'prod-018.jpg',
    'Vertex Pro Laptop',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Logic Board of MacBook Pro Laptop (Motherboard) (17304506139).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Logic_Board_of_MacBook_Pro_Laptop_(Motherboard)_(17304506139).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c5/Logic_Board_of_MacBook_Pro_Laptop_%28Motherboard%29_%2817304506139%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Tony Webster from Minneapolis, Minnesota, United States","credit":"Logic Board","sha256":"bc07f8d0cb627f60390d9f18c5dadb4457045459a56f482b719b64cf090607d4","reviewRequired":true}'::jsonb
);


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
    'prod-019-image-001',
    'prod-019',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-019.jpg',
    'prod-019.jpg',
    'NovaBook Air Laptop',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Macbook Air laptop.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Macbook_Air_laptop.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f4/Macbook_Air_laptop.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Kai Hendry","credit":"https://www.flickr.com/photos/hendry/2264760513/","sha256":"042878e0ce5b8f99e7a35648cbcb37c219aafb0b5abc02fdf6cde373277b8386","reviewRequired":true}'::jsonb
);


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
    'prod-020-image-001',
    'prod-020',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-020.jpg',
    'prod-020.jpg',
    'Orbit Gaming Laptop',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:MSI Gaming Laptop on wood floor.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:MSI_Gaming_Laptop_on_wood_floor.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c9/MSI_Gaming_Laptop_on_wood_floor.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Kurt Kaiser","credit":"Own work","sha256":"3806530a3cb6dc2d9591494d1eb29e272be974730c854951b9166626146b5114","reviewRequired":true}'::jsonb
);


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
    'prod-021-image-001',
    'prod-021',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-021.jpg',
    'prod-021.jpg',
    'Studio Noise Cancelling Headphones',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Bose QuietComfort 25 Acoustic Noise Cancelling Headphones with Carry Case.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bose_QuietComfort_25_Acoustic_Noise_Cancelling_Headphones_with_Carry_Case.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0a/Bose_QuietComfort_25_Acoustic_Noise_Cancelling_Headphones_with_Carry_Case.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Florian Fuchs","credit":"Own work","sha256":"f95f5b31831196daf8f2c74ce4ba98a2f3a2d8ac117fc473537cb05002aea8db","reviewRequired":true}'::jsonb
);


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
    'prod-022-image-001',
    'prod-022',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-022.jpg',
    'prod-022.jpg',
    'Studio Bass Headphones',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Live Music on Frenchman Street April 2022 - Headphones and Bass.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Live_Music_on_Frenchman_Street_April_2022_-_Headphones_and_Bass.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/77/Live_Music_on_Frenchman_Street_April_2022_-_Headphones_and_Bass.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Carnaval.com Studios","credit":"https://www.flickr.com/photos/aforum/52028229814/","sha256":"0401e0c2eb1be569bcc0cfae5f22abed2a39eda18e9679f0344d8442794c49ba","reviewRequired":true}'::jsonb
);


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
    'prod-023-image-001',
    'prod-023',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-023.jpg',
    'prod-023.jpg',
    'Orbit Gaming Headset',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:RGB gaming headset on desk with ambient lighting.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:RGB_gaming_headset_on_desk_with_ambient_lighting.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/7a/RGB_gaming_headset_on_desk_with_ambient_lighting.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"SankalpSasnur","credit":"Own work","sha256":"aa363b793e1852114cd619c1ca8f53b0f844d6deb67452a929af3ba76fbf3d9d","reviewRequired":true}'::jsonb
);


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
    'prod-024-image-001',
    'prod-024',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-024.jpg',
    'prod-024.jpg',
    'Pulse True Wireless Earbuds',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Jabra True Wireless Earbuds Lineup (Sep 2023).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Jabra_True_Wireless_Earbuds_Lineup_(Sep_2023).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4c/Jabra_True_Wireless_Earbuds_Lineup_%28Sep_2023%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"ScribblingGeek","credit":"Own work","sha256":"dd5c8f36e2d07a8285f793a740daa3175c0f7ed3f0772fa7f12156d677f668ad","reviewRequired":true}'::jsonb
);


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
    'prod-025-image-001',
    'prod-025',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-025.jpg',
    'prod-025.jpg',
    'Studio Pro Earbuds',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Airpods and Airpods Pro being displayed in electronics retail store.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Airpods_and_Airpods_Pro_being_displayed_in_electronics_retail_store.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a0/Airpods_and_Airpods_Pro_being_displayed_in_electronics_retail_store.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"KKPCW","credit":"Own work","sha256":"5e1f8cf62cc74041d87211214cf0a7a7412ea769bb520ffb520d6f6807ca80f6","reviewRequired":true}'::jsonb
);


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
    'prod-026-image-001',
    'prod-026',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-026.jpg',
    'prod-026.jpg',
    'Nova Mini Earbuds',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Wikimedia Morocco Mini-Hackathon 2026 day 2 - Person using laptop with earbuds in conference room - 0173.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wikimedia_Morocco_Mini-Hackathon_2026_day_2_-_Person_using_laptop_with_earbuds_in_conference_room_-_0173.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e8/Wikimedia_Morocco_Mini-Hackathon_2026_day_2_-_Person_using_laptop_with_earbuds_in_conference_room_-_0173.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"DERDAKI ILIAS","credit":"Own work","sha256":"0d9950f62dca3f881f24dcedfe1323f1cc52b0d2997f15e2650e19c5b6d00a5c","reviewRequired":true}'::jsonb
);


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
    'prod-027-image-001',
    'prod-027',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-027.jpg',
    'prod-027.jpg',
    'Pulse Active Smartwatch',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Samsung Galaxy Watch Active.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Samsung_Galaxy_Watch_Active.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4b/Samsung_Galaxy_Watch_Active.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"嘉傑","credit":"Own work","sha256":"8ff4a7fbb2cd4568b64e8575bb88e90519d8f767ab9df1d7884a7318d3e16956","reviewRequired":true}'::jsonb
);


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
    'prod-028-image-001',
    'prod-028',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-028.jpg',
    'prod-028.jpg',
    'Pulse Elite Smartwatch',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Huawei Smartwatch Fit 2.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Huawei_Smartwatch_Fit_2.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f4/Huawei_Smartwatch_Fit_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"D Eaketts","credit":"Own work","sha256":"1fce62869592338070dfbbb93dccf6f36f6a5ec457a12a999780f765d77c7b18","reviewRequired":true}'::jsonb
);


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
    'prod-029-image-001',
    'prod-029',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-029.jpg',
    'prod-029.jpg',
    'Orbit Fitness Band',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Fitness band fitbit (43834121992).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Fitness_band_fitbit_(43834121992).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c8/Fitness_band_fitbit_%2843834121992%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Iyan Adeendren Ayyan","credit":"fitness band fitbit","sha256":"6115d16d6a4ba574107c11afcf90e616ec668837cb050322fdfd7fab8b6270f9","reviewRequired":true}'::jsonb
);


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
    'prod-030-image-001',
    'prod-030',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-030.jpg',
    'prod-030.jpg',
    'Studio Party Speaker',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Bicycle with party speaker - geograph.org.uk - 6871700.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bicycle_with_party_speaker_-_geograph.org.uk_-_6871700.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/66/Bicycle_with_party_speaker_-_geograph.org.uk_-_6871700.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"David Lally","credit":"Geograph Britain and Ireland","sha256":"1fc625e2c2648839bba5f5f2c6eb94513106b41f4c93d6bceca5eeb56db25fd1","reviewRequired":true}'::jsonb
);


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
    'prod-031-image-001',
    'prod-031',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-031.jpg',
    'prod-031.jpg',
    'Studio Mini Bluetooth Speaker',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Bose SoundLink Mini Bluetooth speaker II 12 (20536923211).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bose_SoundLink_Mini_Bluetooth_speaker_II_12_(20536923211).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/04/Bose_SoundLink_Mini_Bluetooth_speaker_II_12_%2820536923211%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"TAKA@P.P.R.S","credit":"Bose SoundLink Mini Bluetooth speaker II_12","sha256":"90244c7dab39763c161d68dcdcd9236313451ed3ac2b2d57e073e8bb0be69c17","reviewRequired":true}'::jsonb
);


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
    'prod-032-image-001',
    'prod-032',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-032.jpg',
    'prod-032.jpg',
    'Studio Outdoor Speaker',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Municipalities Disaster administration wireless Outdoor Speaker.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Municipalities_Disaster_administration_wireless_Outdoor_Speaker.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0d/Municipalities_Disaster_administration_wireless_Outdoor_Speaker.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Ebiebi2","credit":"Own work","sha256":"6761b445b007fc0cd136655af74a73014c66d4bbb09f360086ee26238f0794c9","reviewRequired":true}'::jsonb
);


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
    'prod-033-image-001',
    'prod-033',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-033.jpg',
    'prod-033.jpg',
    'Vertex Mechanical Keyboard',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"2018 Bay Area Mechanical Keyboard Meetup","sourceUrl":"https://www.flickr.com/photos/47581723@N00/32074239348","originalImageUrl":"https://live.staticflickr.com/4846/32074239348_4851038033_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"Nebulant","credit":"\"2018 Bay Area Mechanical Keyboard Meetup\" by Nebulant is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"4d303c996b861e5c299c2b7ae316d88d41373b07bca88b9b3b6e5b1d8d30ecb4","reviewRequired":true}'::jsonb
);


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
    'prod-034-image-001',
    'prod-034',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-034.png',
    'prod-034.png',
    'Vertex Wireless Keyboard',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:2010 Apple Wireless Keyboard arranged in Dvorak Layout.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:2010_Apple_Wireless_Keyboard_arranged_in_Dvorak_Layout.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/54/2010_Apple_Wireless_Keyboard_arranged_in_Dvorak_Layout.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0","artist":"mwillits","credit":"Own work","sha256":"12e3ccc46fb3c9b1bc448624dc7b770325830304dff1035559a93e99e3b40a64","reviewRequired":true}'::jsonb
);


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
    'prod-035-image-001',
    'prod-035',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-035.jpg',
    'prod-035.jpg',
    'Orbit RGB Gaming Keyboard',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Mars Gaming- MK6 gaming keyboard.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Mars_Gaming-_MK6_gaming_keyboard.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/31/Mars_Gaming-_MK6_gaming_keyboard.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Jorge Franganillo","credit":"https://www.flickr.com/photos/franganillo/49426226306/","sha256":"e8d2a4f33d8ff5ad64870ed7de8f50d76b32abe79c6599857b68a5c45ecb7197","reviewRequired":true}'::jsonb
);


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
    'prod-036-image-001',
    'prod-036',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-036.jpg',
    'prod-036.jpg',
    'Vertex Compact Keyboard',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:QWERTY keyboard.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:QWERTY_keyboard.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0a/QWERTY_keyboard.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"MichaelMaggs","credit":"Own work","sha256":"4419147145d8304cb08caa0aa377065797a0c7eba8190d6008389a77a1be5b8b","reviewRequired":true}'::jsonb
);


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
    'prod-037-image-001',
    'prod-037',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-037.png',
    'prod-037.png',
    'Vertex Wireless Mouse',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Wireless mouse with dock.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wireless_mouse_with_dock.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e9/Wireless_mouse_with_dock.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Giacomo Ritucci","credit":"Own work","sha256":"0605e412cef6c34abcad7e9b47273d1ff01ce28fd70e773787c3239cfe21b2b8","reviewRequired":true}'::jsonb
);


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
    'prod-038-image-001',
    'prod-038',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-038.jpg',
    'prod-038.jpg',
    'Orbit Precision Gaming Mouse',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Razer DeathAdder V2 Pro Wireless on a mousepad.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Razer_DeathAdder_V2_Pro_Wireless_on_a_mousepad.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/69/Razer_DeathAdder_V2_Pro_Wireless_on_a_mousepad.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"FingerWiki","credit":"Own work","sha256":"f9351684c72604a2e958dedc7377344ecebced898b63178e4c899d9c9301e57e","reviewRequired":true}'::jsonb
);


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
    'prod-039-image-001',
    'prod-039',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-039.jpg',
    'prod-039.jpg',
    'Nova Silent Mouse',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Logitech M331 Silent Mouse.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Logitech_M331_Silent_Mouse.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/39/Logitech_M331_Silent_Mouse.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Basana Saha","credit":"https://techbullish.com","sha256":"05c3841e96e3c0818826ee9dceb9e04fcfcc0ccc5bb09a06f1456fd674062aa6","reviewRequired":true}'::jsonb
);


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
    'prod-040-image-001',
    'prod-040',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-040.jpg',
    'prod-040.jpg',
    'Vertex 24 Inch Monitor',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Apple LED Cinema Display 24 inch monitor rear.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Apple_LED_Cinema_Display_24_inch_monitor_rear.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/eb/Apple_LED_Cinema_Display_24_inch_monitor_rear.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Sgroey","credit":"Own work","sha256":"755f620b126239edf07843084028548a011953d55930bf41a0c7eacb4aa9a515","reviewRequired":true}'::jsonb
);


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
    'prod-041-image-001',
    'prod-041',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-041.jpg',
    'prod-041.jpg',
    'Orbit Gaming Monitor',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:TUF Gaming monitors, ROG computer cases, DaDa Wong standing on the main stage 20241222.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:TUF_Gaming_monitors,_ROG_computer_cases,_DaDa_Wong_standing_on_the_main_stage_20241222.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a7/TUF_Gaming_monitors%2C_ROG_computer_cases%2C_DaDa_Wong_standing_on_the_main_stage_20241222.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Solomon203","credit":"Own work","sha256":"f54f5e36a485533f1b9719fe6c499402411b7901e4f258daa0294a028ca09ca7","reviewRequired":true}'::jsonb
);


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
    'prod-042-image-001',
    'prod-042',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-042.jpg',
    'prod-042.jpg',
    'Vertex UltraWide Monitor',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:LG UltraWide monitors.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:LG_UltraWide_monitors.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/66/LG_UltraWide_monitors.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"LG전자","credit":"Flickr: LG전자, CES 2013 사진 모음 This file comes from LG Electronics''s official Flickr. This tag does not indicate the copyright status of the attached work. A normal copyright tag is still required. See Commons:Licensing.","sha256":"3e72b36be98fc15123b17908c08bb98ac25ce8383135a901ddedeebe77291f79","reviewRequired":true}'::jsonb
);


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
    'prod-043-image-001',
    'prod-043',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-043.jpg',
    'prod-043.jpg',
    'Focus Travel Camera',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Bakersfield, (CA) Truck Kenworth at Flying J Travel Plaza (2012).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bakersfield,_(CA)_Truck_Kenworth_at_Flying_J_Travel_Plaza_(2012).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/71/Bakersfield%2C_%28CA%29_Truck_Kenworth_at_Flying_J_Travel_Plaza_%282012%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Pierre André Leclercq","credit":"Own work","sha256":"4f02e6bcc3d487d5d02da7ed274033840f396fabb1c90fdeea723abb94579323","reviewRequired":true}'::jsonb
);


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
    'prod-044-image-001',
    'prod-044',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-044.jpg',
    'prod-044.jpg',
    'Focus Pro Mirrorless Camera',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Mirrorless Camera Sensor.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Mirrorless_Camera_Sensor.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e4/Mirrorless_Camera_Sensor.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Nulcheck","credit":"Own work","sha256":"75638ad6361c1502bf6b5c2422be1ebf9c7df72907d33ef04b823e19c6180f34","reviewRequired":true}'::jsonb
);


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
    'prod-045-image-001',
    'prod-045',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-045.jpg',
    'prod-045.jpg',
    'Focus Vintage Camera',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Facade of the Vintage Camera Museum 20170820.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Facade_of_the_Vintage_Camera_Museum_20170820.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/ff/Facade_of_the_Vintage_Camera_Museum_20170820.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"RAMANATHANSOLAI","credit":"Own work","sha256":"be7e8376f2e37368e2ed6e79b7d4b2749dd14cf4cc55c131cc54d10f41da01ca","reviewRequired":true}'::jsonb
);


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
    'prod-046-image-001',
    'prod-046',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-046.jpg',
    'prod-046.jpg',
    'Nova Student Notebook',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:NSQF. LEVEL 3 Student notebook index page . NCRT book.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:NSQF._LEVEL_3_Student_notebook_index_page_._NCRT_book.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/3b/NSQF._LEVEL_3_Student_notebook_index_page_._NCRT_book.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Antar9812","credit":"Own work","sha256":"d11cb2ada2751cd569356455de07ac71e4208e59fa6f5489445e9d14e432e748","reviewRequired":true}'::jsonb
);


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
    'prod-047-image-001',
    'prod-047',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-047.webp',
    'prod-047.webp',
    'Studio Premium Audio Headset',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Headset computer.webp","sourceUrl":"https://commons.wikimedia.org/wiki/File:Headset_computer.webp","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/03/Headset_computer.webp?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Wikideas1","credit":"Own work designed with Sketchup and rendered with V-Ray and a model from Sketchfab https://sketchfab.com/3d-models/headphone-headset-19612447cf644f559e5bb2341ec86153","sha256":"9689e8e979b818902d0c0202a4fa60ffcea4ba18a32b4b322c4d6a5d78100fb7","reviewRequired":true}'::jsonb
);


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
    'prod-048-image-001',
    'prod-048',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-048.jpg',
    'prod-048.jpg',
    'Pulse Adventure Smartwatch',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Huawei Smartwatch Fit 2 (1).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Huawei_Smartwatch_Fit_2_(1).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/94/Huawei_Smartwatch_Fit_2_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"D Eaketts","credit":"Own work","sha256":"bf968312a24df5ce44aa4d2fdd6d03442f5e6504c200e6cde2a1944d57143dca","reviewRequired":true}'::jsonb
);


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
    'prod-049-image-001',
    'prod-049',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-049.jpg',
    'prod-049.jpg',
    'Essential Oversized T-Shirt',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Oversized t-shirt with slightly baggy pants.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Oversized_t-shirt_with_slightly_baggy_pants.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e8/Oversized_t-shirt_with_slightly_baggy_pants.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Kauey","credit":"Own work","sha256":"d8d46131e4ef7c941254a0c88de8446dfa59d1af5ded46c0fa89710ecb7248b6","reviewRequired":true}'::jsonb
);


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
    'prod-050-image-001',
    'prod-050',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-050.jpg',
    'prod-050.jpg',
    'Essential Classic Crew Neck',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Crew neck T-shirt.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Crew_neck_T-shirt.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0c/Crew_neck_T-shirt.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"GlennD09","credit":"https://www.flickr.com/photos/glenndavidsonscotland/4757584605/","sha256":"58d168c65b2e07d882932a0621f77677fdfb59b78f10687d260df149a0e30f91","reviewRequired":true}'::jsonb
);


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
    'prod-051-image-001',
    'prod-051',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-051.jpg',
    'prod-051.jpg',
    'Urban Graphic T-Shirt',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Men''s graphic T-shirts at Old Navy, Tanforan.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Men%27s_graphic_T-shirts_at_Old_Navy,_Tanforan.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/04/Men%27s_graphic_T-shirts_at_Old_Navy%2C_Tanforan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"BrokenSphere","credit":"Own work","sha256":"e9c204dbb998666dc45b2430255aad2314c667ca14a0f4f6856895e98d55b7ec","reviewRequired":true}'::jsonb
);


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
    'prod-052-image-001',
    'prod-052',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-052.jpg',
    'prod-052.jpg',
    'Urban Relaxed Fit T-Shirt',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Bazaar Bizarre SF - Binary Winter Press - Octo-Pi Scoop Neck T-Shirt","sourceUrl":"https://www.flickr.com/photos/37835825@N03/7980340849","originalImageUrl":"https://live.staticflickr.com/8444/7980340849_66411ebb27_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"BazaarBizarreSF","credit":"\"Bazaar Bizarre SF - Binary Winter Press - Octo-Pi Scoop Neck T-Shirt\" by BazaarBizarreSF is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"567a28575d19db676258b63b34db16a2be4cc139a6458d19436f33154e4da275","reviewRequired":true}'::jsonb
);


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
    'prod-053-image-001',
    'prod-053',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-053.jpg',
    'prod-053.jpg',
    'Essential Premium Polo',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Ogle County Downtown Polo IL2.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Ogle_County_Downtown_Polo_IL2.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/34/Ogle_County_Downtown_Polo_IL2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.5","licenseUrl":"https://creativecommons.org/licenses/by/2.5","artist":"Andy McMurray","credit":"Author 9me)","sha256":"e88b1b2f1498babefc31b43b5ec996337f12fc24d7ea0ecd2dd90fcbc70b3bba","reviewRequired":true}'::jsonb
);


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
    'prod-054-image-001',
    'prod-054',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-054.jpg',
    'prod-054.jpg',
    'Essential Everyday Black Tee',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Tori Black, Tee Reel, Tony Batman at Erotic Film Festival.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Tori_Black,_Tee_Reel,_Tony_Batman_at_Erotic_Film_Festival.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/39/Tori_Black%2C_Tee_Reel%2C_Tony_Batman_at_Erotic_Film_Festival.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.5","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.5","artist":"Photo from www.lukeisback.com","credit":"http://www.lukeisback.com/images/images/9-16-2007/DSC_0113.JPG via (http://www.lukeisback.com/images/photos/070916.htm)","sha256":"dec1d6f316c6d4d30f7295f97e6745636202031dafb2760e9e3880340087b6b4","reviewRequired":true}'::jsonb
);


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
    'prod-055-image-001',
    'prod-055',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-055.jpg',
    'prod-055.jpg',
    'Essential Everyday White Tee',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Golf ball with white tee in grass.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Golf_ball_with_white_tee_in_grass.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/bb/Golf_ball_with_white_tee_in_grass.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Santeri Viinamäki","credit":"Own work","sha256":"d15b019cf25a9a951bff291df1925941ff8d375d7d130b7c5521a40f3c054afe","reviewRequired":true}'::jsonb
);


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
    'prod-056-image-001',
    'prod-056',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-056.jpg',
    'prod-056.jpg',
    'Urban Slim Fit Jeans',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Skinny jeans 01.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Skinny_jeans_01.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/84/Skinny_jeans_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"https://www.flickr.com/people/zarajay/","credit":"https://www.flickr.com/photos/zarajay/2425657647/ (Cropped for better view)","sha256":"6f75e4bb13b172c77a969a9b435cd48bb66e3e0f0678e68c70109030aca50152","reviewRequired":true}'::jsonb
);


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
    'prod-057-image-001',
    'prod-057',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-057.jpg',
    'prod-057.jpg',
    'Urban Straight Fit Jeans',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Women''s Levi''s jeans inside out.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Women%27s_Levi%27s_jeans_inside_out.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d5/Women%27s_Levi%27s_jeans_inside_out.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"1Veertje","credit":"Own work","sha256":"d3411493ede489007f4f42eea917c9b733bd5064dde40fee1959bdde60b67e05","reviewRequired":true}'::jsonb
);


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
    'prod-058-image-001',
    'prod-058',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-058.jpg',
    'prod-058.jpg',
    'Urban Relaxed Denim Jeans',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"I *heart* my jeans","sourceUrl":"https://www.flickr.com/photos/39965592@N00/2850257762","originalImageUrl":"https://live.staticflickr.com/3003/2850257762_ffa0072d1e_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"Huey Yoong","credit":"\"I *heart* my jeans\" by Huey Yoong is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"7eb7a79cf8422b29e211e6fab27ddaf65c5df233aa7915a1ea974487ebded682","reviewRequired":true}'::jsonb
);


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
    'prod-059-image-001',
    'prod-059',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-059.jpg',
    'prod-059.jpg',
    'Urban Classic Blue Denim',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Iris ''Blue Denim''.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Iris_%27Blue_Denim%27.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/be/Iris_%27Blue_Denim%27.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"A. Barra","credit":"Own work","sha256":"3488a125e84291464bc53003927c6827649f1a8c8001af7ed059beb96f86184f","reviewRequired":true}'::jsonb
);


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
    'prod-060-image-001',
    'prod-060',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-060.jpg',
    'prod-060.jpg',
    'Urban Black Denim Jeans',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Black Denim rue21 Jeans Worn by John Chaney - DPLA - 1e4a02885c4bbd2d61be5f26850f683e (page 1).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Black_Denim_rue21_Jeans_Worn_by_John_Chaney_-_DPLA_-_1e4a02885c4bbd2d61be5f26850f683e_(page_1).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/48/Black_Denim_rue21_Jeans_Worn_by_John_Chaney_-_DPLA_-_1e4a02885c4bbd2d61be5f26850f683e_%28page_1%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"rue21","credit":"This file was contributed to Wikimedia Commons by Missouri Historical Society as part of a cooperation project. The donation was facilitated by the Digital Public Library of America, via its partner Heartland Hub. Record in source catalog DPLA identifier: 1e4a02885c4bbd2d61be5f26850f683e Missouri Historical Society identifier: 2023-008-0011","sha256":"c6d54997559b478fdbe339f26a09e21fd5b919ddce8c7c101dbcbc092d85bc52","reviewRequired":true}'::jsonb
);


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
    'prod-061-image-001',
    'prod-061',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-061.jpg',
    'prod-061.jpg',
    'Urban Vintage Wash Jeans',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Jeans, Ferguson, Smith, Veach, Ballou","sourceUrl":"https://www.rawpixel.com/image/6911989/jeans-ferguson-smith-veach-ballou-wash","originalImageUrl":"https://images.rawpixel.com/editor_1024/cHJpdmF0ZS9sci9pbWFnZXMvd2Vic2l0ZS8yMDIyLTA1L2xvYzIwMTY4NDA1MjItaW1hZ2UuanBn.jpg","license":"CC0","licenseUrl":"https://creativecommons.org/publicdomain/zero/1.0/","artist":"libraryofcongress","credit":"\"Jeans, Ferguson, Smith, Veach, Ballou\" by libraryofcongress is marked with CC0 1.0. To view the terms, visit https://creativecommons.org/publicdomain/zero/1.0/.","sha256":"2a2550f35f94534d7a8ea886659f311e440d40fe50f51f7e68d78dfecf467259","reviewRequired":true}'::jsonb
);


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
    'prod-062-image-001',
    'prod-062',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-062.jpg',
    'prod-062.jpg',
    'Essential Oxford Shirt',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Oxford Palestine shirts 6 June 2024 01.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Oxford_Palestine_shirts_6_June_2024_01.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/40/Oxford_Palestine_shirts_6_June_2024_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Kiri of Karitane","credit":"Own work","sha256":"9aef9f95fa74113c942c6d608d03086d8d0885a540b0c3149862e73670dcf208","reviewRequired":true}'::jsonb
);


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
    'prod-063-image-001',
    'prod-063',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-063.jpg',
    'prod-063.jpg',
    'Essential Linen Shirt',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Seto linen shirt (Saatse Museum).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Seto_linen_shirt_(Saatse_Museum).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/03/Seto_linen_shirt_%28Saatse_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Unknown authorUnknown author","credit":"https://www.muis.ee/en_GB/museaalview/2811990","sha256":"a4b02d13d15964994253f2739412aaceebbb8de55a25db58e57073666095a6fa","reviewRequired":true}'::jsonb
);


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
    'prod-064-image-001',
    'prod-064',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-064.jpg',
    'prod-064.jpg',
    'Essential Formal White Shirt',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:DZ6 3975 Four women in matching white shirts and black skirts dance onstage under colorful lights during a lively outdoor performance in Bangsaray Sattahip District Chon Buri Province Thailand.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:DZ6_3975_Four_women_in_matching_white_shirts_and_black_skirts_dance_onstage_under_colorful_lights_during_a_lively_outdoor_performance_in_Bangsaray_Sattahip_District_Chon_Buri_Province_Thailand.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6c/DZ6_3975_Four_women_in_matching_white_shirts_and_black_skirts_dance_onstage_under_colorful_lights_during_a_lively_outdoor_performance_in_Bangsaray_Sattahip_District_Chon_Buri_Province_Thailand.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"PattayaPatrol","credit":"Flickr","sha256":"fe947c00850b0135fa50d8ec453acbcb21714c5513de8b34e503be3f807c82d7","reviewRequired":true}'::jsonb
);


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
    'prod-065-image-001',
    'prod-065',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-065.jpg',
    'prod-065.jpg',
    'Urban Checked Casual Shirt',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Playboy Models Lucy Zara & Kandi Kay Model some of our T-Shirts!","sourceUrl":"https://www.flickr.com/photos/107391388@N08/10666936566","originalImageUrl":"https://live.staticflickr.com/3790/10666936566_e368661ffb_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"T Shirt Subway","credit":"\"Playboy Models Lucy Zara & Kandi Kay Model some of our T-Shirts!\" by T Shirt Subway is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"cb82782fd7e0f6853070712445840aff8fdffba7774e20f0825596e590809f02","reviewRequired":true}'::jsonb
);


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
    'prod-066-image-001',
    'prod-066',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-066.jpg',
    'prod-066.jpg',
    'Urban Denim Shirt',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Man wearing blue denim shirt with rolled sleeves, tan chinos 1.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Man_wearing_blue_denim_shirt_with_rolled_sleeves,_tan_chinos_1.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/ec/Man_wearing_blue_denim_shirt_with_rolled_sleeves%2C_tan_chinos_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"May Lee","credit":"Flickr: https://www.flickr.com/photos/maylee213/7266792026/","sha256":"bd318f1009bb72f5f97f65b6d7a400ff706a9f7c768f15001cb836ade9b265b6","reviewRequired":true}'::jsonb
);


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
    'prod-067-image-001',
    'prod-067',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-067.jpg',
    'prod-067.jpg',
    'Urban Classic Jacket',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Windbreaker Jacket, Hood Outside.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Windbreaker_Jacket,_Hood_Outside.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/46/Windbreaker_Jacket%2C_Hood_Outside.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Ingolfson","credit":"Self-photographed","sha256":"5c53c65e1e60630731439b53307519ec501c024b9b9d2a2e028edea80582e443","reviewRequired":true}'::jsonb
);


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
    'prod-068-image-001',
    'prod-068',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-068.jpg',
    'prod-068.jpg',
    'Urban Premium Biker Jacket',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Black leather biker jacket.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Black_leather_biker_jacket.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/3c/Black_leather_biker_jacket.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"The original uploader was Jtdirl at English Wikipedia.","credit":"Transferred from en.wikipedia to Commons by M0rphzone.","sha256":"adddf8db94b89c4e59d8ae92b0e043c0f2a4b78336e7d7a9f8fec07a5d130d8f","reviewRequired":true}'::jsonb
);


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
    'prod-069-image-001',
    'prod-069',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-069.jpg',
    'prod-069.jpg',
    'Urban Lightweight Jacket',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:MA-1 Jacket in petrol.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:MA-1_Jacket_in_petrol.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/df/MA-1_Jacket_in_petrol.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.5","licenseUrl":"https://creativecommons.org/licenses/by/2.5","artist":"The original uploader was Spuggie at English Wikipedia.","credit":"Transferred from en.wikipedia to Commons.","sha256":"0f65cd4bc59e3806ba908f81b3fb0d663dc92d41db73d72994126c2339a64fda","reviewRequired":true}'::jsonb
);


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
    'prod-070-image-001',
    'prod-070',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-070.jpg',
    'prod-070.jpg',
    'Urban Streetwear Jacket',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Hier sehen wir zwei in New York geborene Berliner auf einer Treppe am Berge von der Millionenstadt Chongqing in China kurz vor der Nahrungssuche. TAGS #fashionblogger #fashionshow #fashionista #fashionable #fashionweek #jacket #look #cool #streetwear #mod","sourceUrl":"https://www.flickr.com/photos/37803129@N00/25838719968","originalImageUrl":"https://live.staticflickr.com/4611/25838719968_56147d0d07.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"@yakobusan Jakob Montrasio","credit":"\"Hier sehen wir zwei in New York geborene Berliner auf einer Treppe am Berge von der Millionenstadt Chongqing in China kurz vor der Nahrungssuche. TAGS #fashionblogger #fashionshow #fashionista #fashionable #fashionweek #jacket #look #cool #streetwear #mod\" by @yakobusan Jakob Montrasio is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"7cdf50362c4a240edc642fbbcc683545c80cfb2055a023b78484b677a0dd3617","reviewRequired":true}'::jsonb
);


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
    'prod-071-image-001',
    'prod-071',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-071.jpg',
    'prod-071.jpg',
    'Essential Classic Hoodie',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Hoodie m7agar.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Hoodie_m7agar.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c2/Hoodie_m7agar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"YoussefTahoun","credit":"Own work","sha256":"ea6c5dd1f849b0e6438654c31a56b06ffd86394986bdb3a0c230e9cadb213160","reviewRequired":true}'::jsonb
);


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
    'prod-072-image-001',
    'prod-072',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-072.jpg',
    'prod-072.jpg',
    'Urban Oversized Hoodie',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Black Zipper Hoodie Graphic T Shirt.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Black_Zipper_Hoodie_Graphic_T_Shirt.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/1b/Black_Zipper_Hoodie_Graphic_T_Shirt.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Kauey","credit":"Own work","sha256":"04234de0c238ed77d6888ec3a01b204772f5814c7040d89ee124b6d444a4ec6f","reviewRequired":true}'::jsonb
);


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
    'prod-073-image-001',
    'prod-073',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-073.jpg',
    'prod-073.jpg',
    'Essential Everyday Hoodie',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:\"Vaccinated\" hoodie on sale, reference to COVID-19.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:%22Vaccinated%22_hoodie_on_sale,_reference_to_COVID-19.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/06/%22Vaccinated%22_hoodie_on_sale%2C_reference_to_COVID-19.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Syced","credit":"Own work","sha256":"3f0588bbea3d51769e492f97280e96bb8846a0d523c11ef90166cbb272beb87e","reviewRequired":true}'::jsonb
);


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
    'prod-074-image-001',
    'prod-074',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-074.jpg',
    'prod-074.jpg',
    'Urban Premium Hoodie',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Young man with hoodie.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Young_man_with_hoodie.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/16/Young_man_with_hoodie.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Rezasaad.art","credit":"Own work","sha256":"80c2056112d03c5402b48f96cad0e92ccf3ce7ebc1c5b0125a70fa0c21c169aa","reviewRequired":true}'::jsonb
);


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
    'prod-075-image-001',
    'prod-075',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-075.jpg',
    'prod-075.jpg',
    'Aura Summer Dress',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Summer dress (5634765615).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Summer_dress_(5634765615).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f1/Summer_dress_%285634765615%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"USAID Africa Bureau","credit":"Summer dress Uploaded by Elitre","sha256":"ab6d040a6af356964276c39f5bceedc45243a55e8418ac129b19cb7cbb6c544e","reviewRequired":true}'::jsonb
);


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
    'prod-076-image-001',
    'prod-076',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-076.jpg',
    'prod-076.jpg',
    'Aura Floral Midi Dress',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:The Reds of the Midi; an episode of the French revolution (IA redsofmidiepisod00gras).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:The_Reds_of_the_Midi;_an_episode_of_the_French_revolution_(IA_redsofmidiepisod00gras).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/15/The_Reds_of_the_Midi%3B_an_episode_of_the_French_revolution_%28IA_redsofmidiepisod00gras%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Gras, Félix, 1845-1901 Janvier, Catharine A. (Catharine Ann), 1841-1922, tr Janvier, Thomas Allibone, 1849-1913","credit":"Internet Archive identifier: redsofmidiepisod00gras https://archive.org/download/redsofmidiepisod00gras/redsofmidiepisod00gras.pdf","sha256":"bdcbb10aeca5e5074dec3a9a1dc4db782749d15c94d23d4320dc1c2253ae168c","reviewRequired":true}'::jsonb
);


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
    'prod-077-image-001',
    'prod-077',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-077.jpg',
    'prod-077.jpg',
    'Aura Classic Evening Dress',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:1912 evening dress.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:1912_evening_dress.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6f/1912_evening_dress.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"http://creativecommons.org/licenses/by-sa/3.0/","artist":"The original uploader was VAwebteam at English Wikipedia.","credit":"Transferred from en.wikipedia to Commons by NotFromUtrecht using CommonsHelper.","sha256":"c6b40b93955c859d33c7dcfd19f9f2c8715338fd5430254a904e7bfd4eb0d73e","reviewRequired":true}'::jsonb
);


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
    'prod-078-image-001',
    'prod-078',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-078.jpg',
    'prod-078.jpg',
    'Aura Everyday Maxi Dress',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:1970s red maxi dress from the Christian Dior Boutique.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:1970s_red_maxi_dress_from_the_Christian_Dior_Boutique.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/5d/1970s_red_maxi_dress_from_the_Christian_Dior_Boutique.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Peloponnesian Folklore Foundation","credit":"Own work","sha256":"eecac94952e65b1db1d4ea3e9748c1bea0c1d26ef258ef61c38b5349d4a4c4dd","reviewRequired":true}'::jsonb
);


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
    'prod-079-image-001',
    'prod-079',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-079.jpg',
    'prod-079.jpg',
    'Aura Weekend Dress',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:1950s weekend - Crich (4847264331).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:1950s_weekend_-_Crich_(4847264331).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/03/1950s_weekend_-_Crich_%284847264331%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Shaun Dunphy from Lindfield, United Kingdom","credit":"1950s weekend - Crich","sha256":"f74cc83033314eaa844c2cd7721f3af0183ed4d91a78f72a4237c115d0f0cc72","reviewRequired":true}'::jsonb
);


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
    'prod-080-image-001',
    'prod-080',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-080.jpg',
    'prod-080.jpg',
    'Stride Classic White Sneakers',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:White sneakers on asphalt (Unsplash).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:White_sneakers_on_asphalt_(Unsplash).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/12/White_sneakers_on_asphalt_%28Unsplash%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Nadine Shaabana nadineshaabana","credit":"https://unsplash.com/photos/soX8qpVwOm4 archive copy at the Wayback Machine Image at the Wayback Machine","sha256":"f03bc111430fcc49086d2f17242a20dcc3f04e6dd5b1523e1961d1b69c667176","reviewRequired":true}'::jsonb
);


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
    'prod-081-image-001',
    'prod-081',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-081.jpg',
    'prod-081.jpg',
    'Stride Retro Sneakers',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Sneakers moda retro.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Sneakers_moda_retro.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6c/Sneakers_moda_retro.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Rafax","credit":"Own work","sha256":"fd0f99a64748d72dee3e8027044c6453ce33db1d213554d71f85c44fd1e94f19","reviewRequired":true}'::jsonb
);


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
    'prod-082-image-001',
    'prod-082',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-082.jpg',
    'prod-082.jpg',
    'Stride Street Sneakers',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Sneakers hang over street (Unsplash).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Sneakers_hang_over_street_(Unsplash).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c5/Sneakers_hang_over_street_%28Unsplash%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Arnaud Mesureur tbzr","credit":"https://unsplash.com/photos/0bFvWOh1tgI Image at the Wayback Machine Gallery at the Wayback Machine","sha256":"e97b86ecaad8468001ec4bd9aa3bee32d141da03612ec3d65dc9e7ba6f820b53","reviewRequired":true}'::jsonb
);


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
    'prod-083-image-001',
    'prod-083',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-083.jpg',
    'prod-083.jpg',
    'Stride Everyday Canvas Shoes',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:VINTAGE NIKE CANVAS SHOES 20 (4203388524).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:VINTAGE_NIKE_CANVAS_SHOES_20_(4203388524).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/13/VINTAGE_NIKE_CANVAS_SHOES_20_%284203388524%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"BIG TOE","credit":"VINTAGE NIKE CANVAS SHOES 20","sha256":"358e4d79f5abe0b688a50be59cf030dc0a8f1e574d785c643e58e0bf8bb9bc88","reviewRequired":true}'::jsonb
);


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
    'prod-084-image-001',
    'prod-084',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-084.jpg',
    'prod-084.jpg',
    'Stride Premium Urban Shoes',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Urban Barn & The Shoe Company Skyview Power Centre Edmonton 2014.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Urban_Barn_%26_The_Shoe_Company_Skyview_Power_Centre_Edmonton_2014.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/fe/Urban_Barn_%26_The_Shoe_Company_Skyview_Power_Centre_Edmonton_2014.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Rowanswiki","credit":"Own work","sha256":"399a0f400a97fe510bb45852ed983858fdcc8de9d611c6186ebfabb245c32fbb","reviewRequired":true}'::jsonb
);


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
    'prod-085-image-001',
    'prod-085',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-085.png',
    'prod-085.png',
    'Stride Weekend Sneakers',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Kennedy Family with Dogs During a Weekend at Hyannisport 1963.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:Kennedy_Family_with_Dogs_During_a_Weekend_at_Hyannisport_1963.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/bd/Kennedy_Family_with_Dogs_During_a_Weekend_at_Hyannisport_1963.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Cecil W. Stoughton","credit":"Cecil Stoughton White House Photographs","sha256":"f4eb054aeab98cf04ea3ccc385e3432e0d46d7cb29840cf8fb4690dc14f2c9ad","reviewRequired":true}'::jsonb
);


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
    'prod-086-image-001',
    'prod-086',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-086.jpg',
    'prod-086.jpg',
    'Stride Minimal Sneakers',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Vans sneakers and socks.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Vans_sneakers_and_socks.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f2/Vans_sneakers_and_socks.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Downtowngal","credit":"Own work","sha256":"b98f63ca469fb32aff42e6616331a4d3373a33f5192bab9ecfea02b5764a7e3c","reviewRequired":true}'::jsonb
);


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
    'prod-087-image-001',
    'prod-087',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-087.jpg',
    'prod-087.jpg',
    'Forma Scandinavian Accent Chair',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:A grammar of the dialect of Lorton (Cumberland) historical and descriptive; with an appendix on the Scandinavian element, dialect specimens and a glossary (IA grammarofdialect00brilrich).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_grammar_of_the_dialect_of_Lorton_(Cumberland)_historical_and_descriptive;_with_an_appendix_on_the_Scandinavian_element,_dialect_specimens_and_a_glossary_(IA_grammarofdialect00brilrich).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/85/A_grammar_of_the_dialect_of_Lorton_%28Cumberland%29_historical_and_descriptive%3B_with_an_appendix_on_the_Scandinavian_element%2C_dialect_specimens_and_a_glossary_%28IA_grammarofdialect00brilrich%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Brilioth, Börje","credit":"Internet Archive identifier: grammarofdialect00brilrich https://archive.org/download/grammarofdialect00brilrich/grammarofdialect00brilrich.pdf","sha256":"536361662be09a8daff48d435f8b21ebd18bcfa9538485c4a4710ec0e4eff7f3","reviewRequired":true}'::jsonb
);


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
    'prod-088-image-001',
    'prod-088',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-088.jpg',
    'prod-088.jpg',
    'Forma Classic Dining Chair',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Wright dining chair side - HNT.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wright_dining_chair_side_-_HNT.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/85/Wright_dining_chair_side_-_HNT.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Eric Polk","credit":"Own work","sha256":"b5747e34502e95968c37db728621bbff1623ff7b5caea877a2a39f6d13bc98ff","reviewRequired":true}'::jsonb
);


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
    'prod-089-image-001',
    'prod-089',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-089.jpg',
    'prod-089.jpg',
    'Forma Modern Reading Chair',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Enjoying a meal while reading in a modern kitchen area.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Enjoying_a_meal_while_reading_in_a_modern_kitchen_area.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/05/Enjoying_a_meal_while_reading_in_a_modern_kitchen_area.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Shixart1985","credit":"Own work","sha256":"7397a9593a2ac16d0a9060ee17662523f1d8ff10bba885f5ae14c5b7a09ddb8f","reviewRequired":true}'::jsonb
);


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
    'prod-090-image-001',
    'prod-090',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-090.jpg',
    'prod-090.jpg',
    'Forma Minimal Office Chair',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Brooklyn Home Office, Minimized, At Night.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Brooklyn_Home_Office,_Minimized,_At_Night.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/54/Brooklyn_Home_Office%2C_Minimized%2C_At_Night.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Mackenzie Kosut","credit":"Flickr: Brooklyn Home Office, Minimized, At Night","sha256":"f84a4efd485680cfc53c573e1315c666e1d2ac380867a743ad07d3e9da3c587c","reviewRequired":true}'::jsonb
);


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
    'prod-091-image-001',
    'prod-091',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-091.jpg',
    'prod-091.jpg',
    'Forma Premium Lounge Chair',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Lounge chair decorated with Uzbek national motifs01.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Lounge_chair_decorated_with_Uzbek_national_motifs01.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/bb/Lounge_chair_decorated_with_Uzbek_national_motifs01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Panpanchik","credit":"Own work","sha256":"37df4bb4ddc658c27cb92d57ac564fc4b38d4d18d4601296508534acbf42b6dc","reviewRequired":true}'::jsonb
);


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
    'prod-092-image-001',
    'prod-092',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-092.jpg',
    'prod-092.jpg',
    'Forma Compact Two Seater Sofa',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:High Point, North Carolina - Upholstering. Tomlinson Chair Manufacturing Co. Upholstering arm - two seated sofa ... - NARA - 518478.tif","sourceUrl":"https://commons.wikimedia.org/wiki/File:High_Point,_North_Carolina_-_Upholstering._Tomlinson_Chair_Manufacturing_Co._Upholstering_arm_-_two_seated_sofa_..._-_NARA_-_518478.tif","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e1/High_Point%2C_North_Carolina_-_Upholstering._Tomlinson_Chair_Manufacturing_Co._Upholstering_arm_-_two_seated_sofa_..._-_NARA_-_518478.tif?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Lewis Hine","credit":"U.S. National Archives and Records Administration","sha256":"69d9520e4f8ee9d92b74947a26ceadc6b88d1c8416f577ac3c127eed935bdd98","reviewRequired":true}'::jsonb
);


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
    'prod-093-image-001',
    'prod-093',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-093.jpg',
    'prod-093.jpg',
    'Forma Modern Three Seater Sofa',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Perspective of a Three-Seat Sofa with 2-Color Upholstery, for Agnelli MET DP812165.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Perspective_of_a_Three-Seat_Sofa_with_2-Color_Upholstery,_for_Agnelli_MET_DP812165.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/5e/Perspective_of_a_Three-Seat_Sofa_with_2-Color_Upholstery%2C_for_Agnelli_MET_DP812165.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Guglielmo Ulrich","credit":"This file was donated to Wikimedia Commons as part of a project by the Metropolitan Museum of Art. See the Image and Data Resources Open Access Policy","sha256":"0e10f143da3387ca67496fc42782feb65b12d623b6f7389807c0378ec1681407","reviewRequired":true}'::jsonb
);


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
    'prod-094-image-001',
    'prod-094',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-094.jpg',
    'prod-094.jpg',
    'Forma Nordic Fabric Sofa',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Drawing, Sofa and Chair in green fabric, 1850–1900 (CH 18801937).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Drawing,_Sofa_and_Chair_in_green_fabric,_1850%E2%80%931900_(CH_18801937).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c6/Drawing%2C_Sofa_and_Chair_in_green_fabric%2C_1850%E2%80%931900_%28CH_18801937%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Unknown artistUnknown artist","credit":"Catalog Photo","sha256":"1ddb29cea74d2f0ae0a14144b722bd5f2b1a5a1ee70b08c794ed2bf9e9c7850a","reviewRequired":true}'::jsonb
);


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
    'prod-095-image-001',
    'prod-095',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-095.jpg',
    'prod-095.jpg',
    'Forma Premium Lounge Sofa',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Chaise longue sofa.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Chaise_longue_sofa.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/78/Chaise_longue_sofa.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Amin","credit":"Own work","sha256":"e4f56c2520decc2945b4fe0733511a367223743d9f4d534c6fdc89546ac4cd46","reviewRequired":true}'::jsonb
);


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
    'prod-096-image-001',
    'prod-096',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-096.jpg',
    'prod-096.jpg',
    'Forma Minimal Coffee Table',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Glass Coffee Table 1 2016-05-21.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Glass_Coffee_Table_1_2016-05-21.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/5b/Glass_Coffee_Table_1_2016-05-21.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"FASTILY","credit":"Own work","sha256":"21e29790e92aecd34d81c9a51ef081d89dc8b2478d428361e2b550c0a562bc58","reviewRequired":true}'::jsonb
);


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
    'prod-097-image-001',
    'prod-097',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-097.jpg',
    'prod-097.jpg',
    'Forma Compact Side Table',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Chippendale Carved Mahogany Side Table MET DP265162.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Chippendale_Carved_Mahogany_Side_Table_MET_DP265162.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f1/Chippendale_Carved_Mahogany_Side_Table_MET_DP265162.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"","credit":"This file was donated to Wikimedia Commons as part of a project by the Metropolitan Museum of Art. See the Image and Data Resources Open Access Policy","sha256":"dfe9aba4235f3690fe952758a0dcae993db9b37f1890ddd2ea55e2f5af77a394","reviewRequired":true}'::jsonb
);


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
    'prod-098-image-001',
    'prod-098',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-098.jpg',
    'prod-098.jpg',
    'Forma Modern Study Desk',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:After study desk-detail.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:After_study_desk-detail.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/82/After_study_desk-detail.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Petar Milošević","credit":"Own work","sha256":"8e750879bedc1513248fddc454b9a77ad88086ff60fb01460f679cc009965867","reviewRequired":true}'::jsonb
);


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
    'prod-099-image-001',
    'prod-099',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-099.jpg',
    'prod-099.jpg',
    'Forma Nordic Dining Table',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Dining Table MET 190601.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Dining_Table_MET_190601.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/31/Dining_Table_MET_190601.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"","credit":"This file was donated to Wikimedia Commons as part of a project by the Metropolitan Museum of Art. See the Image and Data Resources Open Access Policy","sha256":"d924bb30b438494b17bf58e0a6a22846a65ec915060fef625053c315eac4ad49","reviewRequired":true}'::jsonb
);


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
    'prod-100-image-001',
    'prod-100',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-100.jpg',
    'prod-100.jpg',
    'Forma Wooden Console Table',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:French console table, mid 18th century, wood, gesso, polychrome and gilding with marble top, HAA.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:French_console_table,_mid_18th_century,_wood,_gesso,_polychrome_and_gilding_with_marble_top,_HAA.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/57/French_console_table%2C_mid_18th_century%2C_wood%2C_gesso%2C_polychrome_and_gilding_with_marble_top%2C_HAA.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Hiart","credit":"Own work","sha256":"7e2ecc7c71367243cd6291115e52c7f410ff1c93f359f644da37b968cf584683","reviewRequired":true}'::jsonb
);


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
    'prod-101-image-001',
    'prod-101',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-101.png',
    'prod-101.png',
    'Glow Ambient Table Lamp',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:AmbientLED.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:AmbientLED.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/58/AmbientLED.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0","artist":"Blueviper99","credit":"Own work","sha256":"1a4ac42d9f8ff16f3da02f341077a4ac51b52c5141dfd415f8ceedbbf6747ef5","reviewRequired":true}'::jsonb
);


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
    'prod-102-image-001',
    'prod-102',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-102.jpg',
    'prod-102.jpg',
    'Glow Minimal Desk Lamp',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Desk Lamp 1 2013-07-12.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Desk_Lamp_1_2013-07-12.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d1/Desk_Lamp_1_2013-07-12.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"FASTILY","credit":"Own work","sha256":"93cfd5a08787f2a5b828c20da30f0d539faaf4d90f33b3639673d446555d6a34","reviewRequired":true}'::jsonb
);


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
    'prod-103-image-001',
    'prod-103',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-103.jpg',
    'prod-103.jpg',
    'Glow Premium Bedside Lamp',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Bedside Lamp at Hyatt Hyderabad Gachibowli.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bedside_Lamp_at_Hyatt_Hyderabad_Gachibowli.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/9c/Bedside_Lamp_at_Hyatt_Hyderabad_Gachibowli.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Wasiul Bahar","credit":"Own work","sha256":"e0ae1b80057066e905cee816352d8315c153dc829261c3e33e03929b36119640","reviewRequired":true}'::jsonb
);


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
    'prod-104-image-001',
    'prod-104',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-104.jpg',
    'prod-104.jpg',
    'Glow Classic Reading Lamp',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Joseph Cannella, Reading Lamp, 1941, NGA 24860.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Joseph_Cannella,_Reading_Lamp,_1941,_NGA_24860.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/2b/Joseph_Cannella%2C_Reading_Lamp%2C_1941%2C_NGA_24860.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Joseph Cannella","credit":"This file was donated to Wikimedia Commons as part of a project by the National Gallery of Art. Please see the Gallery''s Open Access Policy.","sha256":"86f8ebbbd30ab42208185a573d086ae97b28ec62119bf75ec41513a42abd6c1a","reviewRequired":true}'::jsonb
);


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
    'prod-105-image-001',
    'prod-105',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-105.jpg',
    'prod-105.jpg',
    'Glow Nordic Accent Lamp',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:VIEW OF THE LAMP HOUSE LOOKING EAST. DECORATIVE BRICK CORBELING AND PILASTERS DIVIDE THE BAYS. BRICK CORBELING ACCENTS THE EAVES. CONCRETE LINTELS ABOVE THE WINDOW OPENINGS HAER PA,26-TOHI.V,1-5.tif","sourceUrl":"https://commons.wikimedia.org/wiki/File:VIEW_OF_THE_LAMP_HOUSE_LOOKING_EAST._DECORATIVE_BRICK_CORBELING_AND_PILASTERS_DIVIDE_THE_BAYS._BRICK_CORBELING_ACCENTS_THE_EAVES._CONCRETE_LINTELS_ABOVE_THE_WINDOW_OPENINGS_HAER_PA,26-TOHI.V,1-5.tif","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/13/VIEW_OF_THE_LAMP_HOUSE_LOOKING_EAST._DECORATIVE_BRICK_CORBELING_AND_PILASTERS_DIVIDE_THE_BAYS._BRICK_CORBELING_ACCENTS_THE_EAVES._CONCRETE_LINTELS_ABOVE_THE_WINDOW_OPENINGS_HAER_PA%2C26-TOHI.V%2C1-5.tif?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"","credit":"https://www.loc.gov/pictures/item/pa3525.photos.360678p","sha256":"c0d9e8fd6c60ff9ba268e4456dc6efb39a21295b6baa3a967f1f0f5972684919","reviewRequired":true}'::jsonb
);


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
    'prod-106-image-001',
    'prod-106',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-106.jpg',
    'prod-106.jpg',
    'Leaf Indoor Plant',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Moscow, Aloe, Indoor plant, House plant, Russia.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Moscow,_Aloe,_Indoor_plant,_House_plant,_Russia.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/18/Moscow%2C_Aloe%2C_Indoor_plant%2C_House_plant%2C_Russia.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Vyacheslav Argenberg","credit":"Own work","sha256":"e75b04113a3dde44a7283b679f0d425b6bcd7c0b257a2eb1d8d0288f6436e142","reviewRequired":true}'::jsonb
);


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
    'prod-107-image-001',
    'prod-107',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-107.jpg',
    'prod-107.jpg',
    'Leaf Desktop Succulent',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Philadelphia flower show 2010 desktop succulent.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Philadelphia_flower_show_2010_desktop_succulent.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/40/Philadelphia_flower_show_2010_desktop_succulent.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Ms angie gray","credit":"Own work","sha256":"7a8af6880599a343e97d4e968f6c0879a448a81220cc8d3f7304f3e6a4ac9ce9","reviewRequired":true}'::jsonb
);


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
    'prod-108-image-001',
    'prod-108',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-108.jpg',
    'prod-108.jpg',
    'Leaf Premium Ceramic Planter',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Ceramic planter from the Ming Dynasty.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Ceramic_planter_from_the_Ming_Dynasty.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/20/Ceramic_planter_from_the_Ming_Dynasty.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"http://creativecommons.org/licenses/by-sa/3.0/","artist":"Photo by User:Quadell.","credit":"Self-photographed","sha256":"c10713c21c247401fd0b08d41475400fb3a489dc419575d52e3bd29002b26528","reviewRequired":true}'::jsonb
);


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
    'prod-109-image-001',
    'prod-109',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-109.jpg',
    'prod-109.jpg',
    'Leaf Living Room Plant',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:New Orleans Living Room Plant from Mexico.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:New_Orleans_Living_Room_Plant_from_Mexico.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/2c/New_Orleans_Living_Room_Plant_from_Mexico.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Karen Apricot","credit":"Flickr: Living Room","sha256":"52ddb4637594a920c0ffe8544c2ded8bf95a1b48f27003ef5b5a4bdee42e7406","reviewRequired":true}'::jsonb
);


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
    'prod-110-image-001',
    'prod-110',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-110.jpg',
    'prod-110.jpg',
    'Leaf Minimal Plant Set',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Planted set aside strip - geograph.org.uk - 342722.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Planted_set_aside_strip_-_geograph.org.uk_-_342722.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/02/Planted_set_aside_strip_-_geograph.org.uk_-_342722.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Walter Baxter","credit":"From geograph.org.uk","sha256":"49ff85229eb3f36577a399ef730a6dc20f31c55c7be2188d0bc92bedcf88b9e5","reviewRequired":true}'::jsonb
);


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
    'prod-111-image-001',
    'prod-111',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-111.png',
    'prod-111.png',
    'Nest Kitchen Essentials Set',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:The beauties of Flora display''d- or, Gentleman and Lady''s Pocket Companion to the Flower and Kitchen Garden- On an Entire new plan Fleuron T059737-3.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:The_beauties_of_Flora_display%27d-_or,_Gentleman_and_Lady%27s_Pocket_Companion_to_the_Flower_and_Kitchen_Garden-_On_an_Entire_new_plan_Fleuron_T059737-3.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/36/The_beauties_of_Flora_display%27d-_or%2C_Gentleman_and_Lady%27s_Pocket_Companion_to_the_Flower_and_Kitchen_Garden-_On_an_Entire_new_plan_Fleuron_T059737-3.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Swinden, N.","credit":"https://fleuron.lib.cam.ac.uk/static/ornament_images/096830050000030_1.png Record: https://fleuron.lib.cam.ac.uk/ornament/096830050000030_1","sha256":"1ec23dc16d52bf1b2219b460c06a4985dfbb09e4acfc1ac271f9696c52edb56f","reviewRequired":true}'::jsonb
);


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
    'prod-112-image-001',
    'prod-112',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-112.jpg',
    'prod-112.jpg',
    'Nest Premium Cookware Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Set de refractarias.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Set_de_refractarias.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4a/Set_de_refractarias.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Diana 8220","credit":"Own work","sha256":"cb7d4dc44a09fcaacebe7e3fb78356af185d569329a2483e9e667c2ad3a99fbb","reviewRequired":true}'::jsonb
);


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
    'prod-113-image-001',
    'prod-113',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-113.jpg',
    'prod-113.jpg',
    'Nest Everyday Kitchen Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Kitchen Kits Distribution, Mentawai (5159424215).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Kitchen_Kits_Distribution,_Mentawai_(5159424215).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6b/Kitchen_Kits_Distribution%2C_Mentawai_%285159424215%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"USAID Indonesia","credit":"Kitchen Kits Distribution, Mentawai","sha256":"32dcbfd615b4c75330344ca9c202e1c285917c39aa0753724bd9402fe0565f8b","reviewRequired":true}'::jsonb
);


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
    'prod-114-image-001',
    'prod-114',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-114.jpg',
    'prod-114.jpg',
    'Nest Modern Dining Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Dining set Massons.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Dining_set_Massons.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/67/Dining_set_Massons.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Alexandre Prévot","credit":"https://www.flickr.com/photos/alexprevot/6204321848/in/set-72157627985255010","sha256":"dfe8b99dd23fdbfed045c557a7dfa2d6ff3f65ed648ba0c78a3edd4781666baa","reviewRequired":true}'::jsonb
);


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
    'prod-115-image-001',
    'prod-115',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-115.jpg',
    'prod-115.jpg',
    'Nest Soft Cushion',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Mink fur pieces cushion in a Furrier''s shop.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Mink_fur_pieces_cushion_in_a_Furrier%27s_shop.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/38/Mink_fur_pieces_cushion_in_a_Furrier%27s_shop.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Kürschner (talk) 16:12, 25 August 2011 (UTC)","credit":"Self-photographed","sha256":"158fd6204453f03a6fdb7d5c60806eb89a3e98bf8613a3bfd55199cc1fc85e99","reviewRequired":true}'::jsonb
);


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
    'prod-116-image-001',
    'prod-116',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-116.jpg',
    'prod-116.jpg',
    'Nest Premium Cushion Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:GreenSet Cushion - Olympic Tennis Rio 2016.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:GreenSet_Cushion_-_Olympic_Tennis_Rio_2016.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f2/GreenSet_Cushion_-_Olympic_Tennis_Rio_2016.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Asalamero90","credit":"Own work","sha256":"5cd98f3ccad34ae2109e2c61dfd0ec6a5f9d78df270d76a70114fd378192cc96","reviewRequired":true}'::jsonb
);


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
    'prod-117-image-001',
    'prod-117',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-117.jpg',
    'prod-117.jpg',
    'Nest Textured Throw Pillow',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Devon pillow lace- its history and how to make it (IA cu31924014066520).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Devon_pillow_lace-_its_history_and_how_to_make_it_(IA_cu31924014066520).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f7/Devon_pillow_lace-_its_history_and_how_to_make_it_%28IA_cu31924014066520%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Moody, A. Penderel Tompkins, A.E","credit":"Internet Archive identifier: cu31924014066520 https://archive.org/download/cu31924014066520/cu31924014066520.pdf","sha256":"e978e3d64959d4f1b10c5c49d003b5cb081b002e6f32f9b8e9ed72beb5cf1077","reviewRequired":true}'::jsonb
);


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
    'prod-118-image-001',
    'prod-118',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-118.jpg',
    'prod-118.jpg',
    'Nest Nordic Cushion Collection',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Khalili Collection Swedish Textiles Carriage Cushion Cover.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Khalili_Collection_Swedish_Textiles_Carriage_Cushion_Cover.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a4/Khalili_Collection_Swedish_Textiles_Carriage_Cushion_Cover.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Khalili Foundation","credit":"https://www.nasserdkhalili.com/the-eight-collections-2/","sha256":"d0da2cada9abe10b4b35a03e419145f74e33ba1648154a82db9a9e97d27cfbd1","reviewRequired":true}'::jsonb
);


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
    'prod-119-image-001',
    'prod-119',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-119.jpg',
    'prod-119.jpg',
    'Nest Everyday Comfort Pillow',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Inside a Purple Pillow - Hyper Elastic Polymer Smart Comfort Grid (41935541241).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Inside_a_Purple_Pillow_-_Hyper_Elastic_Polymer_Smart_Comfort_Grid_(41935541241).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/17/Inside_a_Purple_Pillow_-_Hyper_Elastic_Polymer_Smart_Comfort_Grid_%2841935541241%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Tony Webster from Minneapolis, Minnesota, United States","credit":"Purple Pillow","sha256":"bda69586946fb0aa45bcccac96ecdc48a53b37437c6878ca1162423e3f8436b5","reviewRequired":true}'::jsonb
);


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
    'prod-120-image-001',
    'prod-120',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-120.jpg',
    'prod-120.jpg',
    'Bloom Gentle Face Cleanser',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Cetaphil Face Wash","sourceUrl":"https://www.flickr.com/photos/199532672@N05/53412179131","originalImageUrl":"https://live.staticflickr.com/65535/53412179131_2b4bfc348d_b.jpg","license":"Public domain","licenseUrl":"https://creativecommons.org/publicdomain/mark/1.0/","artist":"theleoone00","credit":"\"Cetaphil Face Wash\" by theleoone00 is marked with Public Domain Mark 1.0. To view the terms, visit https://creativecommons.org/publicdomain/mark/1.0/.","sha256":"eaf62ad433e9673023dbd3b729236a7313cc91d0b83034f1805fa3a6f259c15c","reviewRequired":true}'::jsonb
);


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
    'prod-121-image-001',
    'prod-121',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-121.jpg',
    'prod-121.jpg',
    'Bloom Hydrating Moisturizer',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:White moisturizer.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:White_moisturizer.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/02/White_moisturizer.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 3.0","licenseUrl":"https://creativecommons.org/licenses/by/3.0","artist":"Kulmalukko","credit":"Own work","sha256":"467c708c5d01c1360be75008000b22924634411da16d0b0337733683e75b0ef2","reviewRequired":true}'::jsonb
);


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
    'prod-122-image-001',
    'prod-122',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-122.jpg',
    'prod-122.jpg',
    'Bloom Daily Sunscreen',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Science in your shopping cart (electronic resource) - some of the many ways, both familiar and surprising, that agricultural research touches and improves daily life in the United States (IA CAT30947304).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Science_in_your_shopping_cart_(electronic_resource)_-_some_of_the_many_ways,_both_familiar_and_surprising,_that_agricultural_research_touches_and_improves_daily_life_in_the_United_States_(IA_CAT30947304).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e2/Science_in_your_shopping_cart_%28electronic_resource%29_-_some_of_the_many_ways%2C_both_familiar_and_surprising%2C_that_agricultural_research_touches_and_improves_daily_life_in_the_United_States_%28IA_CAT30947304%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"United States. Agricultural Research Service","credit":"Internet Archive identifier: CAT30947304 https://archive.org/download/CAT30947304/CAT30947304.pdf","sha256":"95e19dd5dc57b4ff70875a6c5f1f419332d7da77a6d05a5aa8335a0069a881b7","reviewRequired":true}'::jsonb
);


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
    'prod-123-image-001',
    'prod-123',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-123.jpg',
    'prod-123.jpg',
    'Bloom Vitamin C Serum',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Vitamin D SRM (5941078390).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Vitamin_D_SRM_(5941078390).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0a/Vitamin_D_SRM_%285941078390%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"National Institute of Standards and Technology","credit":"Vitamin D SRM","sha256":"3cf2756a49d0f147923aac4e6b9b997cde111569880ab9fcfb35bdcb449174a5","reviewRequired":true}'::jsonb
);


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
    'prod-124-image-001',
    'prod-124',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-124.jpg',
    'prod-124.jpg',
    'Bloom Hydrating Face Serum',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Chimie pathologique - recherches d''hematologie clinique, les alterations du sang dans les maladies, nouveau procede de dosage de l''hemoglobine, pouvoir oxydant du sang, materiaux solides du serum (IA b21698752).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Chimie_pathologique_-_recherches_d%27hematologie_clinique,_les_alterations_du_sang_dans_les_maladies,_nouveau_procede_de_dosage_de_l%27hemoglobine,_pouvoir_oxydant_du_sang,_materiaux_solides_du_serum_(IA_b21698752).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/1a/Chimie_pathologique_-_recherches_d%27hematologie_clinique%2C_les_alterations_du_sang_dans_les_maladies%2C_nouveau_procede_de_dosage_de_l%27hemoglobine%2C_pouvoir_oxydant_du_sang%2C_materiaux_solides_du_serum_%28IA_b21698752%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Quinquaud, Ch. Eugène (Charles Eugène), 1843-1894 Royal College of Physicians of Edinburgh","credit":"Internet Archive identifier: b21698752 https://archive.org/download/b21698752/b21698752.pdf","sha256":"b5ce0b8bc1bd495beb9f91fa88cea0ea491157436a7a51c5620fccf6fb2b19b3","reviewRequired":true}'::jsonb
);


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
    'prod-125-image-001',
    'prod-125',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-125.jpg',
    'prod-125.jpg',
    'Bloom Daily Face Toner',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Hub Mall West Face University of Alberta Edmonton Alberta Canada 02.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Hub_Mall_West_Face_University_of_Alberta_Edmonton_Alberta_Canada_02.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e1/Hub_Mall_West_Face_University_of_Alberta_Edmonton_Alberta_Canada_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"WinterforceMedia WinterE229","credit":"Own work","sha256":"87b79a0ce20ed07774422814884a3f12127ae476ff53b92ae6310a019f273209","reviewRequired":true}'::jsonb
);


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
    'prod-126-image-001',
    'prod-126',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-126.jpg',
    'prod-126.jpg',
    'Bloom Night Care Cream',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Rim zyn, day and night creams.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Rim_zyn,_day_and_night_creams.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/96/Rim_zyn%2C_day_and_night_creams.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Rimzynlab","credit":"Own work","sha256":"ad8a28838d592df48245e794854248af838933f2b9b27d55ef53dbddd0c7b594","reviewRequired":true}'::jsonb
);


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
    'prod-127-image-001',
    'prod-127',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-127.jpg',
    'prod-127.jpg',
    'Bloom Gentle Exfoliating Scrub',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Exfoliating face scrub.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Exfoliating_face_scrub.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/83/Exfoliating_face_scrub.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Corn cheese","credit":"Own work","sha256":"a25083fd0a77278775071c7e305a92047c3b78332312d4dabc900fcfce747576","reviewRequired":true}'::jsonb
);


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
    'prod-128-image-001',
    'prod-128',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-128.jpg',
    'prod-128.jpg',
    'Bloom Daily Body Lotion',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Bodyography Body Lotion.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bodyography_Body_Lotion.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/97/Bodyography_Body_Lotion.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"TaurusEmerald","credit":"Own work","sha256":"e6d4c763c2fa9552b281ebe54efa7c9bcc4a9d5c190b837dd7b458466353c0db","reviewRequired":true}'::jsonb
);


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
    'prod-129-image-001',
    'prod-129',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-129.jpg',
    'prod-129.jpg',
    'Bloom Refreshing Body Wash',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:A treatise on ventilators. Wherein an account is given of the happy effects of many trials that have been made of them ... in refreshing the noxious air of ships hospitals and mines (IA b30532115).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_treatise_on_ventilators._Wherein_an_account_is_given_of_the_happy_effects_of_many_trials_that_have_been_made_of_them_..._in_refreshing_the_noxious_air_of_ships_hospitals_and_mines_(IA_b30532115).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/2f/A_treatise_on_ventilators._Wherein_an_account_is_given_of_the_happy_effects_of_many_trials_that_have_been_made_of_them_..._in_refreshing_the_noxious_air_of_ships_hospitals_and_mines_%28IA_b30532115%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Hales, Stephen, 1677-1761","credit":"Internet Archive identifier: b30532115 https://archive.org/download/b30532115/b30532115.pdf","sha256":"43b5346b5a77641c856c752e252601ec4fa453bb51aafb87709bafca9b2ba696","reviewRequired":true}'::jsonb
);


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
    'prod-130-image-001',
    'prod-130',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-130.jpg',
    'prod-130.jpg',
    'Bloom Nourishing Hand Cream',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:The hand-book of practical receipts of every-day use .. (IA handbookofpracti00bran).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:The_hand-book_of_practical_receipts_of_every-day_use_.._(IA_handbookofpracti00bran).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d6/The_hand-book_of_practical_receipts_of_every-day_use_.._%28IA_handbookofpracti00bran%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Branston, Th. F. (Thomas F.)","credit":"https://archive.org/details/handbookofpracti00bran https://archive.org/download/handbookofpracti00bran/handbookofpracti00bran.pdf","sha256":"eb3d10b607ee6cc67726c5ec3436f6a4434e2952e8e92215da17b9f02359080e","reviewRequired":true}'::jsonb
);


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
    'prod-131-image-001',
    'prod-131',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-131.jpg',
    'prod-131.jpg',
    'Bloom Complete Skincare Kit',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Getting ready for our trip to Thailand and my husband ordered up a @ursamajorvt sample kit for easy packing. Awesome #vermontmade skincare for all adventures.","sourceUrl":"https://www.flickr.com/photos/87743767@N07/16420692632","originalImageUrl":"https://live.staticflickr.com/8574/16420692632_403c44d33f.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"Tradlands","credit":"\"Getting ready for our trip to Thailand and my husband ordered up a @ursamajorvt sample kit for easy packing. Awesome #vermontmade skincare for all adventures.\" by Tradlands is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"d3867b4ace20b034bd97b2a549e85318d8e9a808b7a26b378b8dc55eaeab3265","reviewRequired":true}'::jsonb
);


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
    'prod-132-image-001',
    'prod-132',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-132.jpg',
    'prod-132.jpg',
    'Bloom Travel Skincare Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Korean cosmetic products.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Korean_cosmetic_products.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/03/Korean_cosmetic_products.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Jmh65890","credit":"Own work","sha256":"a1298d3a1f4ad873ecc144fe7b36ac076125491bc6ef034175b1f9b4946d2f59","reviewRequired":true}'::jsonb
);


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
    'prod-133-image-001',
    'prod-133',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-133.jpg',
    'prod-133.jpg',
    'Aura Everyday Lipstick',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Lipstick (product).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Lipstick_(product).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/8f/Lipstick_%28product%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Maria Morri","credit":"originally posted to Flickr as bare 1","sha256":"a4ec2e017a460fe3039b634e7c1a843f26bee8cf311464b1e9f1d8246b5e1e89","reviewRequired":true}'::jsonb
);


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
    'prod-134-image-001',
    'prod-134',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-134.jpg',
    'prod-134.jpg',
    'Aura Matte Lip Collection',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:A collection of modern and contemporary voyages and travels containing, I. Translations from foreign languages ... II. Original voyages and travels ... Analyses of new voyages and travels (IA b29345340 0024).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_collection_of_modern_and_contemporary_voyages_and_travels_containing,_I._Translations_from_foreign_languages_..._II._Original_voyages_and_travels_..._Analyses_of_new_voyages_and_travels_(IA_b29345340_0024).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0d/A_collection_of_modern_and_contemporary_voyages_and_travels_containing%2C_I._Translations_from_foreign_languages_..._II._Original_voyages_and_travels_..._Analyses_of_new_voyages_and_travels_%28IA_b29345340_0024%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"","credit":"Internet Archive identifier: b29345340_0024 https://archive.org/download/b29345340_0024/b29345340_0024.pdf","sha256":"77f9df84a8b98d93f266edff396c8cdccac709439c8424cf98cc3ca3a3492cc9","reviewRequired":true}'::jsonb
);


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
    'prod-135-image-001',
    'prod-135',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-135.jpg',
    'prod-135.jpg',
    'Aura Natural Makeup Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Recreation management and development plan for the Malpais Outstanding Natural Area, New Mexico (IA recreationmanage7234unit).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Recreation_management_and_development_plan_for_the_Malpais_Outstanding_Natural_Area,_New_Mexico_(IA_recreationmanage7234unit).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6a/Recreation_management_and_development_plan_for_the_Malpais_Outstanding_Natural_Area%2C_New_Mexico_%28IA_recreationmanage7234unit%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"United States. Bureau of Land Management. Albuquerque District United States. Bureau of Land Management. Socorro District","credit":"Internet Archive identifier: recreationmanage7234unit https://archive.org/download/recreationmanage7234unit/recreationmanage7234unit.pdf","sha256":"d5ab78a3eca6b05600837b494e9530205e3ad64fa82a056af53a1b0c94cee604","reviewRequired":true}'::jsonb
);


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
    'prod-136-image-001',
    'prod-136',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-136.jpg',
    'prod-136.jpg',
    'Aura Premium Foundation',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Foundation (cosmetics).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Foundation_(cosmetics).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/95/Foundation_%28cosmetics%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Jen","credit":"I took this photo (with my shiny new camera!)","sha256":"d49645f8d4fdb25688fd436ed461070f9946793b338a2ab01490ca07e71635db","reviewRequired":true}'::jsonb
);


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
    'prod-137-image-001',
    'prod-137',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-137.jpg',
    'prod-137.jpg',
    'Aura Everyday Concealer',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Cosmeticconcealer.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Cosmeticconcealer.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4b/Cosmeticconcealer.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Crystallina","credit":"Own work","sha256":"5e110607d50a8e044f2e62502407b56637d3666c495cb49aaab8c010f66bcf43","reviewRequired":true}'::jsonb
);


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
    'prod-138-image-001',
    'prod-138',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-138.jpg',
    'prod-138.jpg',
    'Aura Professional Brush Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Makeup brush set (Unsplash).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Makeup_brush_set_(Unsplash).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c1/Makeup_brush_set_%28Unsplash%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"freestocks.org freestocks","credit":"https://unsplash.com/photos/JfJjQgXpXeM Image at the Wayback Machine Gallery at the Wayback Machine","sha256":"ebce31ade085f440efb4d2587c48dfee803f03feeb7180e8397b315f833a545f","reviewRequired":true}'::jsonb
);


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
    'prod-139-image-001',
    'prod-139',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-139.jpg',
    'prod-139.jpg',
    'Aura Classic Eyeshadow Palette',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Eyeshadow Brushes and Eyeshadow Palette (White Background) - 50922168986.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Eyeshadow_Brushes_and_Eyeshadow_Palette_(White_Background)_-_50922168986.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/08/Eyeshadow_Brushes_and_Eyeshadow_Palette_%28White_Background%29_-_50922168986.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"geehairimages","credit":"https://www.flickr.com/photos/191956906@N04/50922168986/","sha256":"cc4dce893e3b4e44b15dfd750c13a06e1af9516fb7ca3d14575b10acff46bced","reviewRequired":true}'::jsonb
);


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
    'prod-140-image-001',
    'prod-140',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-140.jpg',
    'prod-140.jpg',
    'Aura Everyday Blush',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Blush-banda.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Blush-banda.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/16/Blush-banda.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Eugeniomoragrega","credit":"Own work","sha256":"9d66b63e81f9cb65eac152b70f64d8d64c43bdad3f3828efe829fa2dc788ab35","reviewRequired":true}'::jsonb
);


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
    'prod-141-image-001',
    'prod-141',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-141.jpg',
    'prod-141.jpg',
    'Aura Complete Beauty Collection',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Sarah Goodridge Beauty Revealed The Metropolitan Museum of Art.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Sarah_Goodridge_Beauty_Revealed_The_Metropolitan_Museum_of_Art.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/cd/Sarah_Goodridge_Beauty_Revealed_The_Metropolitan_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Sarah Goodridge","credit":"Metropolitan Museum of Art","sha256":"b9916d323a233d28fb848330c0e520e8018ab3ad47e50a5da0bbbd69578cfd69","reviewRequired":true}'::jsonb
);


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
    'prod-142-image-001',
    'prod-142',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-142.jpg',
    'prod-142.jpg',
    'Sol Fresh Eau De Parfum',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Perfume Bottle discovered in Tianfeng Tower in Ningbo.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Perfume_Bottle_discovered_in_Tianfeng_Tower_in_Ningbo.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/13/Perfume_Bottle_discovered_in_Tianfeng_Tower_in_Ningbo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Siyuwj","credit":"Own work","sha256":"57e877d9a54ddba789a4543ef9673ca88a91a92668c66ecbb8c78be1b8850d15","reviewRequired":true}'::jsonb
);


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
    'prod-143-image-001',
    'prod-143',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-143.jpg',
    'prod-143.jpg',
    'Sol Midnight Fragrance',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Soul-fragrance (IA soulfragrance00koha).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Soul-fragrance_(IA_soulfragrance00koha).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/15/Soul-fragrance_%28IA_soulfragrance00koha%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Kohaus, Hannah More","credit":"Internet Archive identifier: soulfragrance00koha https://archive.org/download/soulfragrance00koha/soulfragrance00koha.pdf","sha256":"224cbff574515385744157fade9a26237e3c89d2bda494e7168baf6f8c940d42","reviewRequired":true}'::jsonb
);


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
    'prod-144-image-001',
    'prod-144',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-144.jpg',
    'prod-144.jpg',
    'Sol Floral Eau De Parfum',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Saint Augustine of Hippo 2026-08-19 Roberto Cavalli Gold Collection Eau de Parfum spray 10.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Saint_Augustine_of_Hippo_2026-08-19_Roberto_Cavalli_Gold_Collection_Eau_de_Parfum_spray_10.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a6/Saint_Augustine_of_Hippo_2026-08-19_Roberto_Cavalli_Gold_Collection_Eau_de_Parfum_spray_10.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"P1898","credit":"Own work","sha256":"416aecbec83e7669c41bb4ae0f94e5a4d9c30f1480e4b270e99c87497dbbb0e0","reviewRequired":true}'::jsonb
);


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
    'prod-145-image-001',
    'prod-145',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-145.jpg',
    'prod-145.jpg',
    'Sol Classic Signature Perfume',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Perfume set from Sovjetunio cca 1965.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Perfume_set_from_Sovjetunio_cca_1965.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/91/Perfume_set_from_Sovjetunio_cca_1965.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Takkk","credit":"Own work","sha256":"6f3daaf8dc391751c3699294cb1b06155b93d1a44c38f515c67075585d9cef7c","reviewRequired":true}'::jsonb
);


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
    'prod-146-image-001',
    'prod-146',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-146.jpg',
    'prod-146.jpg',
    'Sol Ocean Breeze Perfume',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Victoria''s Secret Perfume - Island Breeze - Ocean Breeze and Pineapple.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Victoria%27s_Secret_Perfume_-_Island_Breeze_-_Ocean_Breeze_and_Pineapple.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/db/Victoria%27s_Secret_Perfume_-_Island_Breeze_-_Ocean_Breeze_and_Pineapple.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Lucas Secret","credit":"Own work","sha256":"fc7eb16449bc14025ec9817c263e12b97f6a506f9468592c79b98172e933e6ba","reviewRequired":true}'::jsonb
);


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
    'prod-147-image-001',
    'prod-147',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-147.jpg',
    'prod-147.jpg',
    'Sol Luxury Fragrance Collection',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:China, Qing dynasty - Fragrance Box - 1962.219.a - Cleveland Museum of Art.tif","sourceUrl":"https://commons.wikimedia.org/wiki/File:China,_Qing_dynasty_-_Fragrance_Box_-_1962.219.a_-_Cleveland_Museum_of_Art.tif","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/34/China%2C_Qing_dynasty_-_Fragrance_Box_-_1962.219.a_-_Cleveland_Museum_of_Art.tif?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"","credit":"https://clevelandart.org/art/1962.219.a","sha256":"b05f0fa880302030513c1b9e953ca69d977ab7249221377808f193a58add8bea","reviewRequired":true}'::jsonb
);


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
    'prod-148-image-001',
    'prod-148',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-148.jpg',
    'prod-148.jpg',
    'Sol Everyday Travel Perfume',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Kosmetos Scent-Sation Rhinestone Refillable Travel Perfume Holder, 4.25 Inches Long (16306739640).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Kosmetos_Scent-Sation_Rhinestone_Refillable_Travel_Perfume_Holder,_4.25_Inches_Long_(16306739640).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e4/Kosmetos_Scent-Sation_Rhinestone_Refillable_Travel_Perfume_Holder%2C_4.25_Inches_Long_%2816306739640%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 2.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/2.0","artist":"Joe Haupt from USA","credit":"Kosmetos Scent-Sation Rhinestone Refillable Travel Perfume Holder, 4.25 Inches Long","sha256":"1f8aca587b14980ce732e86a54bf254813ed96e92ad3f9cdbe30ca9be348d392","reviewRequired":true}'::jsonb
);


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
    'prod-149-image-001',
    'prod-149',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-149.jpg',
    'prod-149.jpg',
    'Stride Road Running Shoes',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:HK TKL 調景嶺 Tiu Keng Leng 彩明街 Choi Ming Street 景嶺道 King Ling Road 彩明商場 Choi Ming Shopping Centre shop Free Running shoes January 2023 Px3 08.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:HK_TKL_%E8%AA%BF%E6%99%AF%E5%B6%BA_Tiu_Keng_Leng_%E5%BD%A9%E6%98%8E%E8%A1%97_Choi_Ming_Street_%E6%99%AF%E5%B6%BA%E9%81%93_King_Ling_Road_%E5%BD%A9%E6%98%8E%E5%95%86%E5%A0%B4_Choi_Ming_Shopping_Centre_shop_Free_Running_shoes_January_2023_Px3_08.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d5/HK_TKL_%E8%AA%BF%E6%99%AF%E5%B6%BA_Tiu_Keng_Leng_%E5%BD%A9%E6%98%8E%E8%A1%97_Choi_Ming_Street_%E6%99%AF%E5%B6%BA%E9%81%93_King_Ling_Road_%E5%BD%A9%E6%98%8E%E5%95%86%E5%A0%B4_Choi_Ming_Shopping_Centre_shop_Free_Running_shoes_January_2023_Px3_08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"KASMYSZIEpago MEIGAUM","credit":"Own work","sha256":"4ffd614392a06eccd38bcbcba1cb529b6c3359772af29afc00a5d331d8820531","reviewRequired":true}'::jsonb
);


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
    'prod-150-image-001',
    'prod-150',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-150.jpg',
    'prod-150.jpg',
    'Stride Marathon Running Shoes',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Olympic Games- Felix Carbajal de Soto of Cuba, fourth place finalist in 1904 Olympic Marathon Race, running in street shoes and street clothes.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Olympic_Games-_Felix_Carbajal_de_Soto_of_Cuba,_fourth_place_finalist_in_1904_Olympic_Marathon_Race,_running_in_street_shoes_and_street_clothes.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6f/Olympic_Games-_Felix_Carbajal_de_Soto_of_Cuba%2C_fourth_place_finalist_in_1904_Olympic_Marathon_Race%2C_running_in_street_shoes_and_street_clothes.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Unknown authorUnknown author","credit":"Missouri History MuseumURL: http://images.mohistory.org/image/D19E6A54-8CB6-A2F7-5515-71F51EA3AA97/original.jpgGallery: http://collections.mohistory.org/resource/141323","sha256":"4ef2086a3f9eba2c911c8a3d9a5931122767306b0c620f374ebfb1e396c85100","reviewRequired":true}'::jsonb
);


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
    'prod-151-image-001',
    'prod-151',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-151.jpg',
    'prod-151.jpg',
    'Stride Gym Training Sneakers',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:A break in training - and other athletic stories (IA breakintrainingo00ruhl).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_break_in_training_-_and_other_athletic_stories_(IA_breakintrainingo00ruhl).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/13/A_break_in_training_-_and_other_athletic_stories_%28IA_breakintrainingo00ruhl%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Ruhl, Arthur Brown, 1876-","credit":"Internet Archive identifier: breakintrainingo00ruhl https://archive.org/download/breakintrainingo00ruhl/breakintrainingo00ruhl.pdf","sha256":"a71aede50773fdf58a8aee07678b12246158aae8d9cf684044b78204db5e4536","reviewRequired":true}'::jsonb
);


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
    'prod-152-image-001',
    'prod-152',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-152.jpg',
    'prod-152.jpg',
    'Stride Lightweight Running Shoes',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Leather shoes - selection and care (IA CAT31299776).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Leather_shoes_-_selection_and_care_(IA_CAT31299776).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/4/4a/Leather_shoes_-_selection_and_care_%28IA_CAT31299776%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Veitch, F. P. Frey, R. W. Holman, H. P.","credit":"Internet Archive identifier: CAT31299776 https://archive.org/download/CAT31299776/farmbul1523rev1933.pdf","sha256":"30f6dbec4acc38c6f6d6b5ec45abcd0daf1a69b904b5240639ac322abfb02801","reviewRequired":true}'::jsonb
);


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
    'prod-153-image-001',
    'prod-153',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-153.jpg',
    'prod-153.jpg',
    'Stride Trail Running Shoes',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Salomon trail running shoes women Speedcross.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Salomon_trail_running_shoes_women_Speedcross.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6b/Salomon_trail_running_shoes_women_Speedcross.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Jjanhone","credit":"Own work","sha256":"0d1c27cdf3714a21b3eecdf78421178aca3b92ddf945e5c50d096a83ef1a6282","reviewRequired":true}'::jsonb
);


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
    'prod-154-image-001',
    'prod-154',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-154.jpg',
    'prod-154.jpg',
    'Stride Everyday Walking Shoes',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Shoes walking on a rug.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Shoes_walking_on_a_rug.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/86/Shoes_walking_on_a_rug.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Unknown authorUnknown author","credit":"http://chroniclingamerica.loc.gov/lccn/sn88085187/1904-01-12/ed-1/seq-2/ (The Tacoma Times)","sha256":"010f67d9a82083e05985bbbcfd1a890cbf826899d9bc001d80a6372fce2d8543","reviewRequired":true}'::jsonb
);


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
    'prod-155-image-001',
    'prod-155',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-155.jpg',
    'prod-155.jpg',
    'Stride Professional Training Shoes',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Altra Training Shoes (48008076778).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Altra_Training_Shoes_(48008076778).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d9/Altra_Training_Shoes_%2848008076778%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Brett Jordan","credit":"Altra Training Shoes","sha256":"30d7dfc9e02d42cfdb9d87b81285342ca5787fbf2d4808a1757ce3fdbe9a691d","reviewRequired":true}'::jsonb
);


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
    'prod-156-image-001',
    'prod-156',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-156.jpg',
    'prod-156.jpg',
    'Motion Classic Yoga Mat',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Yoga Mat Made of Carpet Underlay.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Yoga_Mat_Made_of_Carpet_Underlay.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f3/Yoga_Mat_Made_of_Carpet_Underlay.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Ian Alexander","credit":"Own work","sha256":"44a4162d2953f3631c83a9a3ed92835f14d5e9b697e92116a9c50a9e4e46935d","reviewRequired":true}'::jsonb
);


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
    'prod-157-image-001',
    'prod-157',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-157.jpg',
    'prod-157.jpg',
    'Motion Premium Yoga Mat',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Yoga mat and water bottle in a living room.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Yoga_mat_and_water_bottle_in_a_living_room.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/5/50/Yoga_mat_and_water_bottle_in_a_living_room.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Femivaco","credit":"Own work","sha256":"a60b14b4737bdceb5256f5e57b6d8ddc755b088d9c48f8a521163a644a39c96b","reviewRequired":true}'::jsonb
);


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
    'prod-158-image-001',
    'prod-158',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-158.jpg',
    'prod-158.jpg',
    'Motion Travel Yoga Mat',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:A series of lessons in Raja yoga (IA seriesoflessonsi00rama).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:A_series_of_lessons_in_Raja_yoga_(IA_seriesoflessonsi00rama).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/29/A_series_of_lessons_in_Raja_yoga_%28IA_seriesoflessonsi00rama%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Ramacharaka, Yogi, 1862-1932","credit":"Internet Archive identifier: seriesoflessonsi00rama https://archive.org/download/seriesoflessonsi00rama/seriesoflessonsi00rama.pdf","sha256":"2d19a2ca701ee56a0d00e50b37cdf2abd88dcb4a88d687a10f6e3572869e6b87","reviewRequired":true}'::jsonb
);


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
    'prod-159-image-001',
    'prod-159',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-159.jpg',
    'prod-159.jpg',
    'Motion Studio Yoga Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Yoga lighting control in an iPhone.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Yoga_lighting_control_in_an_iPhone.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/18/Yoga_lighting_control_in_an_iPhone.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Carl-Johan Sveningsson from Tallinn, Estonia","credit":"IMG_7238 - Yoga lighting control in an iPhone Uploaded by WikedKentaur","sha256":"26369beec7b364e1541e25d3568c2b78700a882fdb5a026e711c1b96a61d62b4","reviewRequired":true}'::jsonb
);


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
    'prod-160-image-001',
    'prod-160',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-160.jpg',
    'prod-160.jpg',
    'Motion Beginner Yoga Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Hatha yoga - or the yogi philosophy of physical well-being, with numberous exercises.djvu","sourceUrl":"https://commons.wikimedia.org/wiki/File:Hatha_yoga_-_or_the_yogi_philosophy_of_physical_well-being,_with_numberous_exercises.djvu","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/87/Hatha_yoga_-_or_the_yogi_philosophy_of_physical_well-being%2C_with_numberous_exercises.djvu?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Ramacharaka, Yogi, 1862-1932","credit":"https://archive.org/details/hathayogaortheyo00ramauoft","sha256":"f1686f8d922f8d7c4222b5a8f48fb38dc9ef67881e08512f03bc1475435eeba1","reviewRequired":true}'::jsonb
);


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
    'prod-161-image-001',
    'prod-161',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-161.jpg',
    'prod-161.jpg',
    'Motion 2kg Dumbbell Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Close up of a woman holding two dumbbells in her hands - 50431900038.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Close_up_of_a_woman_holding_two_dumbbells_in_her_hands_-_50431900038.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a6/Close_up_of_a_woman_holding_two_dumbbells_in_her_hands_-_50431900038.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Nenad Stojkovic","credit":"https://www.flickr.com/photos/nenadstojkovic/50431900038/","sha256":"e70e406085ef543a549c2fde3cfebc26e454a74a911820ac52c1e35c594b180b","reviewRequired":true}'::jsonb
);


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
    'prod-162-image-001',
    'prod-162',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-162.jpg',
    'prod-162.jpg',
    'Motion 5kg Dumbbell Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Barbell and Dumbbells in a local health club.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Barbell_and_Dumbbells_in_a_local_health_club.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/b7/Barbell_and_Dumbbells_in_a_local_health_club.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Alvinategyeka","credit":"Own work","sha256":"b0468d6a6df240eb1106c8278676bd0146f97a99ef929306c9bd60721742579f","reviewRequired":true}'::jsonb
);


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
    'prod-163-image-001',
    'prod-163',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-163.jpg',
    'prod-163.jpg',
    'Motion 10kg Dumbbell Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Dumbbells in a local health club.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Dumbbells_in_a_local_health_club.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/9b/Dumbbells_in_a_local_health_club.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Alvinategyeka","credit":"Own work","sha256":"b2f44778e9121c06659e8bc5443b0721a5eac9de1ba45a1d6b62a30c3c84b480","reviewRequired":true}'::jsonb
);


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
    'prod-164-image-001',
    'prod-164',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-164.webp',
    'prod-164.webp',
    'Motion Adjustable Dumbbell',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Black Adjustable Dumbbell - Credit to http://homedust.com/","sourceUrl":"https://www.flickr.com/photos/159630537@N08/42702231182","originalImageUrl":"https://live.staticflickr.com/1727/42702231182_1565649062_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"Homedust","credit":"\"Black Adjustable Dumbbell - Credit to http://homedust.com/\" by Homedust is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"f8fab606b4d5ea38a71b7b4fc510dd28ea16f78bcd330286946507c4ef9de23e","reviewRequired":true}'::jsonb
);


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
    'prod-165-image-001',
    'prod-165',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-165.jpg',
    'prod-165.jpg',
    'Motion Home Gym Weight Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Small steps, big rewards your game plan for preventing Type 2 diabetes - health care provider''s toolkit (IA CAT31310748).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Small_steps,_big_rewards_your_game_plan_for_preventing_Type_2_diabetes_-_health_care_provider%27s_toolkit_(IA_CAT31310748).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/a/a8/Small_steps%2C_big_rewards_your_game_plan_for_preventing_Type_2_diabetes_-_health_care_provider%27s_toolkit_%28IA_CAT31310748%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"","credit":"Internet Archive identifier: CAT31310748 https://archive.org/download/CAT31310748/GP_Booklet.pdf","sha256":"dc371c6869b7bced607c8eddef9729d37a97927bb75ed4970e40d88791caa910","reviewRequired":true}'::jsonb
);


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
    'prod-166-image-001',
    'prod-166',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-166.jpg',
    'prod-166.jpg',
    'Motion Resistance Training Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Acute effects of different intensities resistance training on inflammatory markers of women with severe obesity, Journal of Physical Education (63208).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Acute_effects_of_different_intensities_resistance_training_on_inflammatory_markers_of_women_with_severe_obesity,_Journal_of_Physical_Education_(63208).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/fc/Acute_effects_of_different_intensities_resistance_training_on_inflammatory_markers_of_women_with_severe_obesity%2C_Journal_of_Physical_Education_%2863208%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Luiz Fernando de Lima Luz","credit":"Journal of Physical Education: 63208","sha256":"49b4591a13dd8633885cf2b9b83e172f9621f9de538e06fed96e0ed4fc4f3e14","reviewRequired":true}'::jsonb
);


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
    'prod-167-image-001',
    'prod-167',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-167.jpg',
    'prod-167.jpg',
    'Motion Home Workout Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:New Horizons Jupiter Flyby Press Kit.pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:New_Horizons_Jupiter_Flyby_Press_Kit.pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/3f/New_Horizons_Jupiter_Flyby_Press_Kit.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"NASA","credit":"http://www.nasa.gov/pdf/168024main_011607_JupiterPressKit.pdf","sha256":"3a7e32c6e2140fc05ffd16649686bef8ee58653fb17184f9b9f559d8eb2fe3d1","reviewRequired":true}'::jsonb
);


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
    'prod-168-image-001',
    'prod-168',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-168.png',
    'prod-168.png',
    'Motion Professional Fitness Kit',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Trinity Rescue Kit 3.2.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:Trinity_Rescue_Kit_3.2.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/30/Trinity_Rescue_Kit_3.2.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"http://creativecommons.org/licenses/by-sa/3.0/","artist":"http://trinityhome.org/Home/blog.php?front_id=15 Capture d''écran par JpmGir","credit":"Capture d''écran Qemu sur ubuntu","sha256":"4b53cb6ecb74246223e17defd925942a8a8f818f2d3f1c3da42f8777274b51f3","reviewRequired":true}'::jsonb
);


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
    'prod-169-image-001',
    'prod-169',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-169.jpg',
    'prod-169.jpg',
    'Motion Strength Training Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Training for health, strength, speed, and agility. For the instruction of amateurs and others (IA trainingforhealt00thor).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Training_for_health,_strength,_speed,_and_agility._For_the_instruction_of_amateurs_and_others_(IA_trainingforhealt00thor).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/be/Training_for_health%2C_strength%2C_speed%2C_and_agility._For_the_instruction_of_amateurs_and_others_%28IA_trainingforhealt00thor%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Thornton, John P","credit":"Internet Archive identifier: trainingforhealt00thor https://archive.org/download/trainingforhealt00thor/trainingforhealt00thor.pdf","sha256":"d155d7adf23999bfb43b127381bf0b43f45d5361c07807e42e45dc11544a4a19","reviewRequired":true}'::jsonb
);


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
    'prod-170-image-001',
    'prod-170',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-170.jpg',
    'prod-170.jpg',
    'Motion Core Workout Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Building the hard core of professional sailors the human way. (IA buildinghardcore19564mcdo).pdf","sourceUrl":"https://commons.wikimedia.org/wiki/File:Building_the_hard_core_of_professional_sailors_the_human_way._(IA_buildinghardcore19564mcdo).pdf","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/70/Building_the_hard_core_of_professional_sailors_the_human_way._%28IA_buildinghardcore19564mcdo%29.pdf?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"McDonald, Lucien B.","credit":"Internet Archive identifier: buildinghardcore19564mcdo https://archive.org/download/buildinghardcore19564mcdo/buildinghardcore19564mcdo.pdf","sha256":"e599c837deeee959ff87b9ecd56e85c712d40333b7b992246f3bdb86569b5d1a","reviewRequired":true}'::jsonb
);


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
    'prod-171-image-001',
    'prod-171',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-171.jpg',
    'prod-171.jpg',
    'Trail Urban Bicycle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Urban bicycle 02.JPG","sourceUrl":"https://commons.wikimedia.org/wiki/File:Urban_bicycle_02.JPG","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/19/Urban_bicycle_02.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"João Pimentel Ferreira","credit":"Own work","sha256":"4ae94f8bbbd639ae3cf2d1742c6412a6c394c72a206971bb14bb5e1e6456c9fe","reviewRequired":true}'::jsonb
);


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
    'prod-172-image-001',
    'prod-172',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-172.jpg',
    'prod-172.jpg',
    'Trail Mountain Bicycle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Mountain bicycle.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Mountain_bicycle.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f2/Mountain_bicycle.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"http://creativecommons.org/licenses/by-sa/3.0/","artist":"Redjar at English Wikipedia","credit":"Transferred from en.wikipedia to Commons by Bloody-libu using CommonsHelper.","sha256":"d6a56e537042818ec325075559caa3c222f6a0c29a3c47b526d6931065f13cb4","reviewRequired":true}'::jsonb
);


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
    'prod-173-image-001',
    'prod-173',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-173.jpg',
    'prod-173.jpg',
    'Trail Road Bicycle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Olympic Road Race Womens winners, London - July 2012.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Olympic_Road_Race_Womens_winners,_London_-_July_2012.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/eb/Olympic_Road_Race_Womens_winners%2C_London_-_July_2012.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/3.0","artist":"Diliff","credit":"Own work","sha256":"f21c4f70a629b368f93d36691a6d043b290d186f3de17d544c57ca5c31dcaf85","reviewRequired":true}'::jsonb
);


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
    'prod-174-image-001',
    'prod-174',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-174.jpg',
    'prod-174.jpg',
    'Trail Weekend Bicycle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Security guard writing up a bicycle for weekend parking. (14257217025).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Security_guard_writing_up_a_bicycle_for_weekend_parking._(14257217025).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e7/Security_guard_writing_up_a_bicycle_for_weekend_parking._%2814257217025%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Steven-L-Johnson","credit":"Security guard writing up a bicycle for weekend parking.","sha256":"c1622dd5c984268932e494b9de45c360a7a7da37022a67dd0be4dc969d54aa0a","reviewRequired":true}'::jsonb
);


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
    'prod-175-image-001',
    'prod-175',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-175.jpg',
    'prod-175.jpg',
    'Motion Sports Water Bottle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Wikipedia waterbottle and sports scarves 02.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wikipedia_waterbottle_and_sports_scarves_02.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f1/Wikipedia_waterbottle_and_sports_scarves_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Joe Sutherland","credit":"Own work","sha256":"63528d017826496cc79b93a6a00f1d274edc205a6a17152eb54c73f59c021a4a","reviewRequired":true}'::jsonb
);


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
    'prod-176-image-001',
    'prod-176',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-176.jpg',
    'prod-176.jpg',
    'Motion Insulated Gym Bottle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Wikipedia waterbottle and sports scarves 01.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Wikipedia_waterbottle_and_sports_scarves_01.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/28/Wikipedia_waterbottle_and_sports_scarves_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Joe Sutherland","credit":"Own work","sha256":"7a3a91da5932f849fc161122c8fb62af0844518dae26adfd198b4690ba554270","reviewRequired":true}'::jsonb
);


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
    'prod-177-image-001',
    'prod-177',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-177.jpg',
    'prod-177.jpg',
    'Motion Premium Training Bottle',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:US Navy 050526-N-7286M-027 Paul Smith and Ron Larsen secure a simulated leak on a chlorine bottle during a training exercise.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:US_Navy_050526-N-7286M-027_Paul_Smith_and_Ron_Larsen_secure_a_simulated_leak_on_a_chlorine_bottle_during_a_training_exercise.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/0d/US_Navy_050526-N-7286M-027_Paul_Smith_and_Ron_Larsen_secure_a_simulated_leak_on_a_chlorine_bottle_during_a_training_exercise.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"U.S. Navy photo by Photographer''s Mate 2nd Class Daniel R. Mennuto","credit":"This image was released by the United States Navy with the ID 050526-N-7286M-027 (next). This tag does not indicate the copyright status of the attached work. A normal copyright tag is still required. See Commons:Licensing. العربية ∙ বাংলা ∙ Bahasa Indonesia ∙ Bahaso Jambi ∙ Deutsch ∙ Deutsch (Sie-Form) ∙ English ∙ español ∙ euskara ∙ فارسی ∙ français ∙ italiano ∙ 日本語 ∙ 한국어 ∙ македонски ∙ മലയാളം ∙ Plattdüütsch ∙ Nederlands ∙ polski ∙ پښتو ∙ português ∙ русский ∙ slovenščina ∙ svenska ∙ Türkçe ∙ українська ∙ 简体中文 ∙ 繁體中文 ∙ +/−","sha256":"ee7c5395c0f45d5bbaf407f60be8f710d0b492873d9fc2981e8055f06a421ada","reviewRequired":true}'::jsonb
);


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
    'prod-178-image-001',
    'prod-178',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-178.jpg',
    'prod-178.jpg',
    'Carry Professional Laptop Backpack',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Laptop backpacks from Mr. DIY at Ayala Center Cebu (2025-02-24).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Laptop_backpacks_from_Mr._DIY_at_Ayala_Center_Cebu_(2025-02-24).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/7/78/Laptop_backpacks_from_Mr._DIY_at_Ayala_Center_Cebu_%282025-02-24%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Wide Awake!","credit":"Own work","sha256":"7ad8370305f984ccbf68a01fde0645dab5745aac6e6c1b63dacc51b97eadef84","reviewRequired":true}'::jsonb
);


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
    'prod-179-image-001',
    'prod-179',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-179.jpg',
    'prod-179.jpg',
    'Carry Urban Travel Backpack',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Backpacking in Grand Teton NP-NPS.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Backpacking_in_Grand_Teton_NP-NPS.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/20/Backpacking_in_Grand_Teton_NP-NPS.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"National Park Service","credit":"Archived source link","sha256":"a07e60f61a6457444429ec1117a35e3b0e6cbcdf0643e47ee04ba747de0f3fda","reviewRequired":true}'::jsonb
);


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
    'prod-180-image-001',
    'prod-180',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-180.jpg',
    'prod-180.jpg',
    'Carry Student Backpack',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Defense.gov News Photo 110520-N-QD416-443 - U.S. Navy Seaman Arianna Loaiza helps a student put on a donated backpack during a Continuing Promise 2011 community service event in Santa Rosa.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Defense.gov_News_Photo_110520-N-QD416-443_-_U.S._Navy_Seaman_Arianna_Loaiza_helps_a_student_put_on_a_donated_backpack_during_a_Continuing_Promise_2011_community_service_event_in_Santa_Rosa.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/c/c9/Defense.gov_News_Photo_110520-N-QD416-443_-_U.S._Navy_Seaman_Arianna_Loaiza_helps_a_student_put_on_a_donated_backpack_during_a_Continuing_Promise_2011_community_service_event_in_Santa_Rosa.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Petty Officer 1st Class Brian A. Goyak, U.S. Navy","credit":"www.defense.gov","sha256":"facd35e2e7480d872c34eb5db16affff2e0dcad2a0299dbd8e2f8e3198c9ccc4","reviewRequired":true}'::jsonb
);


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
    'prod-181-image-001',
    'prod-181',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-181.jpg',
    'prod-181.jpg',
    'Carry Compact Daypack',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"Dog daypack","sourceUrl":"https://www.flickr.com/photos/40883475@N00/5764833921","originalImageUrl":"https://live.staticflickr.com/2630/5764833921_1c4283df6f.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"Hanumann","credit":"\"Dog daypack\" by Hanumann is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"ae69a0d460e71c90371d797a4161550f950d23a97887ab1b5f98abe61b777245","reviewRequired":true}'::jsonb
);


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
    'prod-182-image-001',
    'prod-182',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-182.png',
    'prod-182.png',
    'Carry Adventure Backpack',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Ryan Wesley Routh''s Backpack And Rifle.png","sourceUrl":"https://commons.wikimedia.org/wiki/File:Ryan_Wesley_Routh%27s_Backpack_And_Rifle.png","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/26/Ryan_Wesley_Routh%27s_Backpack_And_Rifle.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Southern District Of Florida","credit":"https://www.washingtonpost.com/documents/e3acb7eb-24b1-4b87-88e6-1fa7e14dde83.pdf","sha256":"310449d533ab8ca140a8875940e2d6371d4352810768d121abe7b044c85829d3","reviewRequired":true}'::jsonb
);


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
    'prod-183-image-001',
    'prod-183',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-183.jpg',
    'prod-183.jpg',
    'Carry Premium Office Backpack',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Office Backpacks.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Office_Backpacks.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f4/Office_Backpacks.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Rohan Vuriti","credit":"Own work","sha256":"7ff059977456e9c0ff790f42018498ece899a83ad143fbf1a3b70ad9212e1cbd","reviewRequired":true}'::jsonb
);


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
    'prod-184-image-001',
    'prod-184',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-184.jpg',
    'prod-184.jpg',
    'Aura Classic Handbag',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Handbag (drawing).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Handbag_(drawing).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/b/b6/Handbag_%28drawing%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"David Ring","credit":"Drawing made by David Ring, commissioned by Europeana Fashion, scanned by team of MoMu – Fashion Museum Province of Antwerp. https://commons.wikimedia.org/wiki/Commons:Europeana_Fashion_-_MoMu_-_Thesaurus_drawings","sha256":"0d04bd7ba4e8ec9d9df2a38905b6ba7e74bef56c5f026c5438ba46d88e51e683","reviewRequired":true}'::jsonb
);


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
    'prod-185-image-001',
    'prod-185',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-185.jpg',
    'prod-185.jpg',
    'Aura Premium Shoulder Bag',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Tumi mens shoulder bag valentine.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Tumi_mens_shoulder_bag_valentine.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/8f/Tumi_mens_shoulder_bag_valentine.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Global X from CDG - SFO","credit":"My Valentine! Uploaded by Altair78","sha256":"1dc6cf3a82784165cc6c17cd22a8affd0fd9332eceafb29c05d1578878dfc5a3","reviewRequired":true}'::jsonb
);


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
    'prod-186-image-001',
    'prod-186',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-186.jpg',
    'prod-186.jpg',
    'Aura Everyday Tote Bag',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Tote bag-making 18.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Tote_bag-making_18.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/e4/Tote_bag-making_18.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Aminwa 21","credit":"Own work","sha256":"fa2cb71f0d9eb318658299646b81b22b7ea6cc6bd12c8076973ac2c269be2c1a","reviewRequired":true}'::jsonb
);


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
    'prod-187-image-001',
    'prod-187',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-187.jpg',
    'prod-187.jpg',
    'Aura Compact Crossbody Bag',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:HK TST 尖沙咀 Tsim Sha Tsui 廣東道 Canton Road shop Emporio Armani clothing store green crossbody bag October 2022 Px3.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:HK_TST_%E5%B0%96%E6%B2%99%E5%92%80_Tsim_Sha_Tsui_%E5%BB%A3%E6%9D%B1%E9%81%93_Canton_Road_shop_Emporio_Armani_clothing_store_green_crossbody_bag_October_2022_Px3.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/1/11/HK_TST_%E5%B0%96%E6%B2%99%E5%92%80_Tsim_Sha_Tsui_%E5%BB%A3%E6%9D%B1%E9%81%93_Canton_Road_shop_Emporio_Armani_clothing_store_green_crossbody_bag_October_2022_Px3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Fadchwizo Rodawomt","credit":"Own work","sha256":"287273f7fc21987b242ac59e482d9250a49bafc4a7324125bd8d74d8d0640432","reviewRequired":true}'::jsonb
);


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
    'prod-188-image-001',
    'prod-188',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-188.jpg',
    'prod-188.jpg',
    'Aura Signature Handbag',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Handbag at Nordstrom Rack - Santa Rosa - December 2022 - Sarah Stierch.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Handbag_at_Nordstrom_Rack_-_Santa_Rosa_-_December_2022_-_Sarah_Stierch.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/8f/Handbag_at_Nordstrom_Rack_-_Santa_Rosa_-_December_2022_-_Sarah_Stierch.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Missvain","credit":"Own work","sha256":"726f2213a2acd2f41a4dcc85b095d985f4e8918b82b6740df22d9f234dccb2af","reviewRequired":true}'::jsonb
);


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
    'prod-189-image-001',
    'prod-189',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-189.jpg',
    'prod-189.jpg',
    'Sol Aviator Sunglasses',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Aviator sunglasses 2.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Aviator_sunglasses_2.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/20/Aviator_sunglasses_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"Gohstyman","credit":"Own work","sha256":"5af19e4d95042197342f8bd3c8af56b299f0d93c3012bc01909b51e89cc142bb","reviewRequired":true}'::jsonb
);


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
    'prod-190-image-001',
    'prod-190',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-190.jpg',
    'prod-190.jpg',
    'Sol Retro Sunglasses',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:Jan 05 2011 -Day 065- \"Retro Sunglasses\" (5328176833).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Jan_05_2011_-Day_065-_%22Retro_Sunglasses%22_(5328176833).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/d/d6/Jan_05_2011_-Day_065-_%22Retro_Sunglasses%22_%285328176833%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"JamesInOregon","credit":"Jan 05 2011 [Day 065] \"Retro Sunglasses\"","sha256":"34da62ca1e89fe5d50f7356a9e0ffd2e1f8f7e51ab57be5ca37d964d08cf85e5","reviewRequired":true}'::jsonb
);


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
    'prod-191-image-001',
    'prod-191',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-191.jpg',
    'prod-191.jpg',
    'Sol Premium Polarized Eyewear',
    TRUE,
    0,
    '{"source":"Openverse","sourceTitle":"polarized Ray-Bans","sourceUrl":"https://www.flickr.com/photos/36770908@N08/4084404743","originalImageUrl":"https://live.staticflickr.com/2704/4084404743_377410d2cd_b.jpg","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0/","artist":"gfairchild","credit":"\"polarized Ray-Bans\" by gfairchild is licensed under CC BY 2.0. To view a copy of this license, visit https://creativecommons.org/licenses/by/2.0/.","sha256":"ce836f4ce4aadbc20ad4fa46e54da49568851c17d4cf030d91c0448664edb6dd","reviewRequired":true}'::jsonb
);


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
    'prod-192-image-001',
    'prod-192',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-192.jpg',
    'prod-192.jpg',
    'Sol Urban Sunglasses',
    TRUE,
    0,
    '{"source":null,"sourceTitle":"File:030621-Z-JY390-034 - ISTC Urban Sniper Course (Image 19 of 20).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:030621-Z-JY390-034_-_ISTC_Urban_Sniper_Course_(Image_19_of_20).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/8/85/030621-Z-JY390-034_-_ISTC_Urban_Sniper_Course_%28Image_19_of_20%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Sgt Patrik Orcutt","credit":"https://www.dvidshub.net/image/6713002/istc-urban-sniper-course","sha256":"1f029d8f00b705841bce142659e70b7baf5f272ef0280ef7ecf75746f0ec4e12","reviewRequired":true}'::jsonb
);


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
    'prod-193-image-001',
    'prod-193',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-193.jpg',
    'prod-193.jpg',
    'Carry Classic Wallet',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:WalletMpegMan.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:WalletMpegMan.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/3/3c/WalletMpegMan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 3.0","licenseUrl":"http://creativecommons.org/licenses/by-sa/3.0/","artist":"The original uploader was TheArmadillo at English Wikipedia.. Uploaded to Commons by Körnerbrötchen.","credit":"Transferred from en.wikipedia to Commons.","sha256":"fb5607669541a7b9cb596de3f82883fdabd85f8b1b02ff9de5b142a02d76d603","reviewRequired":true}'::jsonb
);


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
    'prod-194-image-001',
    'prod-194',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-194.jpg',
    'prod-194.jpg',
    'Carry Premium Slim Wallet',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Flap Boy Slim Wallet from JAIMIE JACOBS 03.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Flap_Boy_Slim_Wallet_from_JAIMIE_JACOBS_03.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/08/Flap_Boy_Slim_Wallet_from_JAIMIE_JACOBS_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 4.0","licenseUrl":"https://creativecommons.org/licenses/by/4.0","artist":"www.kartenetui.info","credit":"https://www.kartenetui.info/jamie-jacobs-flap-boy-slim-wallet-test/","sha256":"4ef9c87347b66478ddd4182043484eb38e9602a9d84aad070ac35d48e08efcee","reviewRequired":true}'::jsonb
);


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
    'prod-195-image-001',
    'prod-195',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-195.jpg',
    'prod-195.jpg',
    'Carry Everyday Card Holder',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Black vertical credit card holder with 10 pockets - Ah.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Black_vertical_credit_card_holder_with_10_pockets_-_Ah.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/0/07/Black_vertical_credit_card_holder_with_10_pockets_-_Ah.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"Fructibus","credit":"Own work","sha256":"252df91beb3daf65006ae4c5e8f1f5357bc1e7493757171f456cc63de04287b9","reviewRequired":true}'::jsonb
);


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
    'prod-196-image-001',
    'prod-196',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-196.jpg',
    'prod-196.jpg',
    'Aura Minimal Necklace',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Captured Pearls Necklace.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Captured_Pearls_Necklace.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/f/f8/Captured_Pearls_Necklace.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY 2.0","licenseUrl":"https://creativecommons.org/licenses/by/2.0","artist":"Ashley","credit":"Flickr: Captured Pearls Necklace","sha256":"a63a866aaf5bff5ee95847cc3c3912f24609376f4a42f912fdf030349ee86eaa","reviewRequired":true}'::jsonb
);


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
    'prod-197-image-001',
    'prod-197',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-197.jpg',
    'prod-197.jpg',
    'Aura Classic Bracelet',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Bracelet lions Louvre AO1463.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Bracelet_lions_Louvre_AO1463.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/2/22/Bracelet_lions_Louvre_AO1463.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"Jastrow","credit":"Own work","sha256":"22694224eb4094f616227f15d818fcb9ef6fdd9ce5f8e1ea4a78f96f0b0ba4e2","reviewRequired":true}'::jsonb
);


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
    'prod-198-image-001',
    'prod-198',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-198.jpg',
    'prod-198.jpg',
    'Aura Premium Jewellery Set',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:SILVER AND TURQUOISE JEWELLERY SET (Hunt Museum).jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:SILVER_AND_TURQUOISE_JEWELLERY_SET_(Hunt_Museum).jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/6/6d/SILVER_AND_TURQUOISE_JEWELLERY_SET_%28Hunt_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC0","licenseUrl":"http://creativecommons.org/publicdomain/zero/1.0/deed.en","artist":"{Artist / Designer /Maker :} unknown","credit":"Hunt museum.https://www.huntmuseum.com/collection/silver-and-turquoise-earring-1-of-a-pair/","sha256":"12af0674e6322a32fc8f2f40a492cdb3686abd1a769c2ded6dd99691130da934","reviewRequired":true}'::jsonb
);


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
    'prod-199-image-001',
    'prod-199',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-199.jpg',
    'prod-199.jpg',
    'Urban Classic Baseball Cap',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Baseball cap.jpg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Baseball_cap.jpg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/e/eb/Baseball_cap.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"Public domain","licenseUrl":"","artist":"TexasRebel","credit":"Own work","sha256":"6ee6fcd82a674a594479f02e54d3f61225c8bb1486257bf0b275130ae7ce14f0","reviewRequired":true}'::jsonb
);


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
    'prod-200-image-001',
    'prod-200',
    'https://qofphklwfjgyzduunmeg.supabase.co/storage/v1/object/public/product-images/prod-200.png',
    'prod-200.png',
    'Urban Premium Casual Cap',
    TRUE,
    0,
    '{"source":"Wikimedia Commons","sourceTitle":"File:Cartoon Woman Doing A Casual Talk For The Public.svg","sourceUrl":"https://commons.wikimedia.org/wiki/File:Cartoon_Woman_Doing_A_Casual_Talk_For_The_Public.svg","originalImageUrl":"https://upload.wikimedia.org/wikipedia/commons/9/9e/Cartoon_Woman_Doing_A_Casual_Talk_For_The_Public.svg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=original","license":"CC BY-SA 4.0","licenseUrl":"https://creativecommons.org/licenses/by-sa/4.0","artist":"Free Clip Art","credit":"Own work","sha256":"3094d4cfeed53613f0def8e67cfb241e9338483b35e442f1a7997024fbd1dde5","reviewRequired":true}'::jsonb
);


-- ============================================
-- PRODUCT VARIANT RECORDS
-- ============================================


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

    IF variant_count <> 0 THEN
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
