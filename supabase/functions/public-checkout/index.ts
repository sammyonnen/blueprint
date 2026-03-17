import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const client = createClient(supabaseUrl, supabaseServiceKey)

  try {
    const url = new URL(req.url)
    const slug = url.searchParams.get('slug')
    const token = url.searchParams.get('token')

    if (!slug || !token) {
      return new Response(JSON.stringify({ error: 'Missing slug or token' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Validate subcontractor
    const { data: sub, error: subErr } = await client
      .from('subcontractors')
      .select('id, company_name, slug, public_token, email, primary_email')
      .eq('slug', slug)
      .eq('public_token', token)
      .eq('is_active', true)
      .maybeSingle()

    if (subErr || !sub) {
      return new Response(JSON.stringify({ error: 'Invalid or expired link' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // GET: return jobs for this subcontractor
    if (req.method === 'GET') {
      // Get projects assigned to this subcontractor
      const { data: projects } = await client
        .from('projects')
        .select('id, address, city, state, customer_id, system_size, project_type, customers(first_name, last_name)')
        .eq('assigned_subcontractor_id', sub.id)

      // Get events assigned to this subcontractor (directly or via project)
      const projectIds = (projects || []).map(p => p.id)
      
      let events: any[] = []
      if (projectIds.length > 0) {
        const { data: eventsData } = await client
          .from('project_events')
          .select('id, event_type, scheduled_start, scheduled_end, status, project_id, notes, inspection_result, assigned_subcontractor_company_id')
          .or(`assigned_subcontractor_company_id.eq.${sub.id},project_id.in.(${projectIds.join(',')})`)
          .not('status', 'in', '("Cancelled")')
          .order('scheduled_start', { ascending: false })
        
        events = eventsData || []
      }

      // Also get events assigned directly to this subcontractor (not via project)
      const { data: directEvents } = await client
        .from('project_events')
        .select('id, event_type, scheduled_start, scheduled_end, status, project_id, notes, inspection_result, assigned_subcontractor_company_id')
        .eq('assigned_subcontractor_company_id', sub.id)
        .not('status', 'in', '("Cancelled")')
        .order('scheduled_start', { ascending: false })

      // Merge direct events
      if (directEvents) {
        const existingIds = new Set(events.map(e => e.id))
        for (const de of directEvents) {
          if (!existingIds.has(de.id)) {
            events.push(de)
            // If project not in list, fetch it
            if (!projectIds.includes(de.project_id)) {
              const { data: extraProj } = await client
                .from('projects')
                .select('id, address, city, state, customer_id, system_size, project_type, customers(first_name, last_name)')
                .eq('id', de.project_id)
                .maybeSingle()
              if (extraProj) projects?.push(extraProj)
            }
          }
        }
      }

      return new Response(JSON.stringify({
        subcontractor: { id: sub.id, company_name: sub.company_name, email: sub.primary_email || sub.email || '' },
        projects: (projects || []).map(p => ({
          id: p.id,
          address: p.address,
          city: p.city,
          state: p.state,
          customer_name: p.customers ? `${(p.customers as any).first_name} ${(p.customers as any).last_name}` : 'Unknown',
          customer_id: p.customer_id,
          project_type: p.project_type || '',
        })),
        events: events.map(e => ({
          id: e.id,
          event_type: e.event_type,
          scheduled_start: e.scheduled_start,
          scheduled_end: e.scheduled_end,
          status: e.status,
          project_id: e.project_id,
        })),
      }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // PATCH: generate signed upload URLs for file uploads (no auth needed)
    if (req.method === 'PATCH') {
      const body = await req.json()
      const { project_id, event_id, file_names } = body

      if (!project_id || !event_id || !Array.isArray(file_names) || file_names.length === 0) {
        return new Response(JSON.stringify({ error: 'project_id, event_id, and file_names[] are required' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Verify event belongs to this subcontractor
      const { data: event } = await client
        .from('project_events')
        .select('id, project_id, assigned_subcontractor_company_id')
        .eq('id', event_id)
        .maybeSingle()

      if (!event) {
        return new Response(JSON.stringify({ error: 'Event not found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      const { data: proj } = await client
        .from('projects')
        .select('id, assigned_subcontractor_id')
        .eq('id', event.project_id)
        .maybeSingle()

      const isAssigned = event.assigned_subcontractor_company_id === sub.id ||
                         proj?.assigned_subcontractor_id === sub.id

      if (!isAssigned) {
        return new Response(JSON.stringify({ error: 'Not authorized for this event' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      const timestamp = Date.now()
      const signedUrls: { fileName: string; signedUrl: string; filePath: string }[] = []

      for (const fileName of file_names) {
        const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
        const filePath = `${project_id}/${event_id}/${timestamp}_${sanitized}`
        const { data, error: signError } = await client.storage
          .from('checkout-uploads')
          .createSignedUploadUrl(filePath)

        if (signError || !data) {
          return new Response(JSON.stringify({ error: `Failed to create upload URL for ${fileName}` }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        signedUrls.push({ fileName, signedUrl: data.signedUrl, filePath })
      }

      return new Response(JSON.stringify({ signed_urls: signedUrls }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // POST: submit checkout
    if (req.method === 'POST') {
      const body = await req.json()
      const { event_id, new_status, notes, submitter_name, expected_return_date, customer_updated, customer_update_message, response_type } = body

      if (!event_id || !submitter_name?.trim()) {
        return new Response(JSON.stringify({ error: 'event_id and submitter_name are required' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      const isPhotosOnly = new_status === 'photos_only' || response_type === 'photos_only'

      if (!isPhotosOnly && !new_status) {
        return new Response(JSON.stringify({ error: 'new_status is required for report submissions' }), {
          status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Verify event belongs to this subcontractor
      const { data: event, error: eventErr } = await client
        .from('project_events')
        .select('id, project_id, event_type, status, assigned_subcontractor_company_id')
        .eq('id', event_id)
        .maybeSingle()

      if (eventErr || !event) {
        return new Response(JSON.stringify({ error: 'Event not found' }), {
          status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Verify subcontractor owns this event
      const { data: proj } = await client
        .from('projects')
        .select('id, assigned_subcontractor_id, customer_id, address, city, lender')
        .eq('id', event.project_id)
        .maybeSingle()

      const isAssigned = event.assigned_subcontractor_company_id === sub.id || 
                         proj?.assigned_subcontractor_id === sub.id

      if (!isAssigned) {
        return new Response(JSON.stringify({ error: 'Not authorized for this event' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // For photos_only, only update photos_uploaded_at, do NOT change status
      if (isPhotosOnly) {
        await client
          .from('project_events')
          .update({ photos_uploaded_at: new Date().toISOString() })
          .eq('id', event_id)
      } else {
        // Update event status for report submissions
        const updatePayload: any = {
          status: new_status,
          status_updated_at: new Date().toISOString(),
          notes: notes?.trim() || null,
        }

        if (new_status === 'Inspection Passed' || new_status === 'Passed') {
          updatePayload.inspection_result = 'Pass'
        }
        if (new_status === 'Inspection Failed' || new_status === 'Failed') {
          updatePayload.inspection_result = 'Fail'
        }

        const { error: updateErr } = await client
          .from('project_events')
          .update(updatePayload)
          .eq('id', event_id)

        if (updateErr) {
          return new Response(JSON.stringify({ error: updateErr.message }), {
            status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
      }

      // Get customer name for activity
      const { data: customer } = await client
        .from('customers')
        .select('first_name, last_name')
        .eq('id', proj?.customer_id)
        .maybeSingle()

      const customerName = customer ? `${customer.first_name} ${customer.last_name}` : 'Unknown'

      // Normalize event type
      const eventTypeMap: Record<string, string> = {
        install: 'Install', site_survey: 'Site Survey', service: 'Service',
        correction: 'Correction', inspection: 'Inspection',
      }
      const eventType = eventTypeMap[event.event_type.toLowerCase()] || event.event_type

      // Post activity for audit trail
      const activityContent = isPhotosOnly
        ? `Job Site Checkout — Photos uploaded for ${eventType}. Submitted via public checkout link by ${submitter_name.trim()}. (${sub.company_name})`
        : `Job Site Checkout — ${eventType} → ${new_status}. @Field Ops. Submitted via public checkout link by ${submitter_name.trim()}. (${sub.company_name})`

      await client.from('activities').insert({
        customer_id: proj?.customer_id,
        project_id: event.project_id,
        activity_type: 'note',
        content: activityContent,
        metadata: {
          submission_source: 'public_link',
          subcontractor_id: sub.id,
          submitter_name: submitter_name.trim(),
          public_link_used: true,
          response_type: isPhotosOnly ? 'photos_only' : 'report_photos',
          event_type: eventType,
          new_status: isPhotosOnly ? null : new_status,
          notes: notes?.trim() || null,
          expected_return_date: expected_return_date || null,
          customer_updated: customer_updated ?? null,
          customer_update_message: customer_update_message?.trim() || null,
          inspection_result: (new_status === 'Inspection Passed' || new_status === 'Passed') ? 'Pass'
            : (new_status === 'Inspection Failed' || new_status === 'Failed') ? 'Fail' : null,
        },
      })

      // Skip automations for photos-only submissions
      if (!isPhotosOnly) {
        if (new_status === 'Inspection Failed') {
          await client.from('projects').update({ install_status: 'AHJ Inspection Failed' }).eq('id', event.project_id)
        }
        if (!customer_updated && (new_status === 'In Progress' || new_status === 'Ready for Inspection')) {
          await client.from('project_tasks').insert({
            project_id: event.project_id,
            customer_id: proj?.customer_id,
            title: 'Mid-Install Update',
            description: `${eventType} ${new_status} for ${customerName}. Customer NOT updated. Submitted via public link by ${submitter_name.trim()}.${customer_update_message ? ` Note: ${customer_update_message}` : ''}`,
            department: 'customer_service',
            assigned_department: 'customer_service',
            status: 'open',
          })
        }
      }

      // Inspection automations
      if (!isPhotosOnly && eventType === 'Inspection' && new_status === 'Failed') {
        await client.from('projects').update({ install_status: 'AHJ Inspection Failed' }).eq('id', event.project_id)
      }

      // Service close-out
      if (!isPhotosOnly && eventType === 'Service' && new_status === 'Complete') {
        await client.from('service_cases')
          .update({ status: 'complete', completed_at: new Date().toISOString() })
          .eq('project_id', event.project_id)
          .in('status', ['open', 'in_progress'])

        if (!customer_updated) {
          await client.from('project_tasks').insert({
            project_id: event.project_id,
            customer_id: proj?.customer_id,
            title: 'Service Close-out',
            description: `Service completed for ${customerName}. Customer NOT updated. Submitted via public link by ${submitter_name.trim()}.`,
            department: 'customer_service',
            assigned_department: 'customer_service',
            status: 'open',
          })
        }
      }

      // Customer update flag
      if (customer_updated === false && customer_update_message?.trim() && proj?.customer_id) {
        await client.from('customers').update({
          next_call_needed: 'Mid-Install Update',
          next_call_notes: customer_update_message.trim(),
        }).eq('id', proj.customer_id)
      }

      return new Response(JSON.stringify({
        success: true,
        customer_name: customerName,
        event_type: eventType,
        submitted_at: new Date().toISOString(),
      }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('Public checkout error:', error)
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
