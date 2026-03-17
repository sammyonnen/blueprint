
-- Milestone notification preferences per customer
CREATE TABLE public.milestone_notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  milestone_key text NOT NULL,
  sms_enabled boolean NOT NULL DEFAULT false,
  email_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(customer_id, milestone_key)
);

-- Global webhook URL for milestone notifications (admin-managed)
CREATE TABLE public.milestone_webhook_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webhook_url text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Log of fired milestone notifications
CREATE TABLE public.milestone_notification_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  milestone_key text NOT NULL,
  channels_fired jsonb NOT NULL DEFAULT '[]',
  payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.milestone_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_webhook_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.milestone_notification_log ENABLE ROW LEVEL SECURITY;

-- Preferences: admins + CX can manage, authenticated can view
CREATE POLICY "Admins and CX can manage milestone prefs"
  ON public.milestone_notification_preferences FOR ALL
  USING (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role))
  WITH CHECK (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role));

CREATE POLICY "Authenticated can view milestone prefs"
  ON public.milestone_notification_preferences FOR SELECT
  TO authenticated USING (true);

-- Webhook config: admin only
CREATE POLICY "Admins can manage webhook config"
  ON public.milestone_webhook_config FOR ALL
  USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "Authenticated can view webhook config"
  ON public.milestone_webhook_config FOR SELECT
  TO authenticated USING (true);

-- Notification log: admins + CX can manage, authenticated can view
CREATE POLICY "Admins and CX can manage notification log"
  ON public.milestone_notification_log FOR ALL
  USING (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role))
  WITH CHECK (is_admin() OR has_role(auth.uid(), 'customer_service'::app_role));

CREATE POLICY "Authenticated can view notification log"
  ON public.milestone_notification_log FOR SELECT
  TO authenticated USING (true);

-- Triggers for updated_at
CREATE TRIGGER update_milestone_prefs_updated_at
  BEFORE UPDATE ON public.milestone_notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_milestone_webhook_config_updated_at
  BEFORE UPDATE ON public.milestone_webhook_config
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- DB function to fire milestone webhook when project statuses change
CREATE OR REPLACE FUNCTION public.notify_milestone_on_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  milestone_key text;
  customer_record record;
BEGIN
  -- Check install_status changes
  IF OLD.install_status IS DISTINCT FROM NEW.install_status THEN
    CASE NEW.install_status
      WHEN 'REVIEW SITE SURVEY' THEN milestone_key := 'SITE_SURVEY_COMPLETE';
      WHEN 'READY FOR INSPECTION' THEN milestone_key := 'INSTALL_COMPLETE';
      WHEN 'PENDING UTILITY SUBMISSION' THEN milestone_key := 'INSPECTION_PASSED';
      WHEN 'AHJ INSPECTION FAILED' THEN milestone_key := 'INSPECTION_FAILED';
      ELSE milestone_key := NULL;
    END CASE;
    
    IF milestone_key IS NOT NULL THEN
      INSERT INTO public.milestone_notification_log (customer_id, project_id, milestone_key, payload)
      VALUES (NEW.customer_id, NEW.id, milestone_key, jsonb_build_object(
        'install_status', NEW.install_status,
        'previous_status', OLD.install_status
      ));
    END IF;
  END IF;
  
  -- Check permitting_status changes
  IF OLD.permitting_status IS DISTINCT FROM NEW.permitting_status THEN
    CASE NEW.permitting_status
      WHEN 'Permit Approved' THEN milestone_key := 'PERMIT_APPROVED';
      WHEN 'PTO Granted' THEN milestone_key := 'PTO_APPROVED';
      ELSE milestone_key := NULL;
    END CASE;
    
    IF milestone_key IS NOT NULL THEN
      INSERT INTO public.milestone_notification_log (customer_id, project_id, milestone_key, payload)
      VALUES (NEW.customer_id, NEW.id, milestone_key, jsonb_build_object(
        'permitting_status', NEW.permitting_status,
        'previous_status', OLD.permitting_status
      ));
    END IF;
  END IF;
  
  -- Check funding_milestone changes
  IF OLD.funding_milestone IS DISTINCT FROM NEW.funding_milestone THEN
    IF NEW.funding_milestone IN ('Complete', 'M3 Complete') THEN
      INSERT INTO public.milestone_notification_log (customer_id, project_id, milestone_key, payload)
      VALUES (NEW.customer_id, NEW.id, 'FUNDING_COMPLETE', jsonb_build_object(
        'funding_milestone', NEW.funding_milestone,
        'previous_milestone', OLD.funding_milestone
      ));
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Attach trigger to projects table
CREATE TRIGGER notify_milestone_on_project_status_change
  AFTER UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_milestone_on_status_change();
