-- AutoHeal AI - Initial category seed

BEGIN;

INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('electronics', 'Electronics', 'electronics', 'Discover smart devices and everyday technology.', NULL, 'phone-portrait-outline', 1, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');
INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('fashion', 'Fashion', 'fashion', 'Explore clothing, footwear and everyday style.', NULL, 'shirt-outline', 2, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');
INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('home-living', 'Home & Living', 'home-living', 'Essentials for a comfortable and modern home.', NULL, 'home-outline', 3, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');
INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('beauty', 'Beauty', 'beauty', 'Personal care, skincare and beauty essentials.', NULL, 'sparkles-outline', 4, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');
INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('sports-fitness', 'Sports & Fitness', 'sports-fitness', 'Equipment and essentials for an active lifestyle.', NULL, 'fitness-outline', 5, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');
INSERT INTO public.categories (id, name, slug, description, image_url, icon, display_order, is_active, created_at, updated_at) VALUES ('accessories', 'Accessories', 'accessories', 'Discover accessories for everyday life.', NULL, 'watch-outline', 6, true, '2026-12-04 15:14:13.923664+00', '2026-12-04 15:14:13.923664+00');

COMMIT;
