-- Create sales_reps table for internal and external sales representatives
CREATE TABLE public.sales_reps (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  rep_type TEXT NOT NULL DEFAULT 'internal' CHECK (rep_type IN ('internal', 'external')),
  redline NUMERIC,
  market TEXT,
  documentation_url TEXT,
  sales_org_id UUID,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create sales_orgs table for sales organizations/companies
CREATE TABLE public.sales_orgs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  manager_name TEXT,
  manager_email TEXT,
  manager_phone TEXT,
  redline NUMERIC,
  market TEXT,
  documentation_url TEXT,
  payment_schedule TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add foreign key from sales_reps to sales_orgs
ALTER TABLE public.sales_reps 
ADD CONSTRAINT sales_reps_sales_org_id_fkey 
FOREIGN KEY (sales_org_id) REFERENCES public.sales_orgs(id) ON DELETE SET NULL;

-- Enable RLS
ALTER TABLE public.sales_reps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orgs ENABLE ROW LEVEL SECURITY;

-- RLS policies for sales_reps
CREATE POLICY "Authenticated users can view sales reps" 
ON public.sales_reps 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can manage sales reps" 
ON public.sales_reps 
FOR ALL 
USING (is_admin()) 
WITH CHECK (is_admin());

-- RLS policies for sales_orgs
CREATE POLICY "Authenticated users can view sales orgs" 
ON public.sales_orgs 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can manage sales orgs" 
ON public.sales_orgs 
FOR ALL 
USING (is_admin()) 
WITH CHECK (is_admin());

-- Create updated_at triggers
CREATE TRIGGER update_sales_reps_updated_at
BEFORE UPDATE ON public.sales_reps
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_sales_orgs_updated_at
BEFORE UPDATE ON public.sales_orgs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();