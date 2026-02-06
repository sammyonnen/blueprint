
-- Insert customer_portal permission for all roles
-- Only the 'customer' role gets access
INSERT INTO public.role_permissions (role, page_key, can_access) VALUES
  ('admin', 'customer_portal', true),
  ('sales_rep', 'customer_portal', false),
  ('sales_admin', 'customer_portal', false),
  ('customer_service', 'customer_portal', false),
  ('permitting', 'customer_portal', false),
  ('field_ops', 'customer_portal', false),
  ('funding', 'customer_portal', false),
  ('subcontractor', 'customer_portal', false),
  ('accounting', 'customer_portal', false),
  ('customer', 'customer_portal', true)
ON CONFLICT DO NOTHING;
