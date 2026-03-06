UPDATE public.subcontractors
SET adder_rates = jsonb_set(
  jsonb_set(
    jsonb_set(
      adder_rates,
      '{travel}',
      '{"over_125_miles": 500}'::jsonb
    ),
    '{other,small_system_under_6kw}',
    COALESCE(adder_rates->'other'->'small_system_5kw_or_less', '750'::jsonb)
  ),
  '{other}',
  (COALESCE(adder_rates->'other', '{}'::jsonb) - 'small_system_5kw_or_less') || jsonb_build_object('small_system_under_6kw', COALESCE((adder_rates->'other'->'small_system_5kw_or_less')::numeric, 750))
)
WHERE adder_rates IS NOT NULL AND adder_rates != '{}'::jsonb;