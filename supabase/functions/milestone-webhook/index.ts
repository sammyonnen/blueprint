import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Status update milestones all go to the same webhook
const STATUS_WEBHOOK = "https://hooks.zapier.com/hooks/catch/20977365/up4qh3b/";

// Event milestones route to their own webhooks
const EVENT_WEBHOOKS: Record<string, string> = {
  NEW_PROJECT: "https://hooks.zapier.com/hooks/catch/20977365/u03jytr/",
  OUTBOUND_CALL_LOGGED: "https://hooks.zapier.com/hooks/catch/20977365/up47nyw/",
  PLANS_UPLOADED: "https://hooks.zapier.com/hooks/catch/20977365/ux2kvzg",
  PLANS_APPROVED: "https://hooks.zapier.com/hooks/catch/20977365/ux2gh6a",
  PLANS_REJECTED: "https://hooks.zapier.com/hooks/catch/20977365/ux2gh6a",
  EVENT_SCHEDULED: "https://hooks.zapier.com/hooks/catch/20977365/u08qgma/",
  // Legacy keys that map to EVENT_SCHEDULED
  SITE_SURVEY_SCHEDULED: "https://hooks.zapier.com/hooks/catch/20977365/u08qgma/",
  INSPECTION_SCHEDULED: "https://hooks.zapier.com/hooks/catch/20977365/u08qgma/",
};

const STATUS_KEYS = new Set([
  "SITE_SURVEY_COMPLETE", "PERMIT_APPROVED", "INSTALL_COMPLETE",
  "INSPECTION_PASSED", "INSPECTION_FAILED", "PTO_APPROVED", "FUNDING_COMPLETE",
]);

function getWebhookUrl(milestoneKey: string): string {
  if (STATUS_KEYS.has(milestoneKey)) return STATUS_WEBHOOK;
  return EVENT_WEBHOOKS[milestoneKey] || STATUS_WEBHOOK;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const body = await req.json();
    const { milestone_key, customer_id, project_id, payload = {} } = body;

    if (!milestone_key || !customer_id) {
      return new Response(
        JSON.stringify({ error: "milestone_key and customer_id required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all users subscribed to this milestone (also check EVENT_SCHEDULED for legacy keys)
    const keysToCheck = [milestone_key];
    if (milestone_key === "SITE_SURVEY_SCHEDULED" || milestone_key === "INSPECTION_SCHEDULED") {
      keysToCheck.push("EVENT_SCHEDULED");
    }

    const { data: subscribedUsers } = await supabase
      .from("user_notification_preferences")
      .select("user_id, sms_enabled, email_enabled, milestone_key")
      .in("milestone_key", keysToCheck);

    // Deduplicate by user_id, merging channels
    const userMap: Record<string, { sms: boolean; email: boolean }> = {};
    (subscribedUsers || []).forEach((u: any) => {
      if (!userMap[u.user_id]) {
        userMap[u.user_id] = { sms: false, email: false };
      }
      if (u.sms_enabled) userMap[u.user_id].sms = true;
      if (u.email_enabled) userMap[u.user_id].email = true;
    });

    const userIds = Object.keys(userMap);
    if (userIds.length === 0) {
      console.log(`No users subscribed to ${milestone_key}, skipping`);
      return new Response(
        JSON.stringify({ skipped: true, reason: "no_subscribers" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get customer info
    const { data: customer } = await supabase
      .from("customers")
      .select("first_name, last_name, email, phone, address, city, state, zip")
      .eq("id", customer_id)
      .maybeSingle();

    // Get project info if available
    let project: any = null;
    if (project_id) {
      const { data: p } = await supabase
        .from("projects")
        .select("system_size, panel_count, install_status, permitting_status, funding_milestone, address, sales_rep_name, lender, project_type")
        .eq("id", project_id)
        .maybeSingle();
      project = p;
    }

    // Get profile info for each subscribed user
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, email, first_name, last_name, phone")
      .in("id", userIds);

    const profileMap: Record<string, any> = {};
    (profiles || []).forEach((p: any) => { profileMap[p.id] = p; });

    // Normalize phone to E.164 format
    function toE164(phone: string | null | undefined): string | null {
      if (!phone) return null;
      const digits = phone.replace(/\D/g, '');
      if (digits.length === 10) return `+1${digits}`;
      if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
      if (digits.startsWith('+')) return phone;
      return `+${digits}`;
    }

    // Build recipients list
    const recipients = userIds.map(uid => {
      const prof = profileMap[uid];
      const channels = userMap[uid];
      return {
        user_id: uid,
        user_name: prof ? `${prof.first_name || ""} ${prof.last_name || ""}`.trim() : null,
        user_email: channels.email ? prof?.email : null,
        user_phone: channels.sms ? toE164(prof?.phone) : null,
        sms_enabled: channels.sms,
        email_enabled: channels.email,
      };
    }).filter(r => r.user_email || r.user_phone);

    if (recipients.length === 0) {
      console.log(`Subscribers found but no contact info for ${milestone_key}`);
      return new Response(
        JSON.stringify({ skipped: true, reason: "no_contact_info" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const customerName = customer
      ? `${customer.first_name} ${customer.last_name}`
      : null;
    const customerAddress = customer
      ? `${customer.address}, ${customer.city || ""} ${customer.state || ""} ${customer.zip || ""}`.trim()
      : null;

    const webhookUrl = getWebhookUrl(milestone_key);
    const isStatusWebhook = STATUS_KEYS.has(milestone_key);

    const results = [];

    if (isStatusWebhook) {
      // For status webhooks, send ALL subscribers in a single payload
      const allEmails = recipients
        .filter(r => r.email_enabled && r.user_email)
        .map(r => r.user_email);
      const allPhones = recipients
        .filter(r => r.sms_enabled && r.user_phone)
        .map(r => r.user_phone);

      const webhookPayload = {
        trigger_type: milestone_key,
        milestone: milestone_key,
        subscriber_emails: allEmails,
        subscriber_phones: allPhones,
        subscriber_count: recipients.length,
        subscribers: recipients.map(r => ({
          name: r.user_name,
          email: r.user_email,
          phone: r.user_phone,
          sms_enabled: r.sms_enabled,
          email_enabled: r.email_enabled,
        })),
        customer_id,
        customer_name: customerName,
        customer_address: customerAddress,
        customer_phone: toE164(customer?.phone),
        customer_email: customer?.email,
        project_id,
        project_type: project?.project_type || 'unknown',
        project: project ? {
          system_size: project.system_size ? `${project.system_size} kW` : null,
          lender: project.lender,
          install_status: project.install_status,
          permitting_status: project.permitting_status,
          funding_milestone: project.funding_milestone,
          project_type: project.project_type,
        } : null,
        ...payload,
        timestamp: new Date().toISOString(),
      };

      try {
        const resp = await fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(webhookPayload),
        });
        results.push({ type: "batch", status: resp.status, recipient_count: recipients.length });
        console.log(`Status webhook fired for ${milestone_key} with ${recipients.length} subscribers: ${resp.status}`);
      } catch (e) {
        console.error(`Failed to fire status webhook for ${milestone_key}:`, e);
        results.push({ type: "batch", status: "error" });
      }
    } else {
      // For event webhooks, fire separately per user
      for (const recipient of recipients) {
        const webhookPayload = {
          trigger_type: milestone_key,
          milestone: milestone_key,
          user_name: recipient.user_name,
          user_email: recipient.user_email,
          user_phone: recipient.user_phone,
          email_enabled: recipient.email_enabled,
          sms_enabled: recipient.sms_enabled,
          customer_id,
          customer_name: customerName,
          customer_address: customerAddress,
          customer_phone: toE164(customer?.phone),
          customer_email: customer?.email,
          project_id,
          project_type: project?.project_type || 'unknown',
          project: project ? {
            system_size: project.system_size ? `${project.system_size} kW` : null,
            lender: project.lender,
            install_status: project.install_status,
            permitting_status: project.permitting_status,
            funding_milestone: project.funding_milestone,
            project_type: project.project_type,
          } : null,
          ...payload,
          timestamp: new Date().toISOString(),
        };

        try {
          const resp = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(webhookPayload),
          });
          results.push({ user_id: recipient.user_id, status: resp.status });
          console.log(`Webhook fired for ${milestone_key} to ${recipient.user_name}: ${resp.status}`);
        } catch (e) {
          console.error(`Failed to fire webhook for ${recipient.user_name}:`, e);
          results.push({ user_id: recipient.user_id, status: "error" });
        }
      }
    }

    // Log the notification
    await supabase.from("milestone_notification_log").insert({
      customer_id,
      project_id: project_id || null,
      milestone_key,
      channels_fired: recipients.map(r => ({ user_id: r.user_id, sms: r.sms_enabled, email: r.email_enabled })),
      payload: { webhook_url: webhookUrl, results },
    });

    return new Response(
      JSON.stringify({ success: true, milestone_key, recipient_count: recipients.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Milestone webhook error:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
