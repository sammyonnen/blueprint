import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Monday.com column ID mapping - configure these to match your board
const COLUMN_MAPPING = {
  STATUS_COLUMN_ID: "color_mknstfrb", // Status column
  DATE_COLUMN_ID: "date_mknv2uc0", // Appointment Date column
  TIME_COLUMN_ID: "text_mkt45ghf", // Appointment Time column (text)
  REP_COLUMN_ID: "dropdown_mm00w2ba", // Assigned Rep dropdown
  LOCATION_COLUMN_ID: "text_mknv8f72", // Location/Address column
  CALL_CENTER_NOTES_ID: "text_mknv2uch", // Call Center Notes column
  REP_NOTES_ID: "text_mknssp2e", // Sales Rep Notes
  LANGUAGE_ID: "text_mknvkp3e", // Language column
};

interface ColumnValue {
  id: string;
  text?: string;
  value?: string | null;
}

// Extract text value from various column update formats
function extractTextValue(event: Record<string, unknown>, columnId: string): string | null {
  if (event.columnId !== columnId) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value) return null;
  
  // Handle text column format: { value: "text content" }
  if (typeof value.value === 'string') {
    return value.value;
  }
  
  // Handle date column format: { date: "2025-01-15" }
  if (typeof value.date === 'string') {
    return value.date;
  }
  
  return null;
}

// Extract date from date column
function extractDateFromEvent(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.DATE_COLUMN_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value) return null;
  
  // Date column format: { date: "2025-01-15", ... }
  if (typeof value.date === 'string') {
    return value.date;
  }
  
  return null;
}

// Extract time from text column and normalize to HH:mm:ss format
function extractTimeFromEvent(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.TIME_COLUMN_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value || typeof value.value !== 'string') return null;
  
  const timeStr = value.value;
  return parseTimeString(timeStr);
}

// Parse various time formats into HH:mm:ss
function parseTimeString(timeStr: string): string | null {
  if (!timeStr) return null;
  
  const cleaned = timeStr.trim().toLowerCase();
  
  // Try to extract hour and minute
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) {
    // Try format like "730pm" or "730 pm"
    const altMatch = cleaned.match(/^(\d{1,2})(\d{2})\s*(am|pm)?$/i);
    if (altMatch) {
      let hour = parseInt(altMatch[1], 10);
      const minute = parseInt(altMatch[2], 10);
      const period = altMatch[3];
      
      if (period === 'pm' && hour < 12) hour += 12;
      if (period === 'am' && hour === 12) hour = 0;
      
      return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`;
    }
    return null;
  }
  
  let hour = parseInt(match[1], 10);
  const minute = match[2] ? parseInt(match[2], 10) : 0;
  const period = match[3];
  
  if (period === 'pm' && hour < 12) hour += 12;
  if (period === 'am' && hour === 12) hour = 0;
  
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`;
}

// Extract location/address from text column
function extractLocationFromEvent(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.LOCATION_COLUMN_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value || typeof value.value !== 'string') return null;
  
  return value.value;
}

// Extract call center notes from text column
function extractCallCenterNotesFromEvent(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.CALL_CENTER_NOTES_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value || typeof value.value !== 'string') return null;
  
  return value.value;
}

// Extract language from text column
function extractLanguageFromEvent(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.LANGUAGE_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value || typeof value.value !== 'string') return null;
  
  return value.value;
}

// Extract assigned rep from dropdown column
function extractAssignedRep(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.REP_COLUMN_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value?.chosenValues || !Array.isArray(value.chosenValues) || value.chosenValues.length === 0) {
    return null;
  }
  
  const firstChoice = value.chosenValues[0] as Record<string, unknown>;
  return (firstChoice?.name as string) || null;
}

// Extract rep notes from text column
function extractRepNotes(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.REP_NOTES_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  if (!value || typeof value.value !== 'string') return null;
  
  return value.value;
}

// Extract status from status column
function extractStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS_COLUMN_ID) return null;
  
  const value = event.value as Record<string, unknown> | undefined;
  const label = value?.label as Record<string, unknown> | undefined;
  return (label?.text as string) || null;
}

// Extract previous status for history tracking
function extractPreviousStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS_COLUMN_ID) return null;
  
  const previousValue = event.previousValue as Record<string, unknown> | undefined;
  const label = previousValue?.label as Record<string, unknown> | undefined;
  return (label?.text as string) || null;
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

    const { boardId, pulseId: itemId, pulseName: itemName, columnId, columnTitle } = event;
    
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
    const newAppointmentDate = extractDateFromEvent(event);
    const newAppointmentTime = extractTimeFromEvent(event);
    const newLocation = extractLocationFromEvent(event);
    const newCallCenterNotes = extractCallCenterNotesFromEvent(event);
    const newLanguage = extractLanguageFromEvent(event);

    console.log("Extracted updates:", { 
      columnId,
      columnTitle,
      newStatus, 
      previousStatus, 
      newAssignedRep, 
      newRepNotes,
      newAppointmentDate,
      newAppointmentTime,
      newLocation,
      newCallCenterNotes,
      newLanguage,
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
    updateData.name = itemName || existingAppointment?.name || null;

    // Merge fields - only update if we have new data, otherwise keep existing
    updateData.status = newStatus ?? existingAppointment?.status ?? null;
    updateData.assigned_rep = newAssignedRep ?? existingAppointment?.assigned_rep ?? null;
    updateData.rep_notes = newRepNotes ?? existingAppointment?.rep_notes ?? null;
    updateData.appointment_date = newAppointmentDate ?? existingAppointment?.appointment_date ?? null;
    updateData.appointment_time = newAppointmentTime ?? existingAppointment?.appointment_time ?? null;
    updateData.location = newLocation ?? existingAppointment?.location ?? null;
    updateData.call_center_notes = newCallCenterNotes ?? existingAppointment?.call_center_notes ?? null;
    updateData.language = newLanguage ?? existingAppointment?.language ?? null;
    updateData.lead_source = existingAppointment?.lead_source || "IMPACC";
    updateData.customer_id = existingAppointment?.customer_id || null;

    console.log("Final update data:", JSON.stringify(updateData, null, 2));

    // Handle customer creation for new records or when we have location but no customer
    let customerId: string | null = updateData.customer_id as string | null;
    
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

      const customerAddress = (updateData.location as string) || "TBD";
      const { data: newCustomer, error: customerError } = await supabase
        .from("customers")
        .insert({
          first_name: firstName,
          last_name: lastName,
          address: customerAddress,
          lead_source_id: leadSource?.id || null,
          lead_status: (updateData.status as string) || "Scheduled",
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
