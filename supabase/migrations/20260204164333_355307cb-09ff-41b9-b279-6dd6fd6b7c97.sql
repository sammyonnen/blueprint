-- Allow admins to update any profile
CREATE POLICY "Admins can update profiles"
ON public.profiles
FOR UPDATE
USING (is_admin())
WITH CHECK (is_admin());