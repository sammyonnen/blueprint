-- Add adder_rates column to subcontractors table for storing pricing information
ALTER TABLE public.subcontractors 
ADD COLUMN IF NOT EXISTS adder_rates jsonb DEFAULT '{}';

-- Add subcontractor_type column to distinguish between subcontractors and third-party partners
ALTER TABLE public.subcontractors 
ADD COLUMN IF NOT EXISTS subcontractor_type text DEFAULT 'subcontractor';

-- Update existing record to be a partner
UPDATE public.subcontractors 
SET subcontractor_type = 'partner' 
WHERE company_name ILIKE '%GOOPWR%' OR company_name ILIKE '%GOODPWR%';

-- Insert Solar Star Power as a subcontractor with adder rates from the PDF
INSERT INTO public.subcontractors (
  company_name, 
  contact_name, 
  email, 
  phone, 
  service_area, 
  is_active,
  subcontractor_type,
  adder_rates
) VALUES (
  'Solar Star Power',
  'Liuba Hernandez',
  'ssprojects@solarstarp.com',
  '(786) 715-8688',
  'Illinois / STL',
  true,
  'subcontractor',
  '{
    "main_rates": {
      "ppw": 0.37,
      "ppp": 150
    },
    "batteries": {
      "enphase_consumption_only": 1000,
      "enphase_full_backup": 3200,
      "enphase_partial_backup": 2500,
      "enphase_additional_battery": 1000,
      "solaredge_consumption_only": 1000,
      "solaredge_full_backup": 3200,
      "solaredge_partial_backup": 2500,
      "solaredge_additional_battery": 1000,
      "tesla_consumption_only": null,
      "tesla_full_backup": 2800,
      "tesla_partial_backup": 2000,
      "tesla_additional_battery": 1000
    },
    "electrical_upgrades": {
      "production_meter": 100,
      "mpu_upgrade_220_225a": 2800,
      "8_circuit_sub_panel": 400,
      "interior_sub_panel_100a": 1500,
      "interior_sub_panel_200a": 2800,
      "ground_mount_ppw": 0.4,
      "breaker_de_rate": 400
    },
    "site_adders": {
      "soft_trenching_per_ft": 20,
      "hard_trenching_per_ft": 27
    },
    "travel": {
      "tier_1_75_124_miles": 300,
      "tier_2_125_199_miles": 500,
      "tier_3_200_plus_miles": 1000
    },
    "other": {
      "detach_ppw": 0.15,
      "re_set_ppw": 0.5,
      "critter_guard_ppw": 0.05,
      "skirt_ppw": 0.05,
      "small_system_5kw_or_less": 750,
      "dry_run": 750,
      "h_frame": 500
    }
  }'::jsonb
);