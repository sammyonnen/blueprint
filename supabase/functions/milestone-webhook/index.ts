import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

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

    // Get webhook config
    const { data: config } = await supabase
      .from("milestone_webhook_config")
      .select("webhook_url, is_active")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (!config?.webhook_url) {
      console.log("No active webhook configured, skipping");
      return new Response(
        JSON.stringify({ skipped: true, reason: "no_active_webhook" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get customer info
    const { data: customer } = await supabase
      .from("customers")
      .select("first_name, last_name, email, phone, address, city, state, zip")
      .eq("id", customer_id)
      .maybeSingle();

    // Get notification preferences for this customer + milestone
    const { data: prefs } = await supabase
      .from("milestone_notification_preferences")
      .select("sms_enabled, email_enabled")
      .eq("customer_id", customer_id)
      .eq("milestone_key", milestone_key)
      .maybeSingle();

    const channels: string[] = [];
    if (prefs?.sms_enabled) channels.push("sms");
    if (prefs?.email_enabled) channels.push("email");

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
      channels,
      sms_enabled: prefs?.sms_enabled ?? false,
      email_enabled: prefs?.email_enabled ?? false,
      project_details: project,
      extra: payload,
      timestamp: new Date().toISOString(),
    };

    // Fire webhook
    const webhookResp = await fetch(config.webhook_url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(webhookPayload),
    });

    console.log(`Webhook fired for ${milestone_key}: status ${webhookResp.status}`);

    // Log the notification
    await supabase.from("milestone_notification_log").insert({
      customer_id,
      project_id: project_id || null,
      milestone_key,
      channels_fired: channels,
      payload: webhookPayload,
    });

    return new Response(
      JSON.stringify({ success: true, milestone_key, channels }),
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
