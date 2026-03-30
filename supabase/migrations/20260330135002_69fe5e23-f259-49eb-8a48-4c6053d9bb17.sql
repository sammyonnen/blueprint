
-- Onboarding activity feed (audit trail per subcontractor)
CREATE TABLE public.onboarding_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subcontractor_id uuid NOT NULL REFERENCES public.subcontractors(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  description text NOT NULL,
  triggered_by_user_id uuid,
  triggered_by_name text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.onboarding_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage onboarding activities"
ON public.onboarding_activities FOR ALL TO authenticated
USING (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'::app_role))
WITH CHECK (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'::app_role));

CREATE POLICY "Subcontractors can view own activities"
ON public.onboarding_activities FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'subcontractor'::app_role)
  AND subcontractor_id = public.get_user_subcontractor_company_id()
);

CREATE POLICY "Authenticated can insert onboarding activities"
ON public.onboarding_activities FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- In-app notifications
CREATE TABLE public.onboarding_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL,
  subcontractor_id uuid REFERENCES public.subcontractors(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  notification_type text NOT NULL DEFAULT 'info',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.onboarding_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own notifications"
ON public.onboarding_notifications FOR SELECT TO authenticated
USING (recipient_user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
ON public.onboarding_notifications FOR UPDATE TO authenticated
USING (recipient_user_id = auth.uid());

CREATE POLICY "Authenticated can insert notifications"
ON public.onboarding_notifications FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL);

-- Add override fields to subcontractors
ALTER TABLE public.subcontractors
  ADD COLUMN IF NOT EXISTS access_override boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS access_override_reason text,
  ADD COLUMN IF NOT EXISTS access_override_by text,
  ADD COLUMN IF NOT EXISTS access_override_at timestamptz;

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.onboarding_notifications;
