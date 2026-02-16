
-- Create rep_manager_assignments table
CREATE TABLE IF NOT EXISTS public.rep_manager_assignments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rep_email text NOT NULL,
  manager_email text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT unique_rep_manager UNIQUE (rep_email, manager_email)
);

ALTER TABLE public.rep_manager_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage assignments"
  ON public.rep_manager_assignments
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Authenticated can view assignments"
  ON public.rep_manager_assignments
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Create appointment_reassignment_log table
CREATE TABLE IF NOT EXISTS public.appointment_reassignment_log (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  appointment_id uuid NOT NULL,
  from_rep_email text,
  to_rep_email text NOT NULL,
  reassigned_by uuid NOT NULL,
  reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.appointment_reassignment_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view reassignment logs"
  ON public.appointment_reassignment_log
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated can create reassignment logs"
  ON public.appointment_reassignment_log
  FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- Helper function
CREATE OR REPLACE FUNCTION public.is_sales_rep_manager()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role::text = 'sales_rep_manager'
  )
$$;

-- Add default role_permissions
INSERT INTO public.role_permissions (role, page_key, can_access)
VALUES 
  ('sales_rep_manager', 'sales_rep_portal', true),
  ('sales_rep_manager', 'sales', false),
  ('sales_rep_manager', 'marketing', false),
  ('sales_rep_manager', 'cx', false),
  ('sales_rep_manager', 'permitting', false),
  ('sales_rep_manager', 'installs', false),
  ('sales_rep_manager', 'accounting', false),
  ('sales_rep_manager', 'funding', false),
  ('sales_rep_manager', 'admin', false),
  ('sales_rep_manager', 'calendar', false),
  ('sales_rep_manager', 'subcontractors', false),
  ('sales_rep_manager', 'customer_portal', false)
ON CONFLICT DO NOTHING;
