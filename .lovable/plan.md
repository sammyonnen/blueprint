

# Fix File Uploads to Zapier via Storage URLs

## Problem
Zapier webhooks cannot handle binary file data directly -- neither as FormData multipart uploads nor as base64 JSON. This is why you see "Exists but not shown" in Zapier. Zapier needs **URLs** it can download files from.

## Solution
Upload files to a storage bucket first, generate public URLs, then send those URLs to Zapier. Zapier can then download from the URLs and save to Google Drive.

## Steps

### 1. Create a public storage bucket
Create a `checkout-uploads` storage bucket with a policy allowing authenticated users to upload, and public read access so Zapier can download the files.

### 2. Update JobSiteCheckoutDialog.tsx
Instead of sending files directly to Zapier:
- Upload each file to the `checkout-uploads` bucket using the Supabase storage API (path: `{project_id}/{event_id}/{filename}`)
- Collect the resulting public URLs
- Send a single JSON POST to the Zapier webhook containing metadata + an array of file URLs
- Use `mode: "no-cors"` for the Zapier call as before

### 3. Remove the unused edge function
The `subcontractor-file-upload` edge function is no longer needed since we handle everything client-side (upload to storage, then webhook with URLs).

## Technical Details

**Storage path structure:** `checkout-uploads/{project_id}/{event_id}/{timestamp}_{filename}`

**Zapier payload format:**
```text
{
  customer_name: "...",
  project_address: "...",
  event_type: "...",
  event_id: "...",
  project_id: "...",
  subcontractor_company_id: "...",
  timestamp: "...",
  file_urls: [
    "https://...supabase.co/storage/v1/object/public/checkout-uploads/...",
    "https://...supabase.co/storage/v1/object/public/checkout-uploads/..."
  ]
}
```

This gives Zapier clean, downloadable URLs it can use in a "Upload File" step to Google Drive.
