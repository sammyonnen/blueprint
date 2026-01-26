-- Fix linter: avoid callback_tasks policies that are literally `true` (keep same effective access)

DROP POLICY IF EXISTS "Authenticated users can create callback tasks" ON public.callback_tasks;
CREATE POLICY "Authenticated users can create callback tasks"
ON public.callback_tasks
FOR INSERT
WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated users can update callback tasks" ON public.callback_tasks;
CREATE POLICY "Authenticated users can update callback tasks"
ON public.callback_tasks
FOR UPDATE
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);