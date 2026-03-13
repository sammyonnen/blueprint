
INSERT INTO public.role_permissions (role, page_key, can_access)
VALUES 
  ('field_ops', 'plan_set_generator', true),
  ('admin', 'plan_set_generator', true)
ON CONFLICT DO NOTHING;
