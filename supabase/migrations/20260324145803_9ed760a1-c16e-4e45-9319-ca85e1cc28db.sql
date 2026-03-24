UPDATE pay_proposals
SET 
  proposed_amount = 8700,
  line_items = '[{"name":"Base Install Rate","amount":5700,"rateType":"38 panels"},{"name":"Enphase: IQ Battery 5P-1P-NA-DOM","amount":2500,"rateType":"full backup"},{"name":"over 125 miles","amount":500,"rateType":"matched"}]'::jsonb,
  updated_at = now()
WHERE id = '0441783f-3405-46dc-8ede-479e1caf0b48';