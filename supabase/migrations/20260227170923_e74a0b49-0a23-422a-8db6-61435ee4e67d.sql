
-- Update the management policy to include field_ops
DROP POLICY IF EXISTS "Customer service and admins can manage cases" ON public.service_cases;
CREATE POLICY "Admin/CX/FieldOps can manage service cases"
  ON public.service_cases FOR ALL
  USING (
    public.is_admin() OR 
    public.has_role(auth.uid(), 'customer_service'::app_role) OR
    public.has_role(auth.uid(), 'field_ops'::app_role)
  )
  WITH CHECK (
    public.is_admin() OR 
    public.has_role(auth.uid(), 'customer_service'::app_role) OR
    public.has_role(auth.uid(), 'field_ops'::app_role)
  );
