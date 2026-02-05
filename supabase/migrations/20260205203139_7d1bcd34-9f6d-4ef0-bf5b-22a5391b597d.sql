
-- Helper function to check if user is a customer (uses text comparison to avoid enum transaction issues)
CREATE OR REPLACE FUNCTION public.is_customer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role::text = 'customer'
  )
$$;

-- Add auth_user_id to customers (links auth account to customer record)
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS auth_user_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_auth_user_id ON public.customers(auth_user_id) WHERE auth_user_id IS NOT NULL;

-- Add columns to projects for customer portal
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS design_document_url text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS customer_estimated_completion date;

-- Customer signup tokens table
CREATE TABLE public.customer_signup_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(32), 'hex'),
  email text NOT NULL,
  used_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

ALTER TABLE public.customer_signup_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage signup tokens"
ON public.customer_signup_tokens FOR ALL
USING (is_admin())
WITH CHECK (is_admin());

CREATE POLICY "Service role can manage tokens"
ON public.customer_signup_tokens FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Service requests table
CREATE TABLE public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id),
  project_id uuid REFERENCES public.projects(id),
  description text NOT NULL,
  preferred_times text,
  status text NOT NULL DEFAULT 'Submitted',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Customers can create service requests"
ON public.service_requests FOR INSERT
WITH CHECK (
  is_customer() AND 
  customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
);

CREATE POLICY "Customers can view own service requests"
ON public.service_requests FOR SELECT
USING (
  is_customer() AND
  customer_id IN (SELECT id FROM public.customers WHERE auth_user_id = auth.uid())
);

CREATE POLICY "Internal users can manage service requests"
ON public.service_requests FOR ALL
USING (NOT is_customer() AND (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role)))
WITH CHECK (NOT is_customer() AND (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role)));

CREATE POLICY "Internal users can view service requests"
ON public.service_requests FOR SELECT
USING (NOT is_customer());

CREATE TRIGGER update_service_requests_updated_at
BEFORE UPDATE ON public.service_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('design-documents', 'design-documents', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public) VALUES ('service-request-photos', 'service-request-photos', false)
ON CONFLICT (id) DO NOTHING;

-- Design documents storage policies
CREATE POLICY "Anyone can view design documents"
ON storage.objects FOR SELECT
USING (bucket_id = 'design-documents');

CREATE POLICY "Admins can upload design documents"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'design-documents' AND (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role)));

CREATE POLICY "Admins can delete design documents"
ON storage.objects FOR DELETE
USING (bucket_id = 'design-documents' AND is_admin());

-- Service request photos storage policies
CREATE POLICY "Customers can upload service photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'service-request-photos' AND is_customer());

CREATE POLICY "Auth users can view service photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'service-request-photos');

-- Customer-specific RESTRICTIVE RLS policies
CREATE POLICY "Customers can only view own projects"
ON public.projects FOR SELECT
USING (
  NOT is_customer()
  OR (is_customer() AND customer_id IN (
    SELECT id FROM public.customers WHERE auth_user_id = auth.uid()
  ))
);

CREATE POLICY "Customers can only view own record"
ON public.customers FOR SELECT
USING (
  NOT is_customer()
  OR (is_customer() AND auth_user_id = auth.uid())
);

CREATE POLICY "Customers can view own project events"
ON public.project_events FOR SELECT
USING (
  NOT is_customer()
  OR (is_customer() AND project_id IN (
    SELECT p.id FROM public.projects p
    JOIN public.customers c ON c.id = p.customer_id
    WHERE c.auth_user_id = auth.uid()
  ))
);
