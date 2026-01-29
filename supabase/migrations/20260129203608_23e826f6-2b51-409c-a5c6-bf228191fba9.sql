-- Create monday_appointments table for Monday.com integration
CREATE TABLE public.monday_appointments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  monday_item_id TEXT NOT NULL UNIQUE,
  monday_board_id TEXT NOT NULL,
  name TEXT,
  status TEXT,
  appointment_date DATE,
  appointment_time TIME,
  assigned_rep TEXT,
  location TEXT,
  call_center_notes TEXT,
  rep_notes TEXT,
  language TEXT,
  raw_monday JSONB,
  customer_id UUID REFERENCES public.customers(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX idx_monday_appointments_monday_item_id ON public.monday_appointments(monday_item_id);
CREATE INDEX idx_monday_appointments_status ON public.monday_appointments(status);
CREATE INDEX idx_monday_appointments_date ON public.monday_appointments(appointment_date);
CREATE INDEX idx_monday_appointments_rep ON public.monday_appointments(assigned_rep);

-- Enable Row Level Security
ALTER TABLE public.monday_appointments ENABLE ROW LEVEL SECURITY;

-- Create policies for access
CREATE POLICY "Authenticated users can view monday appointments" 
ON public.monday_appointments 
FOR SELECT 
USING (true);

CREATE POLICY "Sales and admins can manage monday appointments" 
ON public.monday_appointments 
FOR ALL
USING (is_sales_or_admin() OR has_role(auth.uid(), 'customer_service'::app_role))
WITH CHECK (is_sales_or_admin() OR has_role(auth.uid(), 'customer_service'::app_role));

-- Create a service role policy for webhook inserts (bypasses RLS)
CREATE POLICY "Service role can manage all appointments"
ON public.monday_appointments
FOR ALL
USING (auth.role() = 'service_role')
WITH CHECK (auth.role() = 'service_role');

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_monday_appointments_updated_at
BEFORE UPDATE ON public.monday_appointments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add IMPACC lead source if it doesn't exist
INSERT INTO public.lead_sources (name, is_active)
VALUES ('IMPACC', true)
ON CONFLICT (name) DO NOTHING;