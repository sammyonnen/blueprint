import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Notification types
type NotificationType = 'proposal_sent' | 'proposal_revised' | 'message_added' | 'checkout_activity';

interface NotificationPayload {
  type: NotificationType;
  subcontractor_company_id: string;
  project_id: string;
  data?: Record<string, any>;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const payload: NotificationPayload = await req.json();
    const { type, subcontractor_company_id, project_id, data } = payload;

    // Get subcontractor email
    const { data: subcontractor, error: subError } = await supabase
      .from('subcontractors')
      .select('company_name, primary_email, email')
      .eq('id', subcontractor_company_id)
      .single();

    if (subError || !subcontractor) {
      console.error('Subcontractor not found:', subError);
      return new Response(JSON.stringify({ error: 'Subcontractor not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const recipientEmail = subcontractor.primary_email || subcontractor.email;
    if (!recipientEmail) {
      console.log('No email configured for subcontractor');
      return new Response(JSON.stringify({ message: 'No email configured' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Get project info
    const { data: project } = await supabase
      .from('projects')
      .select('address, city, state, customer_id, customers!inner(first_name, last_name)')
      .eq('id', project_id)
      .single();

    const customerData = project?.customers as any;
    const customerName = customerData 
      ? `${customerData.first_name} ${customerData.last_name}` 
      : 'Customer';
    const projectAddress = project 
      ? `${project.address}, ${project.city}, ${project.state}` 
      : 'N/A';

    // Build email content based on type
    let subject = '';
    let body = '';
    const portalUrl = Deno.env.get('PORTAL_URL') || 'https://valoa.lovable.app/portal/subcontractor';

    switch (type) {
      case 'proposal_sent':
        subject = `New Pay Proposal: ${customerName}`;
        body = `
          <h2>New Pay Proposal</h2>
          <p>Hello ${subcontractor.company_name},</p>
          <p>A new pay proposal has been sent for your review:</p>
          <ul>
            <li><strong>Customer:</strong> ${customerName}</li>
            <li><strong>Address:</strong> ${projectAddress}</li>
            <li><strong>Amount:</strong> $${data?.amount?.toLocaleString() || 'N/A'}</li>
          </ul>
          <p><a href="${portalUrl}">View in Portal</a></p>
        `;
        break;

      case 'proposal_revised':
        subject = `Revised Pay Proposal: ${customerName}`;
        body = `
          <h2>Revised Pay Proposal</h2>
          <p>Hello ${subcontractor.company_name},</p>
          <p>A pay proposal has been revised and requires your review:</p>
          <ul>
            <li><strong>Customer:</strong> ${customerName}</li>
            <li><strong>Address:</strong> ${projectAddress}</li>
            <li><strong>Updated Amount:</strong> $${data?.amount?.toLocaleString() || 'N/A'}</li>
          </ul>
          <p><a href="${portalUrl}">View in Portal</a></p>
        `;
        break;

      case 'message_added':
        subject = `New Message: ${customerName}`;
        body = `
          <h2>New Message</h2>
          <p>Hello ${subcontractor.company_name},</p>
          <p>A new message has been added to a project thread:</p>
          <ul>
            <li><strong>Customer:</strong> ${customerName}</li>
            <li><strong>Address:</strong> ${projectAddress}</li>
          </ul>
          <p>${data?.preview ? `<em>"${data.preview}"</em>` : ''}</p>
          <p><a href="${portalUrl}">View in Portal</a></p>
        `;

        // Insert activity using service role (bypasses RLS)
        if (data?.preview) {
          const senderName = data.sender_name || 'Subcontractor';
          const activityCustomerId = data.customer_id || (project as any)?.customer_id || null;
          const activityUserId = data.user_id || null;
          
          console.log('Inserting activity:', { activityCustomerId, project_id, activityUserId, senderName });
          
          const { data: insertedActivity, error: insertError } = await supabase.from('activities').insert({
            customer_id: activityCustomerId,
            project_id: project_id,
            user_id: activityUserId,
            activity_type: 'comment',
            content: `[Sub Message from ${senderName}] ${data.preview}`,
            metadata: { source: 'subcontractor_portal', subcontractor_company: subcontractor.company_name },
          }).select();
          
          if (insertError) {
            console.error('Activity insert error:', insertError);
          } else {
            console.log('Activity inserted successfully:', insertedActivity);
          }

          // Send to Zapier webhook (server-side, no CORS issues)
          const zapierWebhookUrl = 'https://hooks.zapier.com/hooks/catch/20977365/uxmn2tk/';
          try {
            const webhookRes = await fetch(zapierWebhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                customer_name: data.customer_name || customerName,
                customer_address: data.customer_address || projectAddress,
                subcontractor_name: subcontractor.company_name,
                message: data.preview,
                sender_name: senderName,
                project_id: project_id,
                timestamp: new Date().toISOString(),
              }),
            });
            console.log('Zapier webhook response:', webhookRes.status);
          } catch (webhookErr) {
            console.error('Zapier webhook error:', webhookErr);
          }
        }
        break;

      case 'checkout_activity': {
        // Insert one or more activities for checkout (bypasses RLS for subcontractors)
        const activities = data?.activities || [];
        for (const act of activities) {
          const { error: actErr } = await supabase.from('activities').insert({
            customer_id: act.customer_id,
            project_id: act.project_id,
            user_id: act.user_id,
            activity_type: act.activity_type || 'comment',
            content: act.content,
            metadata: act.metadata || {},
          });
          if (actErr) console.error('Checkout activity insert error:', actErr);
        }
        
        // Also handle tasks if provided
        const tasks = data?.tasks || [];
        for (const task of tasks) {
          const { error: taskErr } = await supabase.from('project_tasks').insert({
            project_id: task.project_id,
            customer_id: task.customer_id,
            title: task.title,
            description: task.description || null,
            department: task.department,
            assigned_department: task.department,
            status: 'open',
            created_by_id: task.created_by_id,
          });
          if (taskErr) console.error('Checkout task insert error:', taskErr);
        }

        return new Response(JSON.stringify({ success: true, message: 'Checkout activities inserted' }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      default:
        return new Response(JSON.stringify({ error: 'Invalid notification type' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
    }

    // For now, log the email (placeholder for actual email sending)
    // In production, integrate with SendGrid, Resend, or similar
    console.log('Email notification prepared:', {
      to: recipientEmail,
      subject,
      body_preview: body.substring(0, 200)
    });

    // TODO: Integrate with email provider
    // Example with Resend:
    // const resend = new Resend(Deno.env.get('RESEND_API_KEY'));
    // await resend.emails.send({
    //   from: 'notifications@valoa.solar',
    //   to: recipientEmail,
    //   subject,
    //   html: body
    // });

    return new Response(JSON.stringify({ 
      success: true, 
      message: 'Notification prepared',
      recipient: recipientEmail
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error('Error in subcontractor-notify:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
