
-- Drop the existing update policy for customers
DROP POLICY IF EXISTS "Sales and admins can update customers" ON public.customers;

-- Recreate with setter access to all leads (is_lead = true)
CREATE POLICY "Sales and admins can update customers"
ON public.customers
FOR UPDATE
TO authenticated
USING (
  is_sales_or_admin() 
  OR has_role(auth.uid(), 'customer_service'::app_role) 
  OR is_admin() 
  OR (has_role(auth.uid(), 'setter'::app_role) AND is_lead = true)
);
