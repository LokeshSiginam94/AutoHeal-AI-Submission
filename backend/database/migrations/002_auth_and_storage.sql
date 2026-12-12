-- ============================================================
-- AUTOHEAL AI 3.0
-- Migration 002: Authentication and Product Storage
-- ============================================================
-- Run only after 001_initial_schema.sql.
-- Intended for a fresh, dedicated Supabase project.
-- ============================================================

BEGIN;

-- 1. Validate required application functions.

DO $$
BEGIN
    IF to_regprocedure('public.handle_new_user()') IS NULL THEN
        RAISE EXCEPTION 'Missing handle_new_user function';
    END IF;

    IF to_regprocedure('public.sync_profile_email()') IS NULL THEN
        RAISE EXCEPTION 'Missing sync_profile_email function';
    END IF;

    IF to_regclass('public.profiles') IS NULL THEN
        RAISE EXCEPTION 'Missing profiles table';
    END IF;
END;
$$;

-- 2. Automatically create customer profiles.

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

-- 3. Synchronize profile email changes.

CREATE TRIGGER on_auth_user_email_updated
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
WHEN (
    OLD.email::text IS DISTINCT FROM NEW.email::text
)
EXECUTE FUNCTION public.sync_profile_email();

-- 4. Create the public product image bucket.

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'product-images',
    'product-images',
    true,
    5242880,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp'
    ]::text[]
);

-- 5. Validate the storage configuration.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM storage.buckets
        WHERE id = 'product-images'
          AND public = true
          AND file_size_limit = 5242880
    ) THEN
        RAISE EXCEPTION 'Product storage setup failed';
    END IF;
END;
$$;

COMMIT;

-- ============================================================
-- Installation summary
-- ============================================================

SELECT
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
FROM storage.buckets
WHERE id = 'product-images';