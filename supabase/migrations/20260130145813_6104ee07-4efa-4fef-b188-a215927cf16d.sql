-- Create appointment status history table to track status changes
CREATE TABLE public.appointment_status_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  monday_appointment_id UUID NOT NULL REFERENCES public.monday_appointments(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  previous_status TEXT
);

-- Enable RLS
ALTER TABLE public.appointment_status_history ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Authenticated users can view status history" 
ON public.appointment_status_history 
FOR SELECT 
USING (true);

CREATE POLICY "Service role can manage status history" 
ON public.appointment_status_history 
FOR ALL 
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Add index for faster lookups
CREATE INDEX idx_appointment_status_history_appointment ON public.appointment_status_history(monday_appointment_id);
CREATE INDEX idx_appointment_status_history_changed_at ON public.appointment_status_history(changed_at DESC);