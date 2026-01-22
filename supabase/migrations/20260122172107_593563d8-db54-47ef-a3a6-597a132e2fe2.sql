-- Create access_requests table for users requesting access
CREATE TABLE public.access_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  office TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

-- Anyone can insert a request (public access for signup)
CREATE POLICY "Anyone can create access requests"
ON public.access_requests
FOR INSERT
WITH CHECK (true);

-- Only admins can view and manage requests
CREATE POLICY "Admins can view access requests"
ON public.access_requests
FOR SELECT
USING (is_admin());

CREATE POLICY "Admins can update access requests"
ON public.access_requests
FOR UPDATE
USING (is_admin());

CREATE POLICY "Admins can delete access requests"
ON public.access_requests
FOR DELETE
USING (is_admin());

-- Create role_permissions table for editable page access per role
CREATE TABLE public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL,
  page_key TEXT NOT NULL,
  can_access BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(role, page_key)
);

-- Enable RLS
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can view permissions
CREATE POLICY "Authenticated users can view role permissions"
ON public.role_permissions
FOR SELECT
USING (true);

-- Only admins can manage permissions
CREATE POLICY "Admins can manage role permissions"
ON public.role_permissions
FOR ALL
USING (is_admin())
WITH CHECK (is_admin());

-- Insert default permissions for each role
INSERT INTO public.role_permissions (role, page_key, can_access) VALUES
-- Admin has access to all
('admin', 'dashboard', true),
('admin', 'sales', true),
('admin', 'customer_service', true),
('admin', 'permitting', true),
('admin', 'installs', true),
('admin', 'funding', true),
('admin', 'accounting', true),
('admin', 'subcontractors', true),
('admin', 'admin', true),
-- Sales Rep only has sales
('sales_rep', 'dashboard', false),
('sales_rep', 'sales', true),
('sales_rep', 'customer_service', false),
('sales_rep', 'permitting', false),
('sales_rep', 'installs', false),
('sales_rep', 'funding', false),
('sales_rep', 'accounting', false),
('sales_rep', 'subcontractors', false),
('sales_rep', 'admin', false),
-- Sales Admin
('sales_admin', 'dashboard', true),
('sales_admin', 'sales', true),
('sales_admin', 'customer_service', false),
('sales_admin', 'permitting', false),
('sales_admin', 'installs', false),
('sales_admin', 'funding', false),
('sales_admin', 'accounting', false),
('sales_admin', 'subcontractors', false),
('sales_admin', 'admin', false),
-- Customer Service
('customer_service', 'dashboard', true),
('customer_service', 'sales', false),
('customer_service', 'customer_service', true),
('customer_service', 'permitting', false),
('customer_service', 'installs', true),
('customer_service', 'funding', false),
('customer_service', 'accounting', false),
('customer_service', 'subcontractors', false),
('customer_service', 'admin', false),
-- Permitting
('permitting', 'dashboard', true),
('permitting', 'sales', false),
('permitting', 'customer_service', false),
('permitting', 'permitting', true),
('permitting', 'installs', false),
('permitting', 'funding', false),
('permitting', 'accounting', false),
('permitting', 'subcontractors', false),
('permitting', 'admin', false),
-- Field Ops
('field_ops', 'dashboard', true),
('field_ops', 'sales', false),
('field_ops', 'customer_service', false),
('field_ops', 'permitting', false),
('field_ops', 'installs', true),
('field_ops', 'funding', false),
('field_ops', 'accounting', false),
('field_ops', 'subcontractors', true),
('field_ops', 'admin', false),
-- Funding
('funding', 'dashboard', true),
('funding', 'sales', false),
('funding', 'customer_service', false),
('funding', 'permitting', false),
('funding', 'installs', false),
('funding', 'funding', true),
('funding', 'accounting', false),
('funding', 'subcontractors', false),
('funding', 'admin', false),
-- Subcontractor
('subcontractor', 'dashboard', false),
('subcontractor', 'sales', false),
('subcontractor', 'customer_service', false),
('subcontractor', 'permitting', false),
('subcontractor', 'installs', true),
('subcontractor', 'funding', false),
('subcontractor', 'accounting', false),
('subcontractor', 'subcontractors', false),
('subcontractor', 'admin', false),
-- Accounting
('accounting', 'dashboard', true),
('accounting', 'sales', false),
('accounting', 'customer_service', false),
('accounting', 'permitting', false),
('accounting', 'installs', false),
('accounting', 'funding', true),
('accounting', 'accounting', true),
('accounting', 'subcontractors', false),
('accounting', 'admin', false);