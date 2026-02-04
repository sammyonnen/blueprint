-- Add subcontractor_company_id to profiles for linking users to subcontractor companies
ALTER TABLE public.profiles
ADD COLUMN subcontractor_company_id uuid REFERENCES public.subcontractors(id) ON DELETE SET NULL;

-- Create index for faster lookups
CREATE INDEX idx_profiles_subcontractor_company_id ON public.profiles(subcontractor_company_id);

-- Add primary_email to subcontractors table for notifications
ALTER TABLE public.subcontractors
ADD COLUMN IF NOT EXISTS primary_email text;

-- Update project_events table to add the required fields for subcontractor portal
ALTER TABLE public.project_events
ADD COLUMN IF NOT EXISTS assigned_subcontractor_company_id uuid REFERENCES public.subcontractors(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS status text DEFAULT 'Scheduled',
ADD COLUMN IF NOT EXISTS status_updated_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS inspection_result text,
ADD COLUMN IF NOT EXISTS photos_uploaded_at timestamp with time zone;

CREATE INDEX idx_project_events_subcontractor ON public.project_events(assigned_subcontractor_company_id);

-- Create project_messages table for activity-feed style messaging
CREATE TABLE public.project_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  author_type text NOT NULL DEFAULT 'internal' CHECK (author_type IN ('internal', 'subcontractor')),
  content text NOT NULL,
  is_visible_to_subcontractor boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_project_messages_project ON public.project_messages(project_id);
CREATE INDEX idx_project_messages_created ON public.project_messages(created_at DESC);

ALTER TABLE public.project_messages ENABLE ROW LEVEL SECURITY;

-- Internal users can view all messages
CREATE POLICY "Internal users can view all messages" 
ON public.project_messages 
FOR SELECT 
USING (
  NOT has_role(auth.uid(), 'subcontractor'::app_role) 
  OR (
    has_role(auth.uid(), 'subcontractor'::app_role) 
    AND is_visible_to_subcontractor = true
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_messages.project_id
      AND p.assigned_subcontractor_id = (
        SELECT subcontractor_company_id FROM public.profiles WHERE id = auth.uid()
      )
    )
  )
);

-- Internal users can create messages
CREATE POLICY "Internal users can create messages" 
ON public.project_messages 
FOR INSERT 
WITH CHECK (
  auth.uid() IS NOT NULL AND author_id = auth.uid()
);

-- Subcontractors can create messages on their assigned projects
CREATE POLICY "Subcontractors can create messages on assigned projects" 
ON public.project_messages 
FOR INSERT 
WITH CHECK (
  has_role(auth.uid(), 'subcontractor'::app_role)
  AND author_id = auth.uid()
  AND author_type = 'subcontractor'
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_messages.project_id
    AND p.assigned_subcontractor_id = (
      SELECT subcontractor_company_id FROM public.profiles WHERE id = auth.uid()
    )
  )
);

-- Admins can delete messages
CREATE POLICY "Admins can delete messages" 
ON public.project_messages 
FOR DELETE 
USING (is_admin());

-- Create pay_proposals table
CREATE TABLE public.pay_proposals (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  assigned_subcontractor_company_id uuid NOT NULL REFERENCES public.subcontractors(id) ON DELETE CASCADE,
  proposed_amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'Proposed' CHECK (status IN ('Proposed', 'Accepted', 'Rejected', 'Revised')),
  rejection_notes text,
  line_items jsonb DEFAULT '[]'::jsonb,
  effective_event_id uuid REFERENCES public.project_events(id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX idx_pay_proposals_project ON public.pay_proposals(project_id);
CREATE INDEX idx_pay_proposals_subcontractor ON public.pay_proposals(assigned_subcontractor_company_id);
CREATE INDEX idx_pay_proposals_status ON public.pay_proposals(status);

ALTER TABLE public.pay_proposals ENABLE ROW LEVEL SECURITY;

-- Accounting and admins can manage proposals
CREATE POLICY "Accounting and admins can manage proposals" 
ON public.pay_proposals 
FOR ALL 
USING (is_accounting_or_admin() OR has_role(auth.uid(), 'field_ops'::app_role))
WITH CHECK (is_accounting_or_admin() OR has_role(auth.uid(), 'field_ops'::app_role));

-- Subcontractors can view their proposals
CREATE POLICY "Subcontractors can view their proposals" 
ON public.pay_proposals 
FOR SELECT 
USING (
  has_role(auth.uid(), 'subcontractor'::app_role)
  AND assigned_subcontractor_company_id = (
    SELECT subcontractor_company_id FROM public.profiles WHERE id = auth.uid()
  )
);

-- Subcontractors can update status on their proposals (accept/reject)
CREATE POLICY "Subcontractors can update their proposals" 
ON public.pay_proposals 
FOR UPDATE 
USING (
  has_role(auth.uid(), 'subcontractor'::app_role)
  AND assigned_subcontractor_company_id = (
    SELECT subcontractor_company_id FROM public.profiles WHERE id = auth.uid()
  )
);

-- Create function to get user's subcontractor company id
CREATE OR REPLACE FUNCTION public.get_user_subcontractor_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT subcontractor_company_id FROM public.profiles WHERE id = auth.uid()
$$;

-- Create function to check if user is subcontractor
CREATE OR REPLACE FUNCTION public.is_subcontractor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'subcontractor'::app_role)
$$;

-- Add RLS policy for subcontractors to view their assigned projects
CREATE POLICY "Subcontractors can view assigned projects" 
ON public.projects 
FOR SELECT 
USING (
  NOT is_subcontractor() 
  OR (
    is_subcontractor() 
    AND assigned_subcontractor_id = get_user_subcontractor_company_id()
  )
);

-- Add RLS policy for subcontractors to view their assigned events
CREATE POLICY "Subcontractors can view assigned events" 
ON public.project_events 
FOR SELECT 
USING (
  NOT is_subcontractor() 
  OR (
    is_subcontractor() 
    AND assigned_subcontractor_company_id = get_user_subcontractor_company_id()
  )
  OR (
    is_subcontractor()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_events.project_id
      AND p.assigned_subcontractor_id = get_user_subcontractor_company_id()
    )
  )
);

-- Subcontractors can update event status on their assigned events
CREATE POLICY "Subcontractors can update event status" 
ON public.project_events 
FOR UPDATE 
USING (
  is_subcontractor() 
  AND (
    assigned_subcontractor_company_id = get_user_subcontractor_company_id()
    OR EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_events.project_id
      AND p.assigned_subcontractor_id = get_user_subcontractor_company_id()
    )
  )
);

-- Subcontractors can view assigned customers (for project context)
CREATE POLICY "Subcontractors can view customers of assigned projects" 
ON public.customers 
FOR SELECT 
USING (
  NOT is_subcontractor() 
  OR (
    is_subcontractor() 
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.customer_id = customers.id
      AND p.assigned_subcontractor_id = get_user_subcontractor_company_id()
    )
  )
);

-- Create trigger to update updated_at on project_messages
CREATE TRIGGER update_project_messages_updated_at
BEFORE UPDATE ON public.project_messages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create trigger to update updated_at on pay_proposals
CREATE TRIGGER update_pay_proposals_updated_at
BEFORE UPDATE ON public.pay_proposals
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();