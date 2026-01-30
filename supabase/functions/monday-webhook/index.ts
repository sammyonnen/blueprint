import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Monday.com column ID mapping - configure these to match your board
const COLUMN_MAPPING = {
  STATUS_COLUMN_ID: "color_mknstfrb", // Status column
  DATE_COLUMN_ID: Deno.env.get("MONDAY_DATE_COLUMN_ID") || "date",
  TIME_COLUMN_ID: Deno.env.get("MONDAY_TIME_COLUMN_ID") || "hour",
  REP_COLUMN_ID: "dropdown_mm00w2ba", // Assigned Rep dropdown
  LOCATION_COLUMN_ID: Deno.env.get("MONDAY_LOCATION_COLUMN_ID") || "location",
  CALL_CENTER_NOTES_ID: Deno.env.get("MONDAY_CALL_CENTER_NOTES_ID") || "call_center_notes",
  REP_NOTES_ID: "text_mknssp2e", // Sales Rep Notes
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

// Extract assigned rep from various payload formats
function extractAssignedRep(event: Record<string, unknown>): string | null {
  // Check if this is an update to the assigned rep column
  if (event.columnId === COLUMN_MAPPING.REP_COLUMN_ID) {
    const value = event.value as Record<string, unknown> | undefined;
    // Handle dropdown format: value.chosenValues[0].name
    if (value?.chosenValues && Array.isArray(value.chosenValues) && value.chosenValues.length > 0) {
      const firstChoice = value.chosenValues[0] as Record<string, unknown>;
      return (firstChoice?.name as string) || null;
    }
  }
  return null;
}

// Extract rep notes from the event
function extractRepNotes(event: Record<string, unknown>): string | null {
  if (event.columnId === COLUMN_MAPPING.REP_NOTES_ID) {
    const value = event.value as Record<string, unknown> | undefined;
    return (value?.value as string) || null;
  }
  return null;
}

// Extract status from the event
function extractStatus(event: Record<string, unknown>): string | null {
  if (event.columnId === COLUMN_MAPPING.STATUS_COLUMN_ID) {
    const value = event.value as Record<string, unknown> | undefined;
    const label = value?.label as Record<string, unknown> | undefined;
    return (label?.text as string) || null;
  }
  return null;
}

// Extract previous status for history tracking
function extractPreviousStatus(event: Record<string, unknown>): string | null {
  if (event.columnId === COLUMN_MAPPING.STATUS_COLUMN_ID) {
    const previousValue = event.previousValue as Record<string, unknown> | undefined;
    const label = previousValue?.label as Record<string, unknown> | undefined;
    return (label?.text as string) || null;
  }
  return null;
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

    const { boardId, pulseId: itemId, pulseName: itemName, columnId } = event;
    
    if (!boardId || !itemId) {
      return new Response(JSON.stringify({ error: "Missing boardId or itemId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // First, check if this appointment already exists
    const { data: existingAppointment } = await supabase
      .from("monday_appointments")
      .select("id, customer_id, status, assigned_rep, rep_notes, call_center_notes, location, appointment_date, appointment_time, lead_source, language, name")
      .eq("monday_item_id", String(itemId))
      .single();

    // Extract specific field updates based on which column changed
    const newStatus = extractStatus(event);
    const previousStatus = extractPreviousStatus(event) || existingAppointment?.status;
    const newAssignedRep = extractAssignedRep(event);
    const newRepNotes = extractRepNotes(event);

    console.log("Extracted updates:", { 
      columnId,
      newStatus, 
      previousStatus, 
      newAssignedRep, 
      newRepNotes,
      existingRecord: existingAppointment ? 'found' : 'not found'
    });

    // Build update object - merge with existing data
    const updateData: Record<string, unknown> = {
      monday_item_id: String(itemId),
      monday_board_id: String(boardId),
      raw_monday: body,
      updated_at: new Date().toISOString(),
    };

    // Always set name from the pulse
    if (itemName) {
      updateData.name = itemName;
    } else if (existingAppointment?.name) {
      updateData.name = existingAppointment.name;
    }

    // Merge fields - only update if we have new data, otherwise keep existing
    if (newStatus !== null) {
      updateData.status = newStatus;
    } else if (existingAppointment?.status) {
      updateData.status = existingAppointment.status;
    }

    if (newAssignedRep !== null) {
      updateData.assigned_rep = newAssignedRep;
    } else if (existingAppointment?.assigned_rep) {
      updateData.assigned_rep = existingAppointment.assigned_rep;
    }

    if (newRepNotes !== null) {
      updateData.rep_notes = newRepNotes;
    } else if (existingAppointment?.rep_notes) {
      updateData.rep_notes = existingAppointment.rep_notes;
    }

    // Preserve existing values for fields not being updated
    if (existingAppointment) {
      updateData.customer_id = existingAppointment.customer_id;
      updateData.location = existingAppointment.location;
      updateData.appointment_date = existingAppointment.appointment_date;
      updateData.appointment_time = existingAppointment.appointment_time;
      updateData.call_center_notes = existingAppointment.call_center_notes;
      updateData.lead_source = existingAppointment.lead_source || "IMPACC";
      updateData.language = existingAppointment.language;
    } else {
      // New record - set defaults
      updateData.lead_source = "IMPACC";
    }

    console.log("Final update data:", JSON.stringify(updateData, null, 2));

    // Handle customer creation for new records
    let customerId: string | null = existingAppointment?.customer_id || null;
    
    if (!customerId && updateData.name) {
      // Create a new customer from the appointment
      const nameParts = (updateData.name as string).split(" ");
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
          address: (updateData.location as string) || "TBD",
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
        updateData.customer_id = customerId;
      }
    }

    // Upsert appointment (idempotent)
    const { data: upsertedAppointment, error: upsertError } = await supabase
      .from("monday_appointments")
      .upsert(updateData, { onConflict: "monday_item_id" })
      .select("id, status")
      .single();

    if (upsertError) {
      console.error("Error upserting appointment:", upsertError);
      return new Response(JSON.stringify({ error: "Database error", details: upsertError }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Track status change in history if status changed
    if (upsertedAppointment && newStatus && newStatus !== previousStatus) {
      console.log("Recording status change:", { from: previousStatus, to: newStatus });
      await supabase
        .from("appointment_status_history")
        .insert({
          monday_appointment_id: upsertedAppointment.id,
          status: newStatus,
          previous_status: previousStatus || null,
        });
      
      // Sync status to customer's lead_status
      if (customerId) {
        console.log("Syncing status to customer lead_status:", { customerId, newStatus });
        await supabase
          .from("customers")
          .update({ lead_status: newStatus })
          .eq("id", customerId);
      }
    }

    // Also create/update in the main appointments table if we have a customer and date
    const appointmentDate = updateData.appointment_date as string | null;
    if (customerId && appointmentDate) {
      const appointmentTime = updateData.appointment_time as string | null;
      const scheduledAt = appointmentTime 
        ? `${appointmentDate}T${appointmentTime}`
        : `${appointmentDate}T09:00:00`;

      const currentStatus = updateData.status as string | null;
      await supabase
        .from("appointments")
        .upsert(
          {
            customer_id: customerId,
            scheduled_at: scheduledAt,
            type: "consultation",
            status: currentStatus?.toLowerCase() === "sold" ? "completed" : "scheduled",
            notes: `Monday Item: ${updateData.name}\n${(updateData.call_center_notes as string) || ""}`,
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
