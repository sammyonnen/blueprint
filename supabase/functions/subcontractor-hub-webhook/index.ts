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

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const payload = await req.json();
    console.log("SubcontractorHub webhook received:", JSON.stringify(payload));

    // Support both wrapped { event, data } and flat payload formats
    const isWrapped = payload.event && payload.data;
    const data = isWrapped ? payload.data : payload;
    const eventType = isWrapped ? payload.event : "project.created";

    const subhubId = String(data.subhub_id || data.id || "");
    const subhubUuid = data.subhub_uuid || data.uuid || null;

    // Extract customer name - flat format has first_name/last_name at top level
    const customerName = [
      data.first_name || data.homeowner?.first_name,
      data.last_name || data.homeowner?.last_name,
    ].filter(Boolean).join(" ") || null;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error } = await supabase
      .from("subcontractor_hub_webhooks")
      .insert({
        event_type: eventType,
        subhub_id: subhubId,
        subhub_uuid: subhubUuid,
        customer_name: customerName,
        raw_payload: payload,
      });

    if (error) {
      console.error("Failed to store webhook:", error);
      return new Response(
        JSON.stringify({ success: false, error: error.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Webhook processing error:", err);
    return new Response(
      JSON.stringify({ success: false, error: "Invalid payload" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
