
-- Add onboarding fields to subcontractors table

-- Basic Info (some already exist: company_name, contact_name, phone, email, service_area)
ALTER TABLE public.subcontractors
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS ein_tax_id text,
  ADD COLUMN IF NOT EXISTS license_numbers text,
  ADD COLUMN IF NOT EXISTS crew_size integer,

  -- Insurance
  ADD COLUMN IF NOT EXISTS general_liability_url text,
  ADD COLUMN IF NOT EXISTS workers_comp_url text,
  ADD COLUMN IF NOT EXISTS auto_insurance_url text,
  ADD COLUMN IF NOT EXISTS general_liability_exp date,
  ADD COLUMN IF NOT EXISTS workers_comp_exp date,
  ADD COLUMN IF NOT EXISTS auto_insurance_exp date,
  ADD COLUMN IF NOT EXISTS insurance_verified boolean DEFAULT false,

  -- Contract
  ADD COLUMN IF NOT EXISTS contract_status text DEFAULT 'Not Sent',
  ADD COLUMN IF NOT EXISTS contract_file_url text,
  ADD COLUMN IF NOT EXISTS signed_contract_url text,
  ADD COLUMN IF NOT EXISTS contract_notes text,

  -- Payment
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS ach_routing text,
  ADD COLUMN IF NOT EXISTS ach_account text,
  ADD COLUMN IF NOT EXISTS w9_url text,
  ADD COLUMN IF NOT EXISTS payment_terms_acknowledged boolean DEFAULT false,

  -- Skills
  ADD COLUMN IF NOT EXISTS install_types text[],
  ADD COLUMN IF NOT EXISTS equipment_experience text,
  ADD COLUMN IF NOT EXISTS certifications_url text,
  ADD COLUMN IF NOT EXISTS onboarding_notes text,

  -- System Access
  ADD COLUMN IF NOT EXISTS portal_access_granted boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS access_role text DEFAULT 'Subcontractor',
  ADD COLUMN IF NOT EXISTS public_link_only boolean DEFAULT false,

  -- Onboarding Status
  ADD COLUMN IF NOT EXISTS onboarding_step1_complete boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_step2_complete boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_step3_complete boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_step4_complete boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_step5_complete boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS onboarding_complete boolean DEFAULT false;

-- Create storage bucket for onboarding files
INSERT INTO storage.buckets (id, name, public)
VALUES ('subcontractor-onboarding', 'subcontractor-onboarding', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for the bucket
CREATE POLICY "Subcontractors can upload onboarding files"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'subcontractor-onboarding' AND auth.uid() IS NOT NULL);

CREATE POLICY "Subcontractors can view own onboarding files"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'subcontractor-onboarding' AND auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage all onboarding files"
ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'subcontractor-onboarding' AND public.is_admin())
WITH CHECK (bucket_id = 'subcontractor-onboarding' AND public.is_admin());

-- Also allow subcontractors to update their own company record for onboarding
CREATE POLICY "Subcontractors can update own company for onboarding"
ON public.subcontractors FOR UPDATE TO authenticated
USING (
  public.has_role(auth.uid(), 'subcontractor'::app_role)
  AND id = public.get_user_subcontractor_company_id()
)
WITH CHECK (
  public.has_role(auth.uid(), 'subcontractor'::app_role)
  AND id = public.get_user_subcontractor_company_id()
);
