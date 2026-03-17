
-- Create user-level notification preferences table
CREATE TABLE public.user_notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  milestone_key text NOT NULL,
  sms_enabled boolean NOT NULL DEFAULT false,
  email_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, milestone_key)
);

ALTER TABLE public.user_notification_preferences ENABLE ROW LEVEL SECURITY;

-- Users can view their own preferences
CREATE POLICY "Users can view own notification prefs"
ON public.user_notification_preferences FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Users can insert their own preferences
CREATE POLICY "Users can insert own notification prefs"
ON public.user_notification_preferences FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Users can update their own preferences
CREATE POLICY "Users can update own notification prefs"
ON public.user_notification_preferences FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- Users can delete their own preferences
CREATE POLICY "Users can delete own notification prefs"
ON public.user_notification_preferences FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Admins can view all (for webhook processing)
CREATE POLICY "Admins can view all notification prefs"
ON public.user_notification_preferences FOR SELECT
TO authenticated
USING (is_admin());

-- Insert the hardcoded Zapier webhook URL
INSERT INTO public.milestone_webhook_config (webhook_url, is_active)
VALUES ('https://hooks.zapier.com/hooks/catch/20977365/up4qh3b/', true)
ON CONFLICT DO NOTHING;

-- Add trigger for updated_at
CREATE TRIGGER update_user_notification_preferences_updated_at
BEFORE UPDATE ON public.user_notification_preferences
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
