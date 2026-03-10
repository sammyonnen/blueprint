
-- The activities table has ONLY restrictive policies, meaning no access is possible.
-- We need to add permissive base policies first, then restrictive ones layer on top.

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Authenticated users can view activities" ON public.activities;
DROP POLICY IF EXISTS "Authenticated users can create activities" ON public.activities;
DROP POLICY IF EXISTS "Users can update own activities" ON public.activities;
DROP POLICY IF EXISTS "Admins can delete activities" ON public.activities;

-- Recreate as PERMISSIVE
CREATE POLICY "Authenticated users can view activities"
ON public.activities FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can create activities"
ON public.activities FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "Users can update own activities"
ON public.activities FOR UPDATE TO authenticated
USING ((user_id = auth.uid()) OR is_admin());

CREATE POLICY "Admins can delete activities"
ON public.activities FOR DELETE TO authenticated
USING (is_admin());
