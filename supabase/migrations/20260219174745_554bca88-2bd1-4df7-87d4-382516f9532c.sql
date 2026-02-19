
-- Create project_tasks table for cross-department task assignment
CREATE TABLE public.project_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE,
  assigned_to_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  department text,
  status text NOT NULL DEFAULT 'open',
  completed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;

-- All authenticated users can view tasks
CREATE POLICY "Authenticated users can view tasks"
ON public.project_tasks FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Any authenticated user can create tasks
CREATE POLICY "Authenticated users can create tasks"
ON public.project_tasks FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

-- Assigned user or admin can update tasks
CREATE POLICY "Assigned users and admins can update tasks"
ON public.project_tasks FOR UPDATE
USING (
  auth.uid() IS NOT NULL AND (
    is_admin() OR
    assigned_to_id = auth.uid() OR
    created_by_id = auth.uid()
  )
);

-- Admins can delete tasks
CREATE POLICY "Admins can delete tasks"
ON public.project_tasks FOR DELETE
USING (is_admin());

-- Trigger for updated_at
CREATE TRIGGER update_project_tasks_updated_at
BEFORE UPDATE ON public.project_tasks
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
