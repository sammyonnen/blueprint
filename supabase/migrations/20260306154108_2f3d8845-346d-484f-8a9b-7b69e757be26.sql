-- Add slug and public_token columns to subcontractors
ALTER TABLE public.subcontractors
  ADD COLUMN IF NOT EXISTS slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS public_token text UNIQUE;

-- Generate slugs from existing company names
UPDATE public.subcontractors
SET slug = lower(regexp_replace(regexp_replace(company_name, '[^a-zA-Z0-9 ]', '', 'g'), '\s+', '-', 'g'))
WHERE slug IS NULL;

-- Generate secure public tokens for existing records
UPDATE public.subcontractors
SET public_token = encode(extensions.gen_random_bytes(24), 'hex')
WHERE public_token IS NULL;

-- Make slug NOT NULL after populating
ALTER TABLE public.subcontractors ALTER COLUMN slug SET NOT NULL;
ALTER TABLE public.subcontractors ALTER COLUMN public_token SET NOT NULL;

-- Add defaults for new records
ALTER TABLE public.subcontractors ALTER COLUMN public_token SET DEFAULT encode(extensions.gen_random_bytes(24), 'hex');