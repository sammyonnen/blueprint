INSERT INTO public.profiles (id, email, first_name, last_name)
VALUES ('c1eff3e3-9488-487a-b956-c3541b85a9eb', 'sammy@sisuhome.co', 'Sammy', '')
ON CONFLICT (id) DO NOTHING;