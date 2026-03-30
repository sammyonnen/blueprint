
CREATE TABLE public.signature_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subcontractor_id UUID NOT NULL REFERENCES public.subcontractors(id) ON DELETE CASCADE,
  company_name TEXT,
  contact_name TEXT,
  signer_name TEXT NOT NULL,
  signer_title TEXT NOT NULL,
  signer_entity_type TEXT NOT NULL,
  signer_email TEXT,
  consent_timestamp TIMESTAMPTZ NOT NULL,
  consent_ip TEXT,
  signing_timestamp TIMESTAMPTZ NOT NULL,
  signing_ip TEXT,
  document_title TEXT NOT NULL DEFAULT 'Valoa Solar Master Subcontractor Agreement',
  document_version TEXT,
  document_hash TEXT NOT NULL,
  pdf_flattened BOOLEAN NOT NULL DEFAULT true,
  pre_populated_fields JSONB,
  signed_pdf_path TEXT,
  original_pdf_path TEXT,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.signature_certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage signature certificates"
  ON public.signature_certificates FOR ALL
  TO authenticated
  USING (public.is_admin());

CREATE POLICY "Subcontractors can view own certificates"
  ON public.signature_certificates FOR SELECT
  TO authenticated
  USING (subcontractor_id = public.get_user_subcontractor_company_id());
