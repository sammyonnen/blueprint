-- Add columns to appointments table to support Monday.com data
ALTER TABLE public.appointments 
ADD COLUMN IF NOT EXISTS monday_item_id text UNIQUE,
ADD COLUMN IF NOT EXISTS monday_board_id text,
ADD COLUMN IF NOT EXISTS lead_source text,
ADD COLUMN IF NOT EXISTS assigned_rep text,
ADD COLUMN IF NOT EXISTS location text,
ADD COLUMN IF NOT EXISTS call_center_notes text,
ADD COLUMN IF NOT EXISTS rep_notes text,
ADD COLUMN IF NOT EXISTS language text,
ADD COLUMN IF NOT EXISTS raw_monday jsonb;

-- Create index on monday_item_id for upserts
CREATE INDEX IF NOT EXISTS idx_appointments_monday_item_id ON public.appointments(monday_item_id);

-- Add marketing to role_permissions for each role
INSERT INTO public.role_permissions (role, page_key, can_access)
SELECT role, 'marketing', true
FROM (VALUES 
  ('admin'), ('sales_rep'), ('sales_admin'), ('customer_service'), 
  ('permitting'), ('field_ops'), ('funding'), ('subcontractor'), ('accounting')
) AS roles(role)
ON CONFLICT DO NOTHING;