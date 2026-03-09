-- Migrate existing leads to proper queues based on current status
UPDATE public.customers SET lead_queue = 'follow_up' WHERE is_lead = true AND lead_status = 'Follow Up';
UPDATE public.customers SET lead_queue = 'attempted' WHERE is_lead = true AND lead_status IS NOT NULL AND lead_status NOT IN ('New Lead', 'Follow Up') AND lead_status != 'Scheduled';
-- Keep 'New Lead', 'Scheduled', and NULL status leads in 'lead_queue' (the default)
