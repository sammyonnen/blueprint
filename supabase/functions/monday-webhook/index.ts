import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Monday.com column ID mapping - configure these to match your board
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

interface ColumnValue {
  id: string;
  text?: string;
  value?: string | null;
}

function extractColumnText(columnValues: Record<string, ColumnValue> | ColumnValue[], columnId: string): string | null {
  if (Array.isArray(columnValues)) {
    const col = columnValues.find(c => c.id === columnId);
    return col?.text || null;
  }
  return columnValues[columnId]?.text || null;
}

function extractDateValue(columnValues: Record<string, ColumnValue> | ColumnValue[], columnId: string): string | null {
  let value: string | null = null;
  
  if (Array.isArray(columnValues)) {
    const col = columnValues.find(c => c.id === columnId);
    value = col?.value || col?.text || null;
  } else {
    value = columnValues[columnId]?.value || columnValues[columnId]?.text || null;
  }
  
  if (!value) return null;
  
  try {
    const parsed = JSON.parse(value);
    return parsed.date || null;
  } catch {
    // If it's not JSON, try to use the text value directly
    return value;
  }
}

function extractTimeValue(columnValues: Record<string, ColumnValue> | ColumnValue[], columnId: string): string | null {
  let value: string | null = null;
  
  if (Array.isArray(columnValues)) {
    const col = columnValues.find(c => c.id === columnId);
    value = col?.value || col?.text || null;
  } else {
    value = columnValues[columnId]?.value || columnValues[columnId]?.text || null;
  }
  
  if (!value) return null;
  
  try {
    const parsed = JSON.parse(value);
    return parsed.time || parsed.hour || null;
  } catch {
    return value;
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

    const { boardId, pulseId: itemId, pulseName: itemName } = event;
    
    if (!boardId || !itemId) {
      return new Response(JSON.stringify({ error: "Missing boardId or itemId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Extract column values from webhook payload
    // Monday can send column values in different formats depending on webhook config
    const columnValues = event.columnValues || body.payload?.columnValues || {};
    
    // Build appointment data from webhook payload
    // lead_source is stored directly for analytics/reporting - defaults to IMPACC
    const appointmentData = {
      monday_item_id: String(itemId),
      monday_board_id: String(boardId),
      name: itemName || event.itemName || null,
      status: extractColumnText(columnValues, COLUMN_MAPPING.STATUS_COLUMN_ID) || event.value?.label?.text || null,
      appointment_date: extractDateValue(columnValues, COLUMN_MAPPING.DATE_COLUMN_ID),
      appointment_time: extractTimeValue(columnValues, COLUMN_MAPPING.TIME_COLUMN_ID),
      assigned_rep: extractColumnText(columnValues, COLUMN_MAPPING.REP_COLUMN_ID),
      location: extractColumnText(columnValues, COLUMN_MAPPING.LOCATION_COLUMN_ID),
      call_center_notes: extractColumnText(columnValues, COLUMN_MAPPING.CALL_CENTER_NOTES_ID),
      rep_notes: extractColumnText(columnValues, COLUMN_MAPPING.REP_NOTES_ID),
      language: extractColumnText(columnValues, COLUMN_MAPPING.LANGUAGE_ID),
      lead_source: "IMPACC", // All Monday appointments come from IMPACC
      raw_monday: body,
      updated_at: new Date().toISOString(),
    };

    // If this is a status change event, extract the new status
    if (event.columnId === COLUMN_MAPPING.STATUS_COLUMN_ID && event.value?.label?.text) {
      appointmentData.status = event.value.label.text;
    }

    console.log("Parsed appointment data:", JSON.stringify(appointmentData, null, 2));

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Check if we need to create a customer
    let customerId: string | null = null;
    let previousStatus: string | null = null;
    
    // Try to find existing appointment to get customer_id and current status
    const { data: existingAppointment } = await supabase
      .from("monday_appointments")
      .select("id, customer_id, status")
      .eq("monday_item_id", String(itemId))
      .single();

    if (existingAppointment?.customer_id) {
      customerId = existingAppointment.customer_id;
      previousStatus = existingAppointment.status;
    } else if (appointmentData.name) {
      // Create a new customer from the appointment - extract full address
      const nameParts = appointmentData.name.split(" ");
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
    const { data: upsertedAppointment, error: upsertError } = await supabase
      .from("monday_appointments")
      .upsert(
        {
          ...appointmentData,
          customer_id: customerId,
        },
        {
          onConflict: "monday_item_id",
        }
      )
      .select("id, status")
      .single();

    if (upsertError) {
      console.error("Error upserting appointment:", upsertError);
      return new Response(JSON.stringify({ error: "Database error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Track status change in history if status changed
    if (upsertedAppointment && appointmentData.status && appointmentData.status !== previousStatus) {
      await supabase
        .from("appointment_status_history")
        .insert({
          monday_appointment_id: upsertedAppointment.id,
          status: appointmentData.status,
          previous_status: previousStatus,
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
            notes: `Monday Item: ${appointmentData.name}\n${appointmentData.call_center_notes || ""}`,
          },
          {
            onConflict: "customer_id,scheduled_at",
            ignoreDuplicates: true,
          }
        );
    }

    console.log("Successfully processed Monday webhook for item:", itemId);

    return new Response(JSON.stringify({ success: true, itemId }), {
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