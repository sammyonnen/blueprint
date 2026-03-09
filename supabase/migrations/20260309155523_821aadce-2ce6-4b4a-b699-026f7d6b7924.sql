
-- Add Google Drive folder URL to projects
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS drive_folder_url text;

-- Add sub-completed flag to project_events
ALTER TABLE public.project_events ADD COLUMN IF NOT EXISTS is_sub_completed boolean NOT NULL DEFAULT false;

-- Update existing event statuses from "Ready for Inspection" to "Install Complete"
UPDATE public.project_events SET status = 'Install Complete' WHERE status = 'Ready for Inspection';
