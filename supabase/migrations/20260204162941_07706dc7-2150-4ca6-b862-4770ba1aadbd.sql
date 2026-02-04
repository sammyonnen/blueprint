-- Insert permission records for the new subcontractor_portal page for all roles
INSERT INTO role_permissions (role, page_key, can_access)
SELECT role::app_role, 'subcontractor_portal', 
  CASE WHEN role = 'subcontractor' THEN true ELSE false END
FROM unnest(ARRAY['admin', 'sales_rep', 'sales_admin', 'customer_service', 'permitting', 'field_ops', 'funding', 'subcontractor', 'accounting']) AS role
ON CONFLICT DO NOTHING;