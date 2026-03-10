
-- Drop existing restrictive INSERT policies
DROP POLICY IF EXISTS "Internal users can create messages" ON public.project_messages;
DROP POLICY IF EXISTS "Subcontractors can create messages on assigned projects" ON public.project_messages;

-- Recreate as PERMISSIVE
CREATE POLICY "Internal users can create messages"
ON public.project_messages FOR INSERT TO authenticated
WITH CHECK ((auth.uid() IS NOT NULL) AND (author_id = auth.uid()));

CREATE POLICY "Subcontractors can create messages on assigned projects"
ON public.project_messages FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'subcontractor'::app_role) 
  AND (author_id = auth.uid()) 
  AND (author_type = 'subcontractor'::text) 
  AND (EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_messages.project_id 
    AND p.assigned_subcontractor_id = (
      SELECT profiles.subcontractor_company_id FROM profiles WHERE profiles.id = auth.uid()
    )
  ))
);

-- Also fix SELECT and DELETE to be permissive
DROP POLICY IF EXISTS "Internal users can view all messages" ON public.project_messages;
DROP POLICY IF EXISTS "Admins can delete messages" ON public.project_messages;

CREATE POLICY "Internal users can view all messages"
ON public.project_messages FOR SELECT TO authenticated
USING (
  (NOT has_role(auth.uid(), 'subcontractor'::app_role)) 
  OR (
    has_role(auth.uid(), 'subcontractor'::app_role) 
    AND is_visible_to_subcontractor = true 
    AND EXISTS (
      SELECT 1 FROM projects p
      WHERE p.id = project_messages.project_id 
      AND p.assigned_subcontractor_id = (
        SELECT profiles.subcontractor_company_id FROM profiles WHERE profiles.id = auth.uid()
      )
    )
  )
);

CREATE POLICY "Admins can delete messages"
ON public.project_messages FOR DELETE TO authenticated
USING (is_admin());
