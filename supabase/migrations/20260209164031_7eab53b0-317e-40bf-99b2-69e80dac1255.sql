
-- Department status tracking per project
CREATE TABLE public.project_department_status (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  department TEXT NOT NULL CHECK (department IN ('Permitting', 'Install', 'Funding')),
  current_status_key TEXT NOT NULL,
  status_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status_completed_at TIMESTAMPTZ,
  last_completed_by_user_id UUID,
  last_completed_by_role TEXT,
  metadata_json JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(project_id, department)
);

-- Milestone requirements (to-dos for current status)
CREATE TABLE public.project_milestone_requirements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  department TEXT NOT NULL CHECK (department IN ('Permitting', 'Install', 'Funding')),
  status_key TEXT NOT NULL,
  requirement_key TEXT NOT NULL,
  requirement_type TEXT NOT NULL CHECK (requirement_type IN ('checkbox', 'dropdown', 'date', 'text')),
  label TEXT NOT NULL,
  options JSONB,
  value_json JSONB,
  is_required BOOLEAN NOT NULL DEFAULT true,
  is_complete BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(project_id, department, status_key, requirement_key)
);

-- Audit log for all status transitions
CREATE TABLE public.project_status_audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL CHECK (source IN ('user', 'system')),
  department TEXT NOT NULL,
  from_status_key TEXT,
  to_status_key TEXT NOT NULL,
  reason TEXT,
  triggered_by_user_id UUID,
  triggered_by_event_id UUID,
  metadata_json JSONB DEFAULT '{}'
);

-- Enable RLS on all tables
ALTER TABLE public.project_department_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_milestone_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_status_audit_log ENABLE ROW LEVEL SECURITY;

-- RLS policies for project_department_status
CREATE POLICY "Authenticated users can view department status"
  ON public.project_department_status FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and department editors can insert department status"
  ON public.project_department_status FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin() OR
    public.has_role(auth.uid(), 'permitting') OR
    public.has_role(auth.uid(), 'field_ops') OR
    public.has_role(auth.uid(), 'funding') OR
    public.has_role(auth.uid(), 'customer_service')
  );

CREATE POLICY "Admin and department editors can update department status"
  ON public.project_department_status FOR UPDATE
  TO authenticated
  USING (
    public.is_admin() OR
    public.has_role(auth.uid(), 'permitting') OR
    public.has_role(auth.uid(), 'field_ops') OR
    public.has_role(auth.uid(), 'funding') OR
    public.has_role(auth.uid(), 'customer_service')
  );

-- RLS policies for milestone requirements
CREATE POLICY "Authenticated users can view requirements"
  ON public.project_milestone_requirements FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Editors can insert requirements"
  ON public.project_milestone_requirements FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin() OR
    public.has_role(auth.uid(), 'permitting') OR
    public.has_role(auth.uid(), 'field_ops') OR
    public.has_role(auth.uid(), 'funding') OR
    public.has_role(auth.uid(), 'customer_service')
  );

CREATE POLICY "Editors can update requirements"
  ON public.project_milestone_requirements FOR UPDATE
  TO authenticated
  USING (
    public.is_admin() OR
    public.has_role(auth.uid(), 'permitting') OR
    public.has_role(auth.uid(), 'field_ops') OR
    public.has_role(auth.uid(), 'funding') OR
    public.has_role(auth.uid(), 'customer_service')
  );

CREATE POLICY "Editors can delete requirements"
  ON public.project_milestone_requirements FOR DELETE
  TO authenticated
  USING (
    public.is_admin() OR
    public.has_role(auth.uid(), 'permitting') OR
    public.has_role(auth.uid(), 'field_ops') OR
    public.has_role(auth.uid(), 'funding') OR
    public.has_role(auth.uid(), 'customer_service')
  );

-- RLS policies for audit log
CREATE POLICY "Authenticated users can view audit log"
  ON public.project_status_audit_log FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System and editors can insert audit log"
  ON public.project_status_audit_log FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Triggers for updated_at
CREATE TRIGGER update_project_department_status_updated_at
  BEFORE UPDATE ON public.project_department_status
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_project_milestone_requirements_updated_at
  BEFORE UPDATE ON public.project_milestone_requirements
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
