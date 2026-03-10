
-- Table to track when a user last read messages in a project thread
CREATE TABLE public.subcontractor_message_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  last_read_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, project_id)
);

ALTER TABLE public.subcontractor_message_reads ENABLE ROW LEVEL SECURITY;

-- Users can view their own read status
CREATE POLICY "Users can view own reads"
ON public.subcontractor_message_reads FOR SELECT TO authenticated
USING (user_id = auth.uid());

-- Users can upsert their own read status
CREATE POLICY "Users can insert own reads"
ON public.subcontractor_message_reads FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own reads"
ON public.subcontractor_message_reads FOR UPDATE TO authenticated
USING (user_id = auth.uid());
