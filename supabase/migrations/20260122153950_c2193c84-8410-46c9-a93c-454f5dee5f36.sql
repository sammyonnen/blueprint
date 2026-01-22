-- =============================================
-- VALOA BLUEPRINT DATABASE SCHEMA
-- =============================================

-- 1. Create app_role enum for roles
CREATE TYPE public.app_role AS ENUM (
  'admin',
  'sales_rep', 
  'sales_admin',
  'customer_service',
  'permitting',
  'field_ops',
  'funding',
  'subcontractor',
  'accounting'
);

-- 2. Create profiles table (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  first_name TEXT,
  last_name TEXT,
  office TEXT CHECK (office IN ('Kansas City', 'STL', 'Wichita')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Create user_roles table (separate from profiles per security requirements)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, role)
);

-- 4. Create lead_sources table
CREATE TABLE public.lead_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Insert default lead sources
INSERT INTO public.lead_sources (name) VALUES 
  ('IMPACC'),
  ('Solar Energy Experts'),
  ('Referral'),
  ('Direct'),
  ('Website');

-- 5. Create customers table (leads and customers are the same)
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  address TEXT NOT NULL,
  city TEXT,
  state TEXT,
  zip TEXT,
  lead_source_id UUID REFERENCES public.lead_sources(id),
  assigned_rep_id UUID REFERENCES auth.users(id),
  office TEXT CHECK (office IN ('Kansas City', 'STL', 'Wichita')),
  open_solar_customer_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT email_or_phone_required CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- 6. Create ahj_records table
CREATE TABLE public.ahj_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  city TEXT NOT NULL,
  county TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'IL',
  contact_name TEXT,
  contact_phone TEXT,
  contact_email TEXT,
  inspection_requirements TEXT,
  licensing_rules TEXT,
  average_permit_days INTEGER,
  compliance_status TEXT CHECK (compliance_status IN ('compliant', 'pending', 'issue')) DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Create projects table
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  type TEXT CHECK (type IN ('valoa', 'subcontract', 'service')) DEFAULT 'valoa',
  finance_type TEXT CHECK (finance_type IN ('lightreach', 'enfin', 'cash')) DEFAULT 'lightreach',
  install_status TEXT DEFAULT 'PENDING WELCOME CALL',
  permitting_status TEXT DEFAULT 'Verify Approved System Size',
  funding_milestone TEXT DEFAULT 'Intake',
  ahj_id UUID REFERENCES public.ahj_records(id),
  system_size DECIMAL(10,2),
  contract_value DECIMAL(12,2),
  scheduled_install_date DATE,
  scheduled_survey_date DATE,
  assigned_crew_id UUID,
  assigned_subcontractor_id UUID,
  days_in_status INTEGER DEFAULT 0,
  last_status_change TIMESTAMPTZ DEFAULT now(),
  open_solar_project_id TEXT,
  open_solar_proposal_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Create subcontractors table
CREATE TABLE public.subcontractors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name TEXT NOT NULL,
  contact_name TEXT,
  phone TEXT,
  email TEXT,
  service_area TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 9. Create project_payments table (for Accounting)
CREATE TABLE public.project_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone TEXT NOT NULL,
  amount_expected DECIMAL(12,2) DEFAULT 0,
  commission_owed DECIMAL(12,2) DEFAULT 0,
  subcontractor_payment_owed DECIMAL(12,2) DEFAULT 0,
  payment_status TEXT CHECK (payment_status IN ('pending', 'paid', 'partially_paid', 'on_hold')) DEFAULT 'pending',
  paid_date DATE,
  payment_notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 10. Create activities table (for activity feed)
CREATE TABLE public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  activity_type TEXT CHECK (activity_type IN ('note', 'status_change', 'call', 'email', 'payment', 'system')) NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 11. Create email_templates table
CREATE TABLE public.email_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 12. Create call_logs table
CREATE TABLE public.call_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  call_type TEXT CHECK (call_type IN ('outbound', 'incoming')) NOT NULL,
  script_type TEXT,
  incoming_type TEXT CHECK (incoming_type IN ('complaint', 'service_request', 'sales_inquiry')),
  responses JSONB DEFAULT '{}',
  notes TEXT,
  called_by_id UUID REFERENCES auth.users(id),
  called_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 13. Create service_cases table
CREATE TABLE public.service_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  case_type TEXT CHECK (case_type IN ('complaint', 'service_request', 'warranty')) NOT NULL,
  priority TEXT CHECK (priority IN ('low', 'medium', 'high', 'urgent')) DEFAULT 'medium',
  status TEXT CHECK (status IN ('open', 'in_progress', 'pending_customer', 'resolved', 'closed')) DEFAULT 'open',
  description TEXT NOT NULL,
  resolution TEXT,
  assigned_to_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 14. Create project_events table
CREATE TABLE public.project_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  event_type TEXT CHECK (event_type IN ('install', 'site_survey', 'service', 'correction', 'inspection')) NOT NULL,
  scheduled_start TIMESTAMPTZ NOT NULL,
  scheduled_end TIMESTAMPTZ NOT NULL,
  subcontractor_id UUID REFERENCES public.subcontractors(id),
  inspection_required BOOLEAN DEFAULT false,
  notes TEXT,
  created_by_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 15. Create appointments table
CREATE TABLE public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  sales_rep_id UUID REFERENCES auth.users(id),
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration INTEGER DEFAULT 60,
  type TEXT CHECK (type IN ('consultation', 'follow_up', 'site_visit')) DEFAULT 'consultation',
  notes TEXT,
  status TEXT CHECK (status IN ('scheduled', 'completed', 'cancelled', 'no_show')) DEFAULT 'scheduled',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- =============================================
-- HELPER FUNCTIONS (SECURITY DEFINER)
-- =============================================

-- Check if user has a specific role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Check if user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin')
$$;

-- Check if user is accounting or admin
CREATE OR REPLACE FUNCTION public.is_accounting_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'accounting')
$$;

-- Check if user is sales or admin
CREATE OR REPLACE FUNCTION public.is_sales_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(auth.uid(), 'admin') 
    OR public.has_role(auth.uid(), 'sales_rep')
    OR public.has_role(auth.uid(), 'sales_admin')
$$;

-- Get user's office
CREATE OR REPLACE FUNCTION public.get_user_office()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT office FROM public.profiles WHERE id = auth.uid()
$$;

-- =============================================
-- ENABLE RLS ON ALL TABLES
-- =============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ahj_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcontractors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- =============================================
-- RLS POLICIES
-- =============================================

-- PROFILES
CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Admins can insert profiles" ON public.profiles FOR INSERT TO authenticated WITH CHECK (public.is_admin() OR id = auth.uid());
CREATE POLICY "Admins can delete profiles" ON public.profiles FOR DELETE TO authenticated USING (public.is_admin());

-- USER_ROLES
CREATE POLICY "Users can view all roles" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- LEAD_SOURCES
CREATE POLICY "Anyone can view lead sources" ON public.lead_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage lead sources" ON public.lead_sources FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CUSTOMERS
CREATE POLICY "Authenticated users can view customers" ON public.customers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Sales and admins can create customers" ON public.customers FOR INSERT TO authenticated WITH CHECK (public.is_sales_or_admin() OR public.has_role(auth.uid(), 'customer_service'));
CREATE POLICY "Sales and admins can update customers" ON public.customers FOR UPDATE TO authenticated USING (public.is_sales_or_admin() OR public.has_role(auth.uid(), 'customer_service') OR public.is_admin());
CREATE POLICY "Admins can delete customers" ON public.customers FOR DELETE TO authenticated USING (public.is_admin());

-- AHJ_RECORDS
CREATE POLICY "Anyone can view AHJ records" ON public.ahj_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "Permitting and admins can manage AHJ" ON public.ahj_records FOR ALL TO authenticated 
  USING (public.is_admin() OR public.has_role(auth.uid(), 'permitting'))
  WITH CHECK (public.is_admin() OR public.has_role(auth.uid(), 'permitting'));

-- PROJECTS
CREATE POLICY "Authenticated users can view projects" ON public.projects FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create projects" ON public.projects FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update projects" ON public.projects FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Admins can delete projects" ON public.projects FOR DELETE TO authenticated USING (public.is_admin());

-- SUBCONTRACTORS
CREATE POLICY "Anyone can view subcontractors" ON public.subcontractors FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and field ops can manage subcontractors" ON public.subcontractors FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'))
  WITH CHECK (public.is_admin() OR public.has_role(auth.uid(), 'field_ops'));

-- PROJECT_PAYMENTS (Accounting access)
CREATE POLICY "Accounting and admins can view payments" ON public.project_payments FOR SELECT TO authenticated USING (public.is_accounting_or_admin());
CREATE POLICY "Accounting and admins can manage payments" ON public.project_payments FOR ALL TO authenticated
  USING (public.is_accounting_or_admin())
  WITH CHECK (public.is_accounting_or_admin());

-- ACTIVITIES
CREATE POLICY "Authenticated users can view activities" ON public.activities FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create activities" ON public.activities FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users can update own activities" ON public.activities FOR UPDATE TO authenticated USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Admins can delete activities" ON public.activities FOR DELETE TO authenticated USING (public.is_admin());

-- EMAIL_TEMPLATES
CREATE POLICY "Anyone can view templates" ON public.email_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can manage templates" ON public.email_templates FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- CALL_LOGS
CREATE POLICY "Authenticated users can view call logs" ON public.call_logs FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create call logs" ON public.call_logs FOR INSERT TO authenticated WITH CHECK (called_by_id = auth.uid());
CREATE POLICY "Users can update own call logs" ON public.call_logs FOR UPDATE TO authenticated USING (called_by_id = auth.uid() OR public.is_admin());
CREATE POLICY "Admins can delete call logs" ON public.call_logs FOR DELETE TO authenticated USING (public.is_admin());

-- SERVICE_CASES
CREATE POLICY "Authenticated users can view service cases" ON public.service_cases FOR SELECT TO authenticated USING (true);
CREATE POLICY "Customer service and admins can manage cases" ON public.service_cases FOR ALL TO authenticated
  USING (public.is_admin() OR public.has_role(auth.uid(), 'customer_service'))
  WITH CHECK (public.is_admin() OR public.has_role(auth.uid(), 'customer_service'));

-- PROJECT_EVENTS
CREATE POLICY "Authenticated users can view events" ON public.project_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can create events" ON public.project_events FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update events" ON public.project_events FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Admins can delete events" ON public.project_events FOR DELETE TO authenticated USING (public.is_admin());

-- APPOINTMENTS
CREATE POLICY "Authenticated users can view appointments" ON public.appointments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Sales can manage appointments" ON public.appointments FOR ALL TO authenticated
  USING (public.is_sales_or_admin() OR sales_rep_id = auth.uid())
  WITH CHECK (public.is_sales_or_admin() OR sales_rep_id = auth.uid());

-- =============================================
-- TRIGGERS FOR AUTO-UPDATES
-- =============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to tables with updated_at
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_customers_updated_at BEFORE UPDATE ON public.customers FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ahj_records_updated_at BEFORE UPDATE ON public.ahj_records FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_project_payments_updated_at BEFORE UPDATE ON public.project_payments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_email_templates_updated_at BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_service_cases_updated_at BEFORE UPDATE ON public.service_cases FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function to auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, first_name, last_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'first_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'last_name', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to log status changes automatically
CREATE OR REPLACE FUNCTION public.log_project_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.install_status IS DISTINCT FROM NEW.install_status THEN
    INSERT INTO public.activities (project_id, customer_id, activity_type, content, metadata)
    VALUES (
      NEW.id,
      NEW.customer_id,
      'status_change',
      'Install status changed from ' || COALESCE(OLD.install_status, 'none') || ' to ' || NEW.install_status,
      jsonb_build_object('field', 'install_status', 'old_value', OLD.install_status, 'new_value', NEW.install_status)
    );
    NEW.days_in_status = 0;
    NEW.last_status_change = now();
  END IF;
  
  IF OLD.permitting_status IS DISTINCT FROM NEW.permitting_status THEN
    INSERT INTO public.activities (project_id, customer_id, activity_type, content, metadata)
    VALUES (
      NEW.id,
      NEW.customer_id,
      'status_change',
      'Permitting status changed from ' || COALESCE(OLD.permitting_status, 'none') || ' to ' || NEW.permitting_status,
      jsonb_build_object('field', 'permitting_status', 'old_value', OLD.permitting_status, 'new_value', NEW.permitting_status)
    );
  END IF;
  
  IF OLD.funding_milestone IS DISTINCT FROM NEW.funding_milestone THEN
    INSERT INTO public.activities (project_id, customer_id, activity_type, content, metadata)
    VALUES (
      NEW.id,
      NEW.customer_id,
      'status_change',
      'Funding milestone changed from ' || COALESCE(OLD.funding_milestone, 'none') || ' to ' || NEW.funding_milestone,
      jsonb_build_object('field', 'funding_milestone', 'old_value', OLD.funding_milestone, 'new_value', NEW.funding_milestone)
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_project_status_change
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.log_project_status_change();