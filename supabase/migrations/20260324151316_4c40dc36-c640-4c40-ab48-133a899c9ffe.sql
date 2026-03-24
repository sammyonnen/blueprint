
-- Consolidate Aaron Baril 2135 Logan St: move everything from enerflo project to clickup project
-- enerflo (duplicate): 8a19ecb6-9610-4b67-9509-105fa0b9beda
-- clickup (keep):      5efac61a-9ab9-4912-8f50-a6540fc4a144

-- 1. Move site survey event to clickup project
UPDATE project_events SET project_id = '5efac61a-9ab9-4912-8f50-a6540fc4a144'
WHERE id = '526e9031-b7e0-4bc0-897f-81a79e887c7f';

-- 2. Move the enerflo install event to clickup project
UPDATE project_events SET project_id = '5efac61a-9ab9-4912-8f50-a6540fc4a144'
WHERE id = 'c89138ee-2b92-4b84-95d3-7072de5e3cf3';

-- 3. Move the $8700 proposal to clickup project
UPDATE pay_proposals SET project_id = '5efac61a-9ab9-4912-8f50-a6540fc4a144'
WHERE id = '0441783f-3405-46dc-8ede-479e1caf0b48';

-- 4. Repoint rejected proposal and message from deleted clickup install event to the kept install event
UPDATE pay_proposals SET effective_event_id = 'c89138ee-2b92-4b84-95d3-7072de5e3cf3'
WHERE id = '02161fa6-c929-4f4c-a8c5-d12086b5c235';

UPDATE project_messages SET event_id = 'c89138ee-2b92-4b84-95d3-7072de5e3cf3'
WHERE id = '130f038a-713c-4a54-8fbe-f59372bafb6f';

-- 5. Delete the duplicate clickup install event
DELETE FROM project_events WHERE id = '2596af05-1fe9-46ad-9fee-2a216748c9aa';

-- 6. Move activities from enerflo to clickup project
UPDATE activities SET project_id = '5efac61a-9ab9-4912-8f50-a6540fc4a144'
WHERE project_id = '8a19ecb6-9610-4b67-9509-105fa0b9beda';

-- 7. Move any audit log entries
UPDATE project_status_audit_log SET project_id = '5efac61a-9ab9-4912-8f50-a6540fc4a144'
WHERE project_id = '8a19ecb6-9610-4b67-9509-105fa0b9beda';

-- 8. Delete the duplicate enerflo project
DELETE FROM projects WHERE id = '8a19ecb6-9610-4b67-9509-105fa0b9beda';
