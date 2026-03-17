import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const ZAPIER_WEBHOOK_URL = "https://hooks.zapier.com/hooks/catch/20977365/up4qh3b/";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const body = await req.json();
    const {
      milestone_key,
      customer_id,
      project_id,
      payload = {},
    } = body;

    if (!milestone_key || !customer_id) {
      return new Response(
        JSON.stringify({ error: "milestone_key and customer_id required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all users subscribed to this milestone
    const { data: subscribedUsers } = await supabase
      .from("user_notification_preferences")
      .select("user_id, sms_enabled, email_enabled")
      .eq("milestone_key", milestone_key);

    if (!subscribedUsers || subscribedUsers.length === 0) {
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
        .select("system_size, panel_count, install_status, permitting_status, funding_milestone, address, sales_rep_name")
        .eq("id", project_id)
        .maybeSingle();
      project = p;
    }

    // Get profile info for each subscribed user
    const userIds = subscribedUsers.map(u => u.user_id);
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, email, first_name, last_name, phone")
      .in("id", userIds);

    const profileMap: Record<string, any> = {};
    (profiles || []).forEach(p => { profileMap[p.id] = p; });

    // Build recipients list
    const recipients = subscribedUsers.map(u => {
      const prof = profileMap[u.user_id];
      return {
        user_id: u.user_id,
        name: prof ? `${prof.first_name || ""} ${prof.last_name || ""}`.trim() : null,
        email: u.email_enabled ? prof?.email : null,
        phone: u.sms_enabled ? prof?.phone : null,
        sms_enabled: u.sms_enabled,
        email_enabled: u.email_enabled,
      };
    }).filter(r => r.email || r.phone);

    if (recipients.length === 0) {
      console.log(`Subscribers found but no contact info for ${milestone_key}`);
      return new Response(
        JSON.stringify({ skipped: true, reason: "no_contact_info" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const webhookPayload = {
      milestone_key,
      customer_id,
      project_id,
      customer_name: customer
        ? `${customer.first_name} ${customer.last_name}`
        : null,
      customer_email: customer?.email,
      customer_phone: customer?.phone,
      customer_address: customer
        ? `${customer.address}, ${customer.city || ""} ${customer.state || ""} ${customer.zip || ""}`.trim()
        : null,
      project_details: project,
      recipients,
      extra: payload,
      timestamp: new Date().toISOString(),
    };

    // Fire webhook
    const webhookResp = await fetch(ZAPIER_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(webhookPayload),
    });

    console.log(`Webhook fired for ${milestone_key}: status ${webhookResp.status}, ${recipients.length} recipients`);

    // Log the notification
    await supabase.from("milestone_notification_log").insert({
      customer_id,
      project_id: project_id || null,
      milestone_key,
      channels_fired: recipients.map(r => ({ user_id: r.user_id, sms: r.sms_enabled, email: r.email_enabled })),
      payload: webhookPayload,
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
