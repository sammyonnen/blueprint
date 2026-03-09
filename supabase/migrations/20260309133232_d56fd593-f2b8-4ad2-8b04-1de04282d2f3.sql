
-- Allow setters to insert customers (leads)
DROP POLICY IF EXISTS "Sales and admins can create customers" ON public.customers;
CREATE POLICY "Sales and admins can create customers"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (
    is_sales_or_admin() 
    OR has_role(auth.uid(), 'customer_service'::app_role)
    OR has_role(auth.uid(), 'setter'::app_role)
  );

-- Allow setters/reps to update their own leads
DROP POLICY IF EXISTS "Sales and admins can update customers" ON public.customers;
CREATE POLICY "Sales and admins can update customers"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (
    is_sales_or_admin() 
    OR has_role(auth.uid(), 'customer_service'::app_role) 
    OR is_admin()
    OR (has_role(auth.uid(), 'setter'::app_role) AND setter_id = auth.uid())
  );

-- Allow setters/reps to delete their own leads
DROP POLICY IF EXISTS "Admins can delete customers" ON public.customers;
CREATE POLICY "Admins and creators can delete customers"
  ON public.customers FOR DELETE
  TO authenticated
  USING (
    is_admin() 
    OR (setter_id = auth.uid() AND is_lead = true)
  );
