
-- Create checkout-uploads storage bucket (public so Zapier can download)
INSERT INTO storage.buckets (id, name, public)
VALUES ('checkout-uploads', 'checkout-uploads', true);

-- Allow authenticated users to upload files
CREATE POLICY "Authenticated users can upload checkout files"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'checkout-uploads' AND auth.uid() IS NOT NULL);

-- Allow public read access so Zapier can download
CREATE POLICY "Public read access for checkout uploads"
ON storage.objects
FOR SELECT
USING (bucket_id = 'checkout-uploads');

-- Allow authenticated users to update their uploads
CREATE POLICY "Authenticated users can update checkout files"
ON storage.objects
FOR UPDATE
USING (bucket_id = 'checkout-uploads' AND auth.uid() IS NOT NULL);
