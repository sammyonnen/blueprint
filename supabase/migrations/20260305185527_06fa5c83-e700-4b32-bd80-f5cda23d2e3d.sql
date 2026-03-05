-- Add 'setter' to the app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'setter';

-- Add setter_id column to customers table for setter assignment
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS setter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add index for setter queries
CREATE INDEX IF NOT EXISTS idx_customers_setter_id ON public.customers(setter_id);
