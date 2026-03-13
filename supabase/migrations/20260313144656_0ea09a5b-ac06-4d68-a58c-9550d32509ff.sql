
ALTER TABLE public.projects 
  ADD COLUMN IF NOT EXISTS battery_count integer,
  ADD COLUMN IF NOT EXISTS battery_type text,
  ADD COLUMN IF NOT EXISTS roof_material text;
