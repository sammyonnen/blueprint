
ALTER TABLE public.project_messages 
ADD COLUMN event_id UUID REFERENCES public.project_events(id) ON DELETE SET NULL;

-- Backfill: for projects with exactly one event, set event_id on existing messages
UPDATE public.project_messages pm
SET event_id = (
  SELECT pe.id 
  FROM public.project_events pe 
  WHERE pe.project_id = pm.project_id
)
WHERE pm.event_id IS NULL
AND (SELECT COUNT(*) FROM public.project_events pe WHERE pe.project_id = pm.project_id) = 1;
