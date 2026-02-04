import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const ZAPIER_WEBHOOK_URL = Deno.env.get('ZAPIER_FILE_UPLOAD_WEBHOOK_URL');
    if (!ZAPIER_WEBHOOK_URL) {
      throw new Error('ZAPIER_FILE_UPLOAD_WEBHOOK_URL is not configured');
    }

    // Verify auth
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    const userId = claimsData.claims.sub;

    // Parse form data
    const formData = await req.formData();
    const eventId = formData.get('event_id') as string;
    const projectId = formData.get('project_id') as string;
    const subcontractorCompanyId = formData.get('subcontractor_company_id') as string;
    const files = formData.getAll('files') as File[];

    if (!eventId || !projectId || files.length === 0) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      });
    }

    // Get project and event info for webhook payload
    const { data: project } = await supabase
      .from('projects')
      .select('address, city, state, customers!inner(first_name, last_name)')
      .eq('id', projectId)
      .single();

    const { data: event } = await supabase
      .from('project_events')
      .select('event_type, scheduled_start')
      .eq('id', eventId)
      .single();

    const { data: subcontractor } = await supabase
      .from('subcontractors')
      .select('company_name')
      .eq('id', subcontractorCompanyId)
      .single();

    // Convert files to base64 for webhook
    const fileData = await Promise.all(
      files.map(async (file) => {
        const buffer = await file.arrayBuffer();
        const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
        return {
          filename: file.name,
          content_type: file.type,
          size: file.size,
          base64_data: base64
        };
      })
    );

    // Send to Zapier webhook
    const customerData = project?.customers as any;
    const webhookPayload = {
      event_id: eventId,
      project_id: projectId,
      subcontractor_company_id: subcontractorCompanyId,
      subcontractor_name: subcontractor?.company_name,
      customer_name: customerData ? `${customerData.first_name} ${customerData.last_name}` : null,
      project_address: project?.address,
      project_city: project?.city,
      project_state: project?.state,
      event_type: event?.event_type,
      event_date: event?.scheduled_start,
      uploaded_by_user_id: userId,
      uploaded_at: new Date().toISOString(),
      files: fileData.map(f => ({
        filename: f.filename,
        content_type: f.content_type,
        size: f.size,
        // Include base64 for Zapier to handle upload to Google Drive
        data: f.base64_data
      }))
    };

    const webhookResponse = await fetch(ZAPIER_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload)
    });

    if (!webhookResponse.ok) {
      console.error('Zapier webhook failed:', await webhookResponse.text());
      throw new Error('Failed to send files to external storage');
    }

    return new Response(JSON.stringify({ 
      success: true, 
      message: `${files.length} file(s) uploaded successfully`
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in subcontractor-file-upload:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
