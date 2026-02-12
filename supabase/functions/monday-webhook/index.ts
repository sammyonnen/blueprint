import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Monday.com column ID mapping — matches the board exactly
const COLUMN_MAPPING = {
  STATUS: "color_mknstfrb",
  APPOINTMENT_DATE: "date_mknsh53q",
  APPOINTMENT_TIME: "dropdown_mm07cn4k",
  ASSIGNED_REP: "dropdown_mm00w2ba",
  LANGUAGE: "color_mkze5jk7",
  PHONE: "contact_phone",
  EMAIL: "email_mkpf20yc",
  STATE: "single_selectkcszspi",
  ADDRESS: "text_mknswza1",
  CITY: "text_mknssw29",
  ZIP: "text_mkz5nx1t",
  CALL_CENTER_NOTES: "text_mkzd5fkv",
  DATE_SUBMITTED: "date3c93vips",
  // No dedicated column for rep_notes or lead_source in the provided IDs
};

// ── Extraction helpers ──────────────────────────────────────────────

function extractColumnText(event: Record<string, unknown>, columnId: string): string | null {
  if (event.columnId !== columnId) return null;
  const value = event.value as Record<string, unknown> | undefined;
  if (!value) return null;

  // text columns: { value: "..." }
  if (typeof value.value === "string") return value.value;
  // date columns: { date: "2025-01-15" }
  if (typeof value.date === "string") return value.date;
  // email columns: { email: "x@y.com", text: "x@y.com" }
  if (typeof value.email === "string") return value.email;
  // phone columns: { phone: "+1...", countryShortName: "US" }
  if (typeof value.phone === "string") return value.phone;

  return null;
}

function extractDropdownValue(event: Record<string, unknown>, columnId: string): string | null {
  if (event.columnId !== columnId) return null;
  const value = event.value as Record<string, unknown> | undefined;
  if (!value) return null;

  // Dropdown: { chosenValues: [{ id: ..., name: "..." }] }
  if (Array.isArray(value.chosenValues) && value.chosenValues.length > 0) {
    const first = value.chosenValues[0] as Record<string, unknown>;
    return (first?.name as string) || null;
  }

  // Single-select / status: { label: { text: "..." } }
  const label = value.label as Record<string, unknown> | undefined;
  if (label && typeof label.text === "string") return label.text;

  // Fallback: text representation
  if (typeof value.value === "string") return value.value;
  return null;
}

function extractStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS) return null;
  const value = event.value as Record<string, unknown> | undefined;
  const label = value?.label as Record<string, unknown> | undefined;
  return (label?.text as string) || null;
}

function extractPreviousStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS) return null;
  const prev = event.previousValue as Record<string, unknown> | undefined;
  const label = prev?.label as Record<string, unknown> | undefined;
  return (label?.text as string) || null;
}

// Parse various time formats into HH:mm:ss (mirrors CSV import)
function parseTimeString(timeStr: string): string | null {
  if (!timeStr) return null;
  const normalized = timeStr.toLowerCase().replace(/\s+/g, "").trim();
  if (!normalized) return null;

  const match = normalized.match(/^(\d{1,4}):?(\d{2})?\s*(am|pm)?$/i);
  if (!match) return null;

  let hoursRaw = parseInt(match[1]);
  let minutes = match[2] ? parseInt(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();

  let hours = hoursRaw;
  if (hoursRaw >= 100 && hoursRaw < 2400) {
    hours = Math.floor(hoursRaw / 100);
    minutes = hoursRaw % 100;
  }

  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;

  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}

// ── Main handler ────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // Monday webhook verification challenge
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ── Look up existing records in both tables ──
    const { data: existingAppt } = await supabase
      .from("appointments")
      .select("*")
      .eq("monday_item_id", String(itemId))
      .maybeSingle();

    const { data: existingMonday } = await supabase
      .from("monday_appointments")
      .select("*")
      .eq("monday_item_id", String(itemId))
      .maybeSingle();

    // ── Extract the changed field ──
    const newStatus = extractStatus(event);
    const previousStatus = extractPreviousStatus(event);
    const newAssignedRep = extractDropdownValue(event, COLUMN_MAPPING.ASSIGNED_REP);
    const newLanguage = extractDropdownValue(event, COLUMN_MAPPING.LANGUAGE);
    const newAppointmentDate = extractColumnText(event, COLUMN_MAPPING.APPOINTMENT_DATE);
    const newAppointmentTimeRaw = extractDropdownValue(event, COLUMN_MAPPING.APPOINTMENT_TIME);
    const newAppointmentTime = newAppointmentTimeRaw ? parseTimeString(newAppointmentTimeRaw) : null;
    const newAddress = extractColumnText(event, COLUMN_MAPPING.ADDRESS);
    const newCity = extractColumnText(event, COLUMN_MAPPING.CITY);
    const newState = extractDropdownValue(event, COLUMN_MAPPING.STATE);
    const newZip = extractColumnText(event, COLUMN_MAPPING.ZIP);
    const newPhone = extractColumnText(event, COLUMN_MAPPING.PHONE);
    const newEmail = extractColumnText(event, COLUMN_MAPPING.EMAIL);
    const newCallCenterNotes = extractColumnText(event, COLUMN_MAPPING.CALL_CENTER_NOTES);
    const newDateSubmitted = extractColumnText(event, COLUMN_MAPPING.DATE_SUBMITTED);

    console.log("Extracted updates:", {
      columnId,
      newStatus, previousStatus, newAssignedRep, newLanguage,
      newAppointmentDate, newAppointmentTime,
      newAddress, newCity, newState, newZip, newPhone, newEmail,
      newCallCenterNotes, newDateSubmitted,
      existingAppt: existingAppt ? "found" : "not found",
      existingMonday: existingMonday ? "found" : "not found",
    });

    // ── Merge: new value → existing appointment → existing monday → default ──
    const merge = <T>(newVal: T | null, ...fallbacks: (T | null | undefined)[]): T | null => {
      if (newVal !== null && newVal !== undefined) return newVal;
      for (const fb of fallbacks) {
        if (fb !== null && fb !== undefined) return fb;
      }
      return null;
    };

    const status = merge(newStatus, existingAppt?.status, existingMonday?.status, "Scheduled");
    const assignedRep = merge(newAssignedRep, existingAppt?.assigned_rep, existingMonday?.assigned_rep);
    const language = merge(newLanguage, existingAppt?.language, existingMonday?.language);
    const callCenterNotes = merge(newCallCenterNotes, existingAppt?.call_center_notes, existingMonday?.call_center_notes);
    const address = merge(newAddress, existingMonday?.location?.split(",")[0]?.trim());
    const city = merge(newCity);
    const state = merge(newState);
    const zip = merge(newZip);
    const phone = merge(newPhone);
    const email = merge(newEmail);

    // Build full location string (mirrors CSV import)
    const locationParts: string[] = [];
    if (address) locationParts.push(address);
    if (city) locationParts.push(city);
    if (state) locationParts.push(state);
    if (zip) locationParts.push(zip);
    const fullLocation = locationParts.length > 0 ? locationParts.join(", ") : merge(null, existingAppt?.location, existingMonday?.location);

    // Build appointment_date / appointment_time (for monday_appointments table)
    const appointmentDate = merge(newAppointmentDate, existingMonday?.appointment_date);
    const appointmentTime = merge(newAppointmentTime, existingMonday?.appointment_time);

    // Build scheduled_at for appointments table
    let scheduledAt: string;
    if (appointmentDate && appointmentTime) {
      scheduledAt = `${appointmentDate}T${appointmentTime}Z`;
    } else if (appointmentDate) {
      scheduledAt = `${appointmentDate}T00:00:00Z`;
    } else if (existingAppt?.scheduled_at) {
      // If only time changed, update time on existing date
      if (newAppointmentTime) {
        const existingDate = existingAppt.scheduled_at.split("T")[0];
        scheduledAt = `${existingDate}T${newAppointmentTime}Z`;
      } else {
        scheduledAt = existingAppt.scheduled_at;
      }
    } else {
      scheduledAt = new Date().toISOString();
    }

    // created_at from date_submitted
    let createdAt: string | undefined;
    if (newDateSubmitted) {
      const parsed = new Date(newDateSubmitted);
      if (!isNaN(parsed.getTime())) createdAt = parsed.toISOString();
    }

    // ── Customer handling (mirrors CSV import) ──
    const customerName = itemName || "";
    const nameParts = customerName.split(" ");
    const firstName = nameParts[0] || "Unknown";
    const lastName = nameParts.slice(1).join(" ") || "Customer";

    let customerId: string | null = existingAppt?.customer_id || existingMonday?.customer_id || null;

    // Get IMPACC lead source
    const { data: leadSource } = await supabase
      .from("lead_sources")
      .select("id")
      .eq("name", "IMPACC")
      .single();

    if (!customerId && customerName) {
      // Check if customer exists by name (case-insensitive) — same as CSV import
      const { data: existingCustomer } = await supabase
        .from("customers")
        .select("id, address, phone, email")
        .ilike("first_name", firstName)
        .ilike("last_name", lastName)
        .maybeSingle();

      if (existingCustomer) {
        customerId = existingCustomer.id;
        // Enrich existing customer with new data (same as CSV import)
        const updates: Record<string, unknown> = {};
        if ((!existingCustomer.address || existingCustomer.address === "TBD") && fullLocation) {
          updates.address = fullLocation;
          if (city) updates.city = city;
          if (state) updates.state = state;
          if (zip) updates.zip = zip;
        }
        if (!existingCustomer.phone && phone) updates.phone = phone;
        if (!existingCustomer.email && email) updates.email = email;
        if (Object.keys(updates).length > 0) {
          await supabase.from("customers").update(updates).eq("id", existingCustomer.id);
        }
      } else {
        // Create new customer
        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert({
            first_name: firstName,
            last_name: lastName,
            address: fullLocation || "TBD",
            city: city || null,
            state: state || null,
            zip: zip || null,
            email: email || null,
            phone: phone || null,
            lead_source_id: leadSource?.id || null,
            lead_status: status || "Scheduled",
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
    } else if (customerId) {
      // Enrich existing customer with any new contact info from this webhook
      const { data: existingCustomer } = await supabase
        .from("customers")
        .select("id, address, phone, email")
        .eq("id", customerId)
        .single();

      if (existingCustomer) {
        const updates: Record<string, unknown> = {};
        if ((!existingCustomer.address || existingCustomer.address === "TBD") && fullLocation) {
          updates.address = fullLocation;
          if (city) updates.city = city;
          if (state) updates.state = state;
          if (zip) updates.zip = zip;
        }
        if (!existingCustomer.phone && phone) updates.phone = phone;
        if (!existingCustomer.email && email) updates.email = email;
        if (Object.keys(updates).length > 0) {
          await supabase.from("customers").update(updates).eq("id", existingCustomer.id);
        }
      }
    }

    if (!customerId) {
      console.log("No customer_id available, skipping appointment creation");
      return new Response(JSON.stringify({ success: false, message: "No customer linked" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Upsert monday_appointments (mirrors CSV import) ──
    const mondayData: Record<string, unknown> = {
      monday_item_id: String(itemId),
      monday_board_id: String(boardId),
      name: customerName || null,
      status: status,
      appointment_date: appointmentDate || null,
      appointment_time: appointmentTime || null,
      assigned_rep: assignedRep,
      location: fullLocation,
      lead_source: "IMPACC",
      call_center_notes: callCenterNotes,
      rep_notes: existingMonday?.rep_notes || null,
      language: language,
      customer_id: customerId,
      raw_monday: body,
    };
    if (createdAt) mondayData.created_at = createdAt;

    const { error: mondayError } = await supabase
      .from("monday_appointments")
      .upsert(mondayData, { onConflict: "monday_item_id" });

    if (mondayError) {
      console.error("Error upserting monday_appointments:", mondayError);
    }

    // ── Upsert appointments (mirrors CSV import) ──
    const apptData: Record<string, unknown> = {
      customer_id: customerId,
      monday_item_id: String(itemId),
      monday_board_id: String(boardId),
      scheduled_at: scheduledAt,
      status: status,
      assigned_rep: assignedRep,
      location: fullLocation,
      lead_source: "IMPACC",
      call_center_notes: callCenterNotes,
      rep_notes: existingAppt?.rep_notes || null,
      language: language,
      notes: `Monday Item: ${customerName}`,
      type: "consultation",
      raw_monday: body,
    };

    const { data: upsertedAppt, error: apptError } = await supabase
      .from("appointments")
      .upsert(apptData, { onConflict: "monday_item_id" })
      .select("id, status")
      .single();

    if (apptError) {
      console.error("Error upserting appointments:", apptError);
      return new Response(JSON.stringify({ error: "Database error", details: apptError }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Track status change in history (fix: use monday_appointment_id) ──
    if (upsertedAppt && newStatus && newStatus !== previousStatus) {
      // Get the monday_appointments record ID for the history FK
      const { data: mondayRecord } = await supabase
        .from("monday_appointments")
        .select("id")
        .eq("monday_item_id", String(itemId))
        .single();

      if (mondayRecord) {
        console.log("Recording status change:", { from: previousStatus, to: newStatus });
        await supabase.from("appointment_status_history").insert({
          monday_appointment_id: mondayRecord.id,
          status: newStatus,
          previous_status: previousStatus || null,
        });
      }

      // Sync status to customer's lead_status
      console.log("Syncing status to customer lead_status:", { customerId, newStatus });
      await supabase.from("customers").update({ lead_status: newStatus }).eq("id", customerId);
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
