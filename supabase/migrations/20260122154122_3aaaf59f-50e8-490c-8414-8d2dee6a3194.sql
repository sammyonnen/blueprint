-- Fix security warnings: Update overly permissive RLS policies

-- 1. Fix update_updated_at_column function search_path
DROP FUNCTION IF EXISTS public.update_updated_at_column() CASCADE;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Re-create triggers with the fixed function
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ahj_records_updated_at BEFORE UPDATE ON public.ahj_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_project_payments_updated_at BEFORE UPDATE ON public.project_payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_email_templates_updated_at BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_service_cases_updated_at BEFORE UPDATE ON public.service_cases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 2. Fix project policies - remove overly permissive INSERT/UPDATE
DROP POLICY IF EXISTS "Authenticated users can create projects" ON public.projects;
DROP POLICY IF EXISTS "Authenticated users can update projects" ON public.projects;

CREATE POLICY "Sales and admins can create projects" ON public.projects 
  FOR INSERT TO authenticated 
  WITH CHECK (public.is_sales_or_admin() OR public.has_role(auth.uid(), 'customer_service'));

CREATE POLICY "Authorized users can update projects" ON public.projects 
  FOR UPDATE TO authenticated 
  USING (
    public.is_admin() 
    OR public.is_sales_or_admin() 
    OR public.has_role(auth.uid(), 'permitting')
    OR public.has_role(auth.uid(), 'field_ops')
    OR public.has_role(auth.uid(), 'funding')
    OR public.has_role(auth.uid(), 'customer_service')
  );

-- 3. Fix project_events policies - remove overly permissive INSERT/UPDATE
DROP POLICY IF EXISTS "Authenticated users can create events" ON public.project_events;
DROP POLICY IF EXISTS "Authenticated users can update events" ON public.project_events;

CREATE POLICY "Authorized users can create events" ON public.project_events 
  FOR INSERT TO authenticated 
  WITH CHECK (
    public.is_admin() 
    OR public.has_role(auth.uid(), 'field_ops')
    OR public.has_role(auth.uid(), 'customer_service')
    OR public.has_role(auth.uid(), 'permitting')
  );

CREATE POLICY "Authorized users can update events" ON public.project_events 
  FOR UPDATE TO authenticated 
  USING (
    public.is_admin() 
    OR public.has_role(auth.uid(), 'field_ops')
    OR public.has_role(auth.uid(), 'customer_service')
    OR public.has_role(auth.uid(), 'permitting')
    OR created_by_id = auth.uid()
  );