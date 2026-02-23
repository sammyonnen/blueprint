
CREATE TABLE public.subcontractor_hub_webhooks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type text,
  subhub_id text,
  subhub_uuid text,
  customer_name text,
  raw_payload jsonb NOT NULL,
  processed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.subcontractor_hub_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage webhooks"
  ON public.subcontractor_hub_webhooks FOR ALL
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Admins can view webhooks"
  ON public.subcontractor_hub_webhooks FOR SELECT
  USING (is_admin());
