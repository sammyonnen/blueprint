
DROP POLICY "Admins can upload design documents" ON storage.objects;
CREATE POLICY "Authorized users can upload design documents"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'design-documents'
    AND (
      is_admin()
      OR has_role(auth.uid(), 'customer_service'::app_role)
      OR has_role(auth.uid(), 'field_ops'::app_role)
      OR has_role(auth.uid(), 'permitting'::app_role)
    )
  );

DROP POLICY "Admins can delete design documents" ON storage.objects;
CREATE POLICY "Authorized users can delete design documents"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'design-documents'
    AND (
      is_admin()
      OR has_role(auth.uid(), 'customer_service'::app_role)
      OR has_role(auth.uid(), 'field_ops'::app_role)
      OR has_role(auth.uid(), 'permitting'::app_role)
    )
  );
