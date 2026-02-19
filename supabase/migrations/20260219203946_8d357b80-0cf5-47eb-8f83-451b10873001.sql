-- Add assigned_department field to project_tasks for department-level task assignment
ALTER TABLE public.project_tasks 
ADD COLUMN IF NOT EXISTS assigned_department text DEFAULT NULL;

-- Add index for efficient querying by department
CREATE INDEX IF NOT EXISTS idx_project_tasks_assigned_department ON public.project_tasks(assigned_department);
