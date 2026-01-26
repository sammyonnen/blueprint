-- Tighten access_requests privacy + prevent duplicates (retry)

-- 1) Ensure only admins can read access requests (PII)
DROP POLICY IF EXISTS "Anyone can check their own email request" ON public.access_requests;
DROP POLICY IF EXISTS "Admins can view access requests" ON public.access_requests;

CREATE POLICY "Admins can view access requests"
ON public.access_requests
FOR SELECT
USING (is_admin());

-- 2) Keep public insert, but restrict what can be inserted
DROP POLICY IF EXISTS "Anyone can create access requests" ON public.access_requests;

CREATE POLICY "Anyone can create access requests"
ON public.access_requests
FOR INSERT
WITH CHECK (
  status = 'pending'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
  AND email = lower(email)
);

-- 3) Enforce one request per email
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'access_requests_email_unique'
  ) THEN
    ALTER TABLE public.access_requests
      ADD CONSTRAINT access_requests_email_unique UNIQUE (email);
  END IF;
END $$;