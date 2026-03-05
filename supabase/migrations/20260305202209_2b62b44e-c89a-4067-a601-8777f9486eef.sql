
-- Reschedule requests table
CREATE TABLE public.reschedule_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE CASCADE NOT NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  requested_by uuid NOT NULL,
  requested_by_email text,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  resolved_at timestamptz,
  resolved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reschedule_requests ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read reschedule requests
CREATE POLICY "Authenticated users can read reschedule_requests"
  ON public.reschedule_requests FOR SELECT TO authenticated USING (true);

-- Allow authenticated users to insert reschedule requests
CREATE POLICY "Authenticated users can insert reschedule_requests"
  ON public.reschedule_requests FOR INSERT TO authenticated WITH CHECK (true);

-- Allow authenticated users to update reschedule requests
CREATE POLICY "Authenticated users can update reschedule_requests"
  ON public.reschedule_requests FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
