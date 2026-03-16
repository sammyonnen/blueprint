
-- Create storage bucket for activity attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('activity-attachments', 'activity-attachments', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload
CREATE POLICY "Authenticated users can upload activity attachments"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'activity-attachments');

-- Allow public read access (images displayed in feed)
CREATE POLICY "Public can view activity attachments"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'activity-attachments');
