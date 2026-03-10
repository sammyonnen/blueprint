DROP POLICY "Authenticated users can upload checkout files" ON storage.objects;
CREATE POLICY "Anyone can upload checkout files" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'checkout-uploads');
DROP POLICY "Authenticated users can update checkout files" ON storage.objects;
CREATE POLICY "Anyone can update checkout files" ON storage.objects FOR UPDATE USING (bucket_id = 'checkout-uploads');