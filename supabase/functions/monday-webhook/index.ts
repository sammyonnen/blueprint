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
  REP_NOTES: "long_text_mm7owwqo",
  LEAD_SOURCE: "color_mknsqv8r",
};

// ── Extraction helpers ──────────────────────────────────────────────

/** Monday sometimes sends value/previousValue as a JSON string instead of object */
function parseVal(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "object" && raw !== null) return raw as Record<string, unknown>;
  if (typeof raw === "string") {
    try { const parsed = JSON.parse(raw); return typeof parsed === "object" ? parsed : null; }
    catch { return null; }
  }
  return null;
}

function extractColumnText(event: Record<string, unknown>, columnId: string): string | null {
  if (event.columnId !== columnId) return null;
  const value = parseVal(event.value);
  if (!value) return null;

  if (typeof value.value === "string") return value.value;
  if (typeof value.date === "string") return value.date;
  if (typeof value.email === "string") return value.email;
  if (typeof value.phone === "string") return value.phone;
  // long_text columns: { text: "..." }
  if (typeof value.text === "string") return value.text;
  // plain text columns may just have value as string
  if (typeof value === "string") return value;

  return null;
}

function extractDropdownValue(event: Record<string, unknown>, columnId: string): string | null {
  if (event.columnId !== columnId) return null;
  const value = parseVal(event.value);
  if (!value) return null;

  if (Array.isArray(value.chosenValues) && value.chosenValues.length > 0) {
    const first = value.chosenValues[0] as Record<string, unknown>;
    return (first?.name as string) || null;
  }

  const label = parseVal(value.label);
  if (label && typeof label.text === "string") return label.text;

  if (typeof value.value === "string") return value.value;
  if (typeof value.text === "string") return value.text;
  return null;
}

function extractStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS) return null;
  const value = parseVal(event.value);
  const label = parseVal(value?.label);
  return (label?.text as string) || (typeof value?.value === "string" ? value.value : null) || null;
}

function extractPreviousStatus(event: Record<string, unknown>): string | null {
  if (event.columnId !== COLUMN_MAPPING.STATUS) return null;
  const prev = parseVal(event.previousValue);
  const label = parseVal(prev?.label);
  return (label?.text as string) || null;
}

function parseTimeString(timeStr: string): string | null {
  if (!timeStr) return null;
  // Handle duplicate values like "3:00pm, 3:00pm" - take the first one
  const firstValue = timeStr.split(",")[0].trim();
  const normalized = firstValue.toLowerCase().replace(/\s+/g, "").trim();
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

// Helper: only include non-null values in an update payload
function nonNullFields(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== null && value !== undefined) {
      result[key] = value;
    }
  }
  return result;
}

// ── Parse structured call center notes (IMPACC format) ──────────────
function parseCallCenterNotes(notes: string): {
  phone?: string; email?: string; address?: string; city?: string;
  state?: string; zip?: string; date?: string; time?: string;
} {
  const result: Record<string, string> = {};
  if (!notes) return result;

  // Extract phone: "Phone Number : XXXXXXXXXX"
  const phoneMatch = notes.match(/Phone\s*Number\s*:\s*(\d{10,11})/i);
  if (phoneMatch) result.phone = phoneMatch[1];

  // Extract email: "Email-" or "Email :"
  const emailMatch = notes.match(/Email[\s\-:]+\s*([^\s~]+@[^\s~]+)/i);
  if (emailMatch) result.email = emailMatch[1].trim();

  // Extract address: "Address:STREET, CITY, ST ZIP" or "Address : ..."
  const addressMatch = notes.match(/Address\s*[:\-]\s*([^~]+)/i);
  if (addressMatch) {
    const fullAddr = addressMatch[1].trim();
    const addrParts = fullAddr.match(/^(.+?),\s*([^,]+?),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)$/i);
    if (addrParts) {
      result.address = `${addrParts[1].trim()}, ${addrParts[2].trim()}, ${addrParts[3].trim()} ${addrParts[4].trim()}`;
      result.city = addrParts[2].trim();
      result.state = addrParts[3].trim();
      result.zip = addrParts[4].trim();
    } else {
      result.address = fullAddr;
    }
  }

  // Extract date and time: "Appt Date and Time: MM/DD/YYYY HHam/pm"
  const apptMatch = notes.match(/Appt\s*Date\s*and\s*Time\s*:\s*(\d{1,2}\/\d{1,2}\/\d{4})\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))/i);
  if (apptMatch) {
    const dateParts = apptMatch[1].split("/");
    if (dateParts.length === 3) {
      const m = dateParts[0].padStart(2, "0");
      const d = dateParts[1].padStart(2, "0");
      const y = dateParts[2];
      result.date = `${y}-${m}-${d}`;
    }
    result.time = apptMatch[2].trim();
  }

  return result;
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

    // ── Extract ONLY the changed field from this webhook ──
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
    const newRepNotes = extractColumnText(event, COLUMN_MAPPING.REP_NOTES);
    const newLeadSource = extractDropdownValue(event, COLUMN_MAPPING.LEAD_SOURCE);

    // ── Parse structured data from call center notes (IMPACC format) ──
    let parsedNotes: ReturnType<typeof parseCallCenterNotes> = {};
    if (newCallCenterNotes) {
      parsedNotes = parseCallCenterNotes(newCallCenterNotes);
      console.log("Parsed call center notes:", parsedNotes);
    }

    // Use parsed notes as fallbacks for missing fields
    const effectivePhone = newPhone || parsedNotes.phone || null;
    const effectiveEmail = newEmail || parsedNotes.email || null;
    const effectiveAddress = newAddress || (parsedNotes.address ? parsedNotes.address.split(",")[0]?.trim() : null);
    const effectiveCity = newCity || parsedNotes.city || null;
    const effectiveState = newState || parsedNotes.state || null;
    const effectiveZip = newZip || parsedNotes.zip || null;

    // If call center notes contain date/time and we don't have them from columns
    let parsedDate = newAppointmentDate;
    let parsedTime = newAppointmentTime;
    if (!parsedDate && parsedNotes.date) {
      parsedDate = parsedNotes.date;
    }
    if (!parsedTime && parsedNotes.time) {
      parsedTime = parseTimeString(parsedNotes.time);
    }

    // ── Match assigned rep name to existing sales_reps record ──
    let matchedAssignedRep = newAssignedRep;
    if (newAssignedRep) {
      const { data: matchedRep } = await supabase
        .from("sales_reps")
        .select("name")
        .ilike("name", newAssignedRep.trim())
        .maybeSingle();

      if (matchedRep) {
        matchedAssignedRep = matchedRep.name; // Use exact casing from DB
        console.log(`Matched rep "${newAssignedRep}" to "${matchedRep.name}"`);
      } else {
        matchedAssignedRep = "Unassigned";
        console.log(`No matching rep found for "${newAssignedRep}", setting to Unassigned`);
      }
    }

    console.log("Extracted updates:", {
      columnId,
      newStatus, previousStatus, newAssignedRep, matchedAssignedRep, newLanguage,
      parsedDate, parsedTime,
      effectiveAddress, effectiveCity, effectiveState, effectiveZip, effectivePhone, effectiveEmail,
      newCallCenterNotes, newDateSubmitted, newRepNotes, newLeadSource,
      existingAppt: existingAppt ? "found" : "not found",
      existingMonday: existingMonday ? "found" : "not found",
    });

    // ── Build location ONLY if address-related fields changed ──
    let newLocation: string | null = null;
    if (effectiveAddress || effectiveCity || effectiveState || effectiveZip) {
      const parts: string[] = [];
      if (effectiveAddress) parts.push(effectiveAddress);
      if (effectiveCity) parts.push(effectiveCity);
      if (effectiveState) parts.push(effectiveState);
      if (effectiveZip) parts.push(effectiveZip);
      newLocation = parts.length > 0 ? parts.join(", ") : null;
    }

    // ── Build scheduled_at ONLY if date or time changed ──
    let newScheduledAt: string | null = null;
    if (parsedDate || parsedTime) {
      const date = parsedDate || existingMonday?.appointment_date || null;
      const time = parsedTime || existingMonday?.appointment_time || null;
      if (date && time) {
        newScheduledAt = `${date}T${time}Z`;
      } else if (date) {
        newScheduledAt = `${date}T00:00:00Z`;
      } else if (time && existingAppt?.scheduled_at) {
        const existingDate = existingAppt.scheduled_at.split("T")[0];
        newScheduledAt = `${existingDate}T${time}Z`;
      }
    }

    // created_at from date_submitted
    let createdAt: string | null = null;
    if (newDateSubmitted) {
      const parsed = new Date(newDateSubmitted);
      if (!isNaN(parsed.getTime())) createdAt = parsed.toISOString();
    }

    // ── Customer handling ──
    const customerName = itemName || "";
    const nameParts = customerName.split(" ");
    const firstName = nameParts[0] || "Unknown";
    const lastName = nameParts.slice(1).join(" ") || "Customer";

    let customerId: string | null = existingAppt?.customer_id || existingMonday?.customer_id || null;

    const { data: leadSource } = await supabase
      .from("lead_sources")
      .select("id")
      .eq("name", "IMPACC")
      .single();

    if (!customerId && customerName) {
      const { data: existingCustomer } = await supabase
        .from("customers")
        .select("id, address, phone, email")
        .ilike("first_name", firstName)
        .ilike("last_name", lastName)
        .maybeSingle();

      if (existingCustomer) {
        customerId = existingCustomer.id;
        const updates: Record<string, unknown> = {};
        if ((!existingCustomer.address || existingCustomer.address === "TBD") && newLocation) {
          updates.address = newLocation;
          if (effectiveCity) updates.city = effectiveCity;
          if (effectiveState) updates.state = effectiveState;
          if (effectiveZip) updates.zip = effectiveZip;
        }
        if (!existingCustomer.phone && effectivePhone) updates.phone = effectivePhone;
        if (!existingCustomer.email && effectiveEmail) updates.email = effectiveEmail;
        if (Object.keys(updates).length > 0) {
          await supabase.from("customers").update(updates).eq("id", existingCustomer.id);
        }
      } else {
        const { data: newCustomer, error: customerError } = await supabase
          .from("customers")
          .insert({
            first_name: firstName,
            last_name: lastName,
            address: newLocation || "TBD",
            city: effectiveCity || null,
            state: effectiveState || null,
            zip: effectiveZip || null,
            email: effectiveEmail || null,
            phone: effectivePhone || null,
            lead_source_id: leadSource?.id || null,
            lead_status: newStatus || "Scheduled",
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
      const enrichUpdates: Record<string, unknown> = {};
      if (effectivePhone) enrichUpdates.phone = effectivePhone;
      if (effectiveEmail) enrichUpdates.email = effectiveEmail;
      if (newLocation) {
        enrichUpdates.address = newLocation;
        if (effectiveCity) enrichUpdates.city = effectiveCity;
        if (effectiveState) enrichUpdates.state = effectiveState;
        if (effectiveZip) enrichUpdates.zip = effectiveZip;
      }
      if (Object.keys(enrichUpdates).length > 0) {
        await supabase.from("customers").update(enrichUpdates).eq("id", customerId);
      }
    }

    if (!customerId) {
      console.log("No customer_id available, skipping appointment creation");
      return new Response(JSON.stringify({ success: false, message: "No customer linked" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Build PARTIAL update payloads — only include fields that changed ──
    
    // Fields for monday_appointments
    const mondayChanges: Record<string, unknown> = {};
    if (newStatus !== null) mondayChanges.status = newStatus;
    if (newAppointmentDate !== null) mondayChanges.appointment_date = newAppointmentDate;
    if (newAppointmentTime !== null) mondayChanges.appointment_time = newAppointmentTime;
    if (matchedAssignedRep !== null) mondayChanges.assigned_rep = matchedAssignedRep;
    if (newLocation !== null) mondayChanges.location = newLocation;
    if (newCallCenterNotes !== null) mondayChanges.call_center_notes = newCallCenterNotes;
    if (newRepNotes !== null) mondayChanges.rep_notes = newRepNotes;
    if (newLanguage !== null) mondayChanges.language = newLanguage;
    if (newLeadSource !== null) mondayChanges.lead_source = newLeadSource;
    if (createdAt !== null) mondayChanges.created_at = createdAt;

    // Fields for appointments
    const apptChanges: Record<string, unknown> = {};
    if (newStatus !== null) apptChanges.status = newStatus;
    if (newScheduledAt !== null) apptChanges.scheduled_at = newScheduledAt;
    if (matchedAssignedRep !== null) apptChanges.assigned_rep = matchedAssignedRep;
    if (newLocation !== null) apptChanges.location = newLocation;
    if (newCallCenterNotes !== null) apptChanges.call_center_notes = newCallCenterNotes;
    if (newRepNotes !== null) apptChanges.rep_notes = newRepNotes;
    if (newLanguage !== null) apptChanges.language = newLanguage;
    if (newLeadSource !== null) apptChanges.lead_source = newLeadSource;

    // Always update raw_monday with latest webhook data
    mondayChanges.raw_monday = body;
    apptChanges.raw_monday = body;
    mondayChanges.customer_id = customerId;
    apptChanges.customer_id = customerId;

    if (existingMonday) {
      // UPDATE only changed fields
      const { error: mondayError } = await supabase
        .from("monday_appointments")
        .update(mondayChanges)
        .eq("monday_item_id", String(itemId));
      if (mondayError) console.error("Error updating monday_appointments:", mondayError);
    } else {
      // INSERT new record with defaults
      const insertData = {
        monday_item_id: String(itemId),
        monday_board_id: String(boardId),
        name: customerName || null,
        status: newStatus || "Scheduled",
        lead_source: newLeadSource || "IMPACC",
        customer_id: customerId,
        raw_monday: body,
        ...nonNullFields({
          appointment_date: newAppointmentDate,
          appointment_time: newAppointmentTime,
          assigned_rep: matchedAssignedRep,
          location: newLocation,
          call_center_notes: newCallCenterNotes,
          rep_notes: newRepNotes,
          language: newLanguage,
        }),
        ...(createdAt ? { created_at: createdAt } : {}),
      };
      const { error: mondayError } = await supabase
        .from("monday_appointments")
        .insert(insertData);
      if (mondayError) console.error("Error inserting monday_appointments:", mondayError);
    }

    if (existingAppt) {
      // UPDATE only changed fields
      const { error: apptError } = await supabase
        .from("appointments")
        .update(apptChanges)
        .eq("monday_item_id", String(itemId));
      if (apptError) console.error("Error updating appointments:", apptError);
    } else {
      // INSERT new record with defaults
      const insertData = {
        customer_id: customerId,
        monday_item_id: String(itemId),
        monday_board_id: String(boardId),
        scheduled_at: newScheduledAt || new Date().toISOString(),
        status: newStatus || "Scheduled",
        lead_source: newLeadSource || "IMPACC",
        notes: `Monday Item: ${customerName}`,
        type: "consultation",
        raw_monday: body,
        ...nonNullFields({
          assigned_rep: matchedAssignedRep,
          location: newLocation,
          call_center_notes: newCallCenterNotes,
          rep_notes: newRepNotes,
          language: newLanguage,
        }),
      };
      const { error: apptError } = await supabase
        .from("appointments")
        .insert(insertData);
      if (apptError) {
        console.error("Error inserting appointments:", apptError);
        return new Response(JSON.stringify({ error: "Database error", details: apptError }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // ── Track status change in history ──
    if (newStatus && newStatus !== previousStatus) {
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

    console.log("Successfully processed Monday webhook for item:", itemId, "column:", columnId);

    return new Response(JSON.stringify({ success: true, itemId, columnId }), {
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
