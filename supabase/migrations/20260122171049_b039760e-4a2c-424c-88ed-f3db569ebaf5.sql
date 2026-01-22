-- Add lead_status column to customers table
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS lead_status text DEFAULT 'Scheduled';

-- Add is_lead column to track if customer is still a lead
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS is_lead boolean DEFAULT true;

-- Create integrations table for storing integration configs
CREATE TABLE IF NOT EXISTS public.integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL,
  config jsonb DEFAULT '{}'::jsonb,
  is_active boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS on integrations
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- Only admins can manage integrations
CREATE POLICY "Admins can manage integrations" ON public.integrations
FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Anyone authenticated can view integrations
CREATE POLICY "Authenticated can view integrations" ON public.integrations
FOR SELECT USING (true);

-- Add trigger for updated_at on integrations
CREATE TRIGGER update_integrations_updated_at
BEFORE UPDATE ON public.integrations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();