-- Add deal_status column to projects table
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS deal_status text DEFAULT 'Active';

-- Add comment to clarify the difference
COMMENT ON COLUMN public.projects.deal_status IS 'Deal status from sales (Active, Cancelled, etc.)';
COMMENT ON COLUMN public.projects.install_status IS 'Install milestone tracking (PENDING WELCOME CALL, etc.)';