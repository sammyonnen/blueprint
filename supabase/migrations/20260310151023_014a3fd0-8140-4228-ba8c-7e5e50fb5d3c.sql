
-- Drop the old restrictive INSERT policy
DROP POLICY IF EXISTS "Admins can upload design documents" ON storage.objects;

-- Create new policy allowing all authenticated users to upload
CREATE POLICY "Authenticated users can upload design documents"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'design-documents'
  AND auth.uid() IS NOT NULL
);

-- Also update the UPDATE policy to allow all authenticated users
DROP POLICY IF EXISTS "Auth roles can update design documents" ON storage.objects;
CREATE POLICY "Authenticated users can update design documents"
ON storage.objects FOR UPDATE
USING (
  bucket_id = 'design-documents'
  AND auth.uid() IS NOT NULL
);
