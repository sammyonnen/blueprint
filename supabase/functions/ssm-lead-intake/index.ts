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
    const body = await req.json();

    // Parse the payload – support both flat keys and nested
    const name = (body.Name || body.name || "").trim();
    const email = (body.Email || body.email || "").trim();
    const phone = (body.Phone || body.phone || "").trim();
    const address = (body.Address || body.address || "").trim();
    const city = (body.City || body.city || "").trim();
    const state = (body.State || body.state || "").trim();
    const zip = (body.Zip || body.zip || "").trim();
    const market = (body.Market || body.market || "").trim();

    if (!name || !address) {
      return new Response(
        JSON.stringify({ error: "Name and Address are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Split name into first/last
    const nameParts = name.split(/\s+/);
    const firstName = nameParts[0] || "";
    const lastName = nameParts.slice(1).join(" ") || "";

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Look up the lead source id for "Simple Solar Marketing"
    const { data: sourceData } = await supabase
      .from("lead_sources")
      .select("id")
      .eq("name", "Simple Solar Marketing")
      .single();

    const leadSourceId = sourceData?.id || null;

    // Check for duplicate by address + name (case-insensitive)
    const { data: existing } = await supabase
      .from("customers")
      .select("id")
      .ilike("address", address)
      .ilike("first_name", firstName)
      .ilike("last_name", lastName || "%")
      .limit(1);

    if (existing && existing.length > 0) {
      return new Response(
        JSON.stringify({ success: true, duplicate: true, customer_id: existing[0].id }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Map market string to office
    let office: string | null = null;
    const marketLower = market.toLowerCase();
    if (marketLower.includes("kansas") || marketLower.includes("kc")) {
      office = "Kansas City";
    } else if (marketLower.includes("wichita")) {
      office = "Wichita";
    } else if (marketLower.includes("illinois") || marketLower.includes("il")) {
      office = "Illinois";
    }

    const { data: customer, error } = await supabase
      .from("customers")
      .insert({
        first_name: firstName,
        last_name: lastName,
        email: email || null,
        phone: phone || null,
        address,
        city: city || null,
        state: state || null,
        zip: zip || null,
        office,
        lead_source_id: leadSourceId,
        lead_status: "New Lead",
        is_lead: true,
      })
      .select("id")
      .single();

    if (error) {
      console.error("Insert error:", error);
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, customer_id: customer.id }),
      { status: 201, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("SSM lead intake error:", err);
    return new Response(
      JSON.stringify({ error: "Invalid request" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
