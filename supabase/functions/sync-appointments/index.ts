import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Step 1: Find all monday_appointments without customer_id
    const { data: orphanedAppointments, error: fetchError } = await supabase
      .from("monday_appointments")
      .select("id, name, status, location")
      .is("customer_id", null);

    if (fetchError) throw fetchError;

    console.log(`Found ${orphanedAppointments?.length || 0} orphaned appointments`);

    let linkedCount = 0;
    let createdCount = 0;
    let syncedStatusCount = 0;

    // Get IMPACC lead source for new customers
    const { data: leadSource } = await supabase
      .from("lead_sources")
      .select("id")
      .eq("name", "IMPACC")
      .single();

    for (const appt of orphanedAppointments || []) {
      if (!appt.name) continue;

      const nameParts = appt.name.trim().split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ") || "";

      // Try to find existing customer by name match
      const { data: existingCustomers } = await supabase
        .from("customers")
        .select("id")
        .ilike("first_name", firstName)
        .ilike("last_name", lastName.length > 0 ? lastName : firstName)
        .limit(1);

      let customerId: string | null = null;

      if (existingCustomers && existingCustomers.length > 0) {
        // Link to existing customer
        customerId = existingCustomers[0].id;
        linkedCount++;
        console.log(`Linking ${appt.name} to existing customer ${customerId}`);
      } else {
        // Create new customer
        const { data: newCustomer, error: createError } = await supabase
          .from("customers")
          .insert({
            first_name: firstName || "Unknown",
            last_name: lastName || "Customer",
            address: appt.location || "TBD",
            lead_source_id: leadSource?.id || null,
            lead_status: appt.status || "Scheduled",
            is_lead: true,
          })
          .select("id")
          .single();

        if (createError) {
          console.error(`Error creating customer for ${appt.name}:`, createError);
          continue;
        }

        customerId = newCustomer?.id || null;
        createdCount++;
        console.log(`Created new customer for ${appt.name}: ${customerId}`);
      }

      // Update the appointment with the customer_id
      if (customerId) {
        const { error: updateError } = await supabase
          .from("monday_appointments")
          .update({ customer_id: customerId })
          .eq("id", appt.id);

        if (updateError) {
          console.error(`Error updating appointment ${appt.id}:`, updateError);
        }

        // Sync location to customer address if customer has TBD address
        if (appt.location && appt.location !== 'TBD' && appt.location.trim() !== '') {
          const { data: cust } = await supabase
            .from("customers")
            .select("address")
            .eq("id", customerId)
            .single();

          if (cust && (!cust.address || cust.address === 'TBD' || cust.address === 'tbd')) {
            await supabase
              .from("customers")
              .update({ address: appt.location })
              .eq("id", customerId);
            console.log(`Updated address for customer ${customerId} to ${appt.location}`);
          }
        }
      }
    }

    // Step 2: Sync all statuses from monday_appointments to customers.lead_status
    const { data: allAppointments, error: allError } = await supabase
      .from("monday_appointments")
      .select("id, customer_id, status")
      .not("customer_id", "is", null)
      .not("status", "is", null);

    if (allError) throw allError;

    for (const appt of allAppointments || []) {
      const { error: syncError } = await supabase
        .from("customers")
        .update({ lead_status: appt.status })
        .eq("id", appt.customer_id);

      if (!syncError) {
        syncedStatusCount++;
      }
    }

    console.log(`Sync complete: ${linkedCount} linked, ${createdCount} created, ${syncedStatusCount} statuses synced`);

    return new Response(
      JSON.stringify({
        success: true,
        linked: linkedCount,
        created: createdCount,
        statusesSynced: syncedStatusCount,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Sync error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
