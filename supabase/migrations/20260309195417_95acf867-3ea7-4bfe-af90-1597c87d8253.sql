
-- Drop the existing restrictive INSERT policy
DROP POLICY IF EXISTS "Authenticated users can create activities" ON public.activities;

-- Create a permissive INSERT policy so authenticated users can actually insert
CREATE POLICY "Authenticated users can create activities"
ON public.activities
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());
