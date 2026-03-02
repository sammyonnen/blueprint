
-- Drop old check constraints
ALTER TABLE public.service_cases DROP CONSTRAINT service_cases_case_type_check;
ALTER TABLE public.service_cases DROP CONSTRAINT service_cases_priority_check;
ALTER TABLE public.service_cases DROP CONSTRAINT service_cases_status_check;

-- Add updated check constraints matching new values
ALTER TABLE public.service_cases ADD CONSTRAINT service_cases_case_type_check
  CHECK (case_type = ANY (ARRAY['Maintenance', 'Repair', 'Monitoring Issue', 'Unknown', 'Other', 'complaint', 'service_request', 'warranty']));

ALTER TABLE public.service_cases ADD CONSTRAINT service_cases_priority_check
  CHECK (priority = ANY (ARRAY['Emergency', 'Priority', 'Standard', 'Routine']));

ALTER TABLE public.service_cases ADD CONSTRAINT service_cases_status_check
  CHECK (status = ANY (ARRAY['Request Received', 'Site Visit Scheduled', 'Order Materials', 'Materials Ordered', 'Service Scheduled', 'Complete', 'open', 'in_progress', 'pending_customer', 'resolved', 'closed']));
