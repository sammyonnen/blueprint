-- Add lead_source column to monday_appointments
ALTER TABLE public.monday_appointments ADD COLUMN IF NOT EXISTS lead_source text;

-- Set all existing appointments to IMPACC
UPDATE public.monday_appointments SET lead_source = 'IMPACC' WHERE lead_source IS NULL;