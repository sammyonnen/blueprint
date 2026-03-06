
CREATE POLICY "Authorized users can update design documents"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'design-documents'
    AND (
      is_admin()
      OR has_role(auth.uid(), 'customer_service'::app_role)
      OR has_role(auth.uid(), 'field_ops'::app_role)
      OR has_role(auth.uid(), 'permitting'::app_role)
    )
  );
