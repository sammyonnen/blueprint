-- Drop the check constraint on appointments.status to allow all Monday.com statuses
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS appointments_status_check;

-- Sync statuses from monday_appointments to appointments
UPDATE appointments a
SET status = ma.status
FROM monday_appointments ma
WHERE a.monday_item_id = ma.monday_item_id
AND ma.status IS NOT NULL;

-- Also sync any other missing data from monday_appointments
UPDATE appointments a
SET 
  location = COALESCE(a.location, ma.location),
  call_center_notes = COALESCE(a.call_center_notes, ma.call_center_notes),
  assigned_rep = COALESCE(a.assigned_rep, ma.assigned_rep),
  lead_source = COALESCE(a.lead_source, ma.lead_source)
FROM monday_appointments ma
WHERE a.monday_item_id = ma.monday_item_id;