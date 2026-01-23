-- Add next_call_needed field to customers table
ALTER TABLE public.customers 
ADD COLUMN IF NOT EXISTS next_call_needed text,
ADD COLUMN IF NOT EXISTS next_call_notes text,
ADD COLUMN IF NOT EXISTS last_contacted_at timestamp with time zone;

-- Create callback_tasks table for tracking promised callbacks
CREATE TABLE public.callback_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  related_call_id uuid REFERENCES public.call_logs(id) ON DELETE SET NULL,
  task_type text NOT NULL DEFAULT 'Callback',
  due_at timestamp with time zone NOT NULL,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'Open',
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.callback_tasks ENABLE ROW LEVEL SECURITY;

-- RLS policies for callback_tasks
CREATE POLICY "Authenticated users can view callback tasks"
ON public.callback_tasks FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Authenticated users can create callback tasks"
ON public.callback_tasks FOR INSERT
TO authenticated
WITH CHECK (true);

CREATE POLICY "Authenticated users can update callback tasks"
ON public.callback_tasks FOR UPDATE
TO authenticated
USING (true);

CREATE POLICY "Admins can delete callback tasks"
ON public.callback_tasks FOR DELETE
TO authenticated
USING (public.is_admin());

-- Add trigger for updated_at
CREATE TRIGGER update_callback_tasks_updated_at
BEFORE UPDATE ON public.callback_tasks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to update last_contacted_at when a call is logged
CREATE OR REPLACE FUNCTION public.update_customer_last_contacted()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.customers
  SET last_contacted_at = COALESCE(NEW.called_at, now())
  WHERE id = NEW.customer_id;
  RETURN NEW;
END;
$$;

-- Trigger to update last_contacted_at on new call logs
CREATE TRIGGER update_last_contacted_on_call
AFTER INSERT ON public.call_logs
FOR EACH ROW
EXECUTE FUNCTION public.update_customer_last_contacted();