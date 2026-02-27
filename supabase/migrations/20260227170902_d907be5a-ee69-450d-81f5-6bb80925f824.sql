
-- Add missing columns for the new service case workflow
ALTER TABLE public.service_cases 
  ADD COLUMN IF NOT EXISTS requested_date DATE DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS last_status_changed_at TIMESTAMPTZ DEFAULT now(),
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_by_user_id UUID;

-- Update existing rows to have defaults
UPDATE public.service_cases 
  SET requested_date = COALESCE(created_at::date, CURRENT_DATE),
      last_status_changed_at = COALESCE(updated_at, now())
  WHERE requested_date IS NULL OR last_status_changed_at IS NULL;

-- Make requested_date and last_status_changed_at NOT NULL
ALTER TABLE public.service_cases 
  ALTER COLUMN requested_date SET NOT NULL,
  ALTER COLUMN last_status_changed_at SET NOT NULL;

-- Add index for status
CREATE INDEX IF NOT EXISTS idx_service_cases_status ON public.service_cases(status);
CREATE INDEX IF NOT EXISTS idx_service_cases_customer_id ON public.service_cases(customer_id);
