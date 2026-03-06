const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { customer_name, customer_address, rejection_notes } = body;

    console.log("Sending to Zapier:", { customer_name, customer_address, rejection_notes });

    const zapierResponse = await fetch("https://hooks.zapier.com/hooks/catch/20977365/ux2gh6a/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_name: customer_name || "",
        customer_address: customer_address || "",
        rejection_notes: rejection_notes || "",
      }),
    });

    const responseText = await zapierResponse.text();
    console.log("Zapier response status:", zapierResponse.status, "body:", responseText);

    return new Response(JSON.stringify({ success: true, zapier_status: zapierResponse.status }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Webhook proxy error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
