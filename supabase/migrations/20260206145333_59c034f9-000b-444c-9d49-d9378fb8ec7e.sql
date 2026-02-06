
-- Add design approval columns to projects
ALTER TABLE public.projects 
  ADD COLUMN IF NOT EXISTS design_approval_status text DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS design_rejection_reason text;

-- Allow customers to update design approval fields on their own projects
CREATE POLICY "Customers can update design approval on own projects"
ON public.projects
FOR UPDATE
USING (
  is_customer() 
  AND customer_id IN (SELECT get_customer_ids_for_auth_user())
)
WITH CHECK (
  is_customer() 
  AND customer_id IN (SELECT get_customer_ids_for_auth_user())
);
