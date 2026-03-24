
-- Create inspection_tasks table to track pending inspection decisions
CREATE TABLE public.inspection_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  triggering_event_id UUID NOT NULL REFERENCES public.project_events(id) ON DELETE CASCADE,
  created_inspection_event_id UUID REFERENCES public.project_events(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  resolved_by UUID,
  resolved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.inspection_tasks ENABLE ROW LEVEL SECURITY;

-- Field Ops and Admins can manage inspection tasks
CREATE POLICY "Field ops and admins can manage inspection tasks"
  ON public.inspection_tasks FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'::app_role))
  WITH CHECK (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'::app_role));

-- All authenticated users can view inspection tasks
CREATE POLICY "Authenticated users can view inspection tasks"
  ON public.inspection_tasks FOR SELECT
  TO authenticated
  USING (true);

-- Add Pending — Sub Scheduling to event statuses (just a note, text columns have no constraints)
