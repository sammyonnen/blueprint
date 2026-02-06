
-- Create a security definer function to get customer IDs for the current user
-- This breaks the RLS recursion cycle between customers and projects
CREATE OR REPLACE FUNCTION public.get_customer_ids_for_auth_user()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.customers WHERE auth_user_id = auth.uid()
$$;

-- Create a security definer function to check if a project belongs to a subcontractor
CREATE OR REPLACE FUNCTION public.get_customer_ids_for_subcontractor()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.customer_id FROM public.projects p
  WHERE p.assigned_subcontractor_id = public.get_user_subcontractor_company_id()
$$;

-- Drop the problematic policies on customers
DROP POLICY IF EXISTS "Customers can only view own record" ON public.customers;
DROP POLICY IF EXISTS "Subcontractors can view customers of assigned projects" ON public.customers;

-- Recreate without cross-table references that cause recursion
CREATE POLICY "Customers can only view own record"
ON public.customers
FOR SELECT
USING (
  (NOT is_customer()) OR (is_customer() AND auth_user_id = auth.uid())
);

CREATE POLICY "Subcontractors can view customers of assigned projects"
ON public.customers
FOR SELECT
USING (
  (NOT is_subcontractor()) OR (is_subcontractor() AND id IN (SELECT public.get_customer_ids_for_subcontractor()))
);

-- Fix projects table: "Customers can only view own projects" references customers table
DROP POLICY IF EXISTS "Customers can only view own projects" ON public.projects;

CREATE POLICY "Customers can only view own projects"
ON public.projects
FOR SELECT
USING (
  (NOT is_customer()) OR (is_customer() AND customer_id IN (SELECT public.get_customer_ids_for_auth_user()))
);

-- Fix project_events: "Customers can view own project events" also references customers
DROP POLICY IF EXISTS "Customers can view own project events" ON public.project_events;

CREATE POLICY "Customers can view own project events"
ON public.project_events
FOR SELECT
USING (
  (NOT is_customer()) OR (is_customer() AND project_id IN (
    SELECT p.id FROM public.projects p
    WHERE p.customer_id IN (SELECT public.get_customer_ids_for_auth_user())
  ))
);

-- Fix service_requests policies that reference customers table
DROP POLICY IF EXISTS "Customers can create service requests" ON public.service_requests;
DROP POLICY IF EXISTS "Customers can view own service requests" ON public.service_requests;

CREATE POLICY "Customers can create service requests"
ON public.service_requests
FOR INSERT
WITH CHECK (
  is_customer() AND customer_id IN (SELECT public.get_customer_ids_for_auth_user())
);

CREATE POLICY "Customers can view own service requests"
ON public.service_requests
FOR SELECT
USING (
  is_customer() AND customer_id IN (SELECT public.get_customer_ids_for_auth_user())
);

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
