-- Drop the restrictive office check constraint on customers
ALTER TABLE public.customers DROP CONSTRAINT IF EXISTS customers_office_check;

-- Drop the email_or_phone_required constraint to allow imports without both
ALTER TABLE public.customers DROP CONSTRAINT IF EXISTS email_or_phone_required;

-- Add columns to projects table if they don't exist to match CSV structure
-- Keep: opensolar_url (already exists as opensolar_url), customer_id, install_status (as install_milestone), permitting_status (as permitting_milestone), funding_milestone

-- Add new columns from CSV that don't exist
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS lead_source text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS system_offset numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS panel_count integer;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS inverter_count integer;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS tpo_rate numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS panel_name text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS inverter_name text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS lender text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS term integer;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS tpo_escalator numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS monthly_payment_initial numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS monthly_payment_adjusted numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS system_cost_base numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS system_cost_base_adders numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS system_cost_base_gross numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS cost_ppw_net numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS cost_ppw_full numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS cost_ppw_gross numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS cost_ppw_base numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS utility_bill_pre numeric;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS utility_company_name text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS project_type text;

-- Add lat/lng to customers for mapping
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS lat numeric;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS lng numeric;