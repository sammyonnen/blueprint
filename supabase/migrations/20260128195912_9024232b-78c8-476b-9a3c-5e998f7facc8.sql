-- Drop the restrictive check constraints and recreate with case-insensitive matching
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_type_check;
ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS projects_finance_type_check;

-- Add more flexible constraints that accept any case
ALTER TABLE public.projects ADD CONSTRAINT projects_type_check 
  CHECK (lower(type) = ANY (ARRAY['valoa', 'subcontract', 'service']));

ALTER TABLE public.projects ADD CONSTRAINT projects_finance_type_check 
  CHECK (lower(finance_type) = ANY (ARRAY['lightreach', 'enfin', 'cash']));