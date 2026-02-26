
-- Add data_source column to projects to track where each project came from
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS data_source text DEFAULT 'enerflo';

-- Add a ClickUp task ID for deduplication on re-import
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS clickup_task_id text;

-- Create index for ClickUp dedup lookups
CREATE INDEX IF NOT EXISTS idx_projects_clickup_task_id ON public.projects (clickup_task_id) WHERE clickup_task_id IS NOT NULL;

-- Create index for source-based filtering on department pages
CREATE INDEX IF NOT EXISTS idx_projects_data_source ON public.projects (data_source);

-- Backfill existing SubcontractorHub projects
UPDATE public.projects SET data_source = 'subcontractor_hub' WHERE project_type = 'subcontract' AND data_source IS NULL;

-- Backfill remaining as enerflo
UPDATE public.projects SET data_source = 'enerflo' WHERE data_source IS NULL;
