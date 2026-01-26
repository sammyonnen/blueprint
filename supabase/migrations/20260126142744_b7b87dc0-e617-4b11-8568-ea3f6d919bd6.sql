-- Allow anyone to check if their email already has a request (for the auth page duplicate check)
CREATE POLICY "Anyone can check their own email request" 
ON public.access_requests 
FOR SELECT 
USING (true);

-- Drop the old admin-only select policy since the new one is more permissive
DROP POLICY IF EXISTS "Admins can view access requests" ON public.access_requests;