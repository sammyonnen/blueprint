import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Monday.com column ID mapping - these will be configured via environment or hardcoded
const COLUMN_MAPPING = {
  STATUS_COLUMN_ID: Deno.env.get("MONDAY_STATUS_COLUMN_ID") || "status",
  DATE_COLUMN_ID: Deno.env.get("MONDAY_DATE_COLUMN_ID") || "date",
  TIME_COLUMN_ID: Deno.env.get("MONDAY_TIME_COLUMN_ID") || "hour",
  REP_COLUMN_ID: Deno.env.get("MONDAY_REP_COLUMN_ID") || "person",
  LOCATION_COLUMN_ID: Deno.env.get("MONDAY_LOCATION_COLUMN_ID") || "location",
  CALL_CENTER_NOTES_ID: Deno.env.get("MONDAY_CALL_CENTER_NOTES_ID") || "call_center_notes",
  REP_NOTES_ID: Deno.env.get("MONDAY_REP_NOTES_ID") || "rep_notes",
  LANGUAGE_ID: Deno.env.get("MONDAY_LANGUAGE_ID") || "language",
};

interface MondayItem {
  id: string;
  name: string;
  column_values: Array<{
    id: string;
    text: string;
    value: string | null;
  }>;
}

async function fetchMondayItem(boardId: string, itemId: string, apiToken: string): Promise<MondayItem | null> {
  const query = `
    query {
      items(ids: [${itemId}]) {
        id
        name
        column_values {
          id
          text
          value
        }
      }
    }
  `;

  const response = await fetch("https://api.monday.com/v2", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": apiToken,
    },
    body: JSON.stringify({ query }),
  });

  if (!response.ok) {
    console.error("Monday API error:", response.status, await response.text());
    return null;
  }

  const data = await response.json();
  
  if (data.errors) {
    console.error("Monday GraphQL errors:", data.errors);
    return null;
  }

  return data.data?.items?.[0] || null;
}

function extractColumnValue(item: MondayItem, columnId: string): string | null {
  const column = item.column_values.find(c => c.id === columnId);
  return column?.text || null;
}

function extractDateValue(item: MondayItem, columnId: string): string | null {
  const column = item.column_values.find(c => c.id === columnId);
  if (!column?.value) return null;
  
  try {
    const parsed = JSON.parse(column.value);
    return parsed.date || null;
  } catch {
    return column.text || null;
  }
}

function extractTimeValue(item: MondayItem, columnId: string): string | null {
  const column = item.column_values.find(c => c.id === columnId);
  if (!column?.value) return null;
  
  try {
    const parsed = JSON.parse(column.value);
    return parsed.time || parsed.hour || null;
  } catch {
    return column.text || null;
  }
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    
    // Handle Monday's webhook verification challenge
    if (body.challenge) {
      console.log("Responding to Monday webhook challenge");
      return new Response(JSON.stringify({ challenge: body.challenge }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log("Received Monday webhook:", JSON.stringify(body, null, 2));

    const event = body.event;
    if (!event) {
      return new Response(JSON.stringify({ error: "No event in payload" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { boardId, pulseId: itemId } = event;
    
    if (!boardId || !itemId) {
      return new Response(JSON.stringify({ error: "Missing boardId or itemId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get Monday API token
    const mondayToken = Deno.env.get("MONDAY_API_TOKEN");
    if (!mondayToken) {
      console.error("MONDAY_API_TOKEN not configured");
      return new Response(JSON.stringify({ error: "Server configuration error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch full item from Monday
    const item = await fetchMondayItem(boardId.toString(), itemId.toString(), mondayToken);
    
    if (!item) {
      // Return 500 so Monday retries
      return new Response(JSON.stringify({ error: "Failed to fetch item from Monday" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract field values
    const appointmentData = {
      monday_item_id: item.id,
      monday_board_id: boardId.toString(),
      name: item.name,
      status: extractColumnValue(item, COLUMN_MAPPING.STATUS_COLUMN_ID),
      appointment_date: extractDateValue(item, COLUMN_MAPPING.DATE_COLUMN_ID),
      appointment_time: extractTimeValue(item, COLUMN_MAPPING.TIME_COLUMN_ID),
      assigned_rep: extractColumnValue(item, COLUMN_MAPPING.REP_COLUMN_ID),
      location: extractColumnValue(item, COLUMN_MAPPING.LOCATION_COLUMN_ID),
      call_center_notes: extractColumnValue(item, COLUMN_MAPPING.CALL_CENTER_NOTES_ID),
      rep_notes: extractColumnValue(item, COLUMN_MAPPING.REP_NOTES_ID),
      language: extractColumnValue(item, COLUMN_MAPPING.LANGUAGE_ID),
      raw_monday: item,
      updated_at: new Date().toISOString(),
    };

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if we need to create a customer
    let customerId: string | null = null;
    
    // Try to find existing appointment to get customer_id
    const { data: existingAppointment } = await supabase
      .from("monday_appointments")
      .select("customer_id")
      .eq("monday_item_id", item.id)
      .single();

    if (existingAppointment?.customer_id) {
      customerId = existingAppointment.customer_id;
    } else if (item.name) {
      // Create a new customer from the appointment
      const nameParts = item.name.split(" ");
      const firstName = nameParts[0] || "Unknown";
      const lastName = nameParts.slice(1).join(" ") || "Customer";
      
      // Get IMPACC lead source
      const { data: leadSource } = await supabase
        .from("lead_sources")
        .select("id")
        .eq("name", "IMPACC")
        .single();

      const { data: newCustomer, error: customerError } = await supabase
        .from("customers")
        .insert({
          first_name: firstName,
          last_name: lastName,
          address: appointmentData.location || "TBD",
          lead_source_id: leadSource?.id || null,
          lead_status: "Scheduled",
          is_lead: true,
        })
        .select("id")
        .single();

      if (customerError) {
        console.error("Error creating customer:", customerError);
      } else {
        customerId = newCustomer?.id || null;
      }
    }

    // Upsert appointment (idempotent)
    const { error: upsertError } = await supabase
      .from("monday_appointments")
      .upsert(
        {
          ...appointmentData,
          customer_id: customerId,
        },
        {
          onConflict: "monday_item_id",
        }
      );

    if (upsertError) {
      console.error("Error upserting appointment:", upsertError);
      return new Response(JSON.stringify({ error: "Database error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Also create/update in the main appointments table if we have a customer and date
    if (customerId && appointmentData.appointment_date) {
      const scheduledAt = appointmentData.appointment_time 
        ? `${appointmentData.appointment_date}T${appointmentData.appointment_time}`
        : `${appointmentData.appointment_date}T09:00:00`;

      await supabase
        .from("appointments")
        .upsert(
          {
            customer_id: customerId,
            scheduled_at: scheduledAt,
            type: "consultation",
            status: appointmentData.status?.toLowerCase() === "sold" ? "completed" : "scheduled",
            notes: `Monday Item: ${item.name}\n${appointmentData.call_center_notes || ""}`,
          },
          {
            onConflict: "customer_id,scheduled_at",
            ignoreDuplicates: true,
          }
        );
    }

    console.log("Successfully processed Monday webhook for item:", item.id);

    return new Response(JSON.stringify({ success: true, itemId: item.id }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Webhook processing error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});