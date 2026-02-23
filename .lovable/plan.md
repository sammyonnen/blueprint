

## Subcontractor Hub Webhook Setup

### Webhook URL

Once implemented, SubcontractorHub should send their project payloads to:

```
https://ujxofjtfqsdpdbgqmfcq.supabase.co/functions/v1/subcontractor-hub-webhook
```

### What gets built now

A new backend function called `subcontractor-hub-webhook` that:

1. Accepts POST requests with JSON payloads from SubcontractorHub
2. Validates the payload has the expected `event` and `data` fields
3. Logs the full payload for debugging
4. Stores the raw payload in a new `subcontractor_hub_webhooks` table for inspection
5. Returns a 200 success response so SubcontractorHub knows it was received

This is intentionally a "receive and store" implementation. The logic to parse the payload, match/create leads, and create projects will come in a follow-up based on your additional details.

### Technical details

**New database table: `subcontractor_hub_webhooks`**
- `id` (uuid, primary key)
- `event_type` (text) -- e.g. "project.created"
- `subhub_id` (text) -- the SubHub ID from the payload (e.g. "8701")
- `subhub_uuid` (text) -- the SubHub UUID
- `customer_name` (text) -- extracted from payload for quick reference
- `raw_payload` (jsonb) -- full JSON payload stored as-is
- `processed` (boolean, default false) -- flag for future processing logic
- `created_at` (timestamptz, default now())

**New edge function: `supabase/functions/subcontractor-hub-webhook/index.ts`**
- Public endpoint (no JWT required) since SubcontractorHub sends unauthenticated webhooks
- CORS headers included
- Uses service role key to insert into the database
- Extracts key identifiers (event type, subhub_id, customer name) for easy querying
- Returns `{ success: true }` on receipt

**Config update: `supabase/config.toml`**
- Add `[functions.subcontractor-hub-webhook]` with `verify_jwt = false`

