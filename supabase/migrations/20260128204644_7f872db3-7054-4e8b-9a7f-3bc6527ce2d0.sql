-- Add address fields to projects table for project-level addresses
ALTER TABLE public.projects
ADD COLUMN IF NOT EXISTS address text,
ADD COLUMN IF NOT EXISTS city text,
ADD COLUMN IF NOT EXISTS state text,
ADD COLUMN IF NOT EXISTS zip text;

-- Copy existing customer addresses to projects as initial values
UPDATE public.projects p
SET 
  address = c.address,
  city = c.city,
  state = c.state,
  zip = c.zip
FROM public.customers c
WHERE p.customer_id = c.id
AND p.address IS NULL;