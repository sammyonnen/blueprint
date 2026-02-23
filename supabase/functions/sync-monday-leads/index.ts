import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MONDAY_BOARD_ID = "8984115879";

// Column ID → internal field mapping (primary, most reliable)
const ID_TO_FIELD: Record<string, string> = {
  "contact_phone": "phone",
  "email_mkpf20yc": "email",
  "text_mknswza1": "address",
  "text_mknssw29": "city",
  "single_selectkcszspi": "state",
  "text_mkz5nx1t": "zip",
  "dropdown_mm00w2ba": "assigned_rep",
  "dropdown_mm07cn4k": "appointment_time",
  "date_mknsh53q": "appointment_date",
  "color_mm0qq8vf": "appointment_type",
  "color_mknstfrb": "appointment_outcome",
  "text_mkzd5fkv": "call_center_notes",
  "date3c93vips": "date_submitted",
};

// Column title → internal field mapping (fallback)
const TITLE_TO_FIELD: Record<string, string> = {
  "Appointment Outcome": "appointment_outcome",
  "Appointment Date": "appointment_date",
  "Appointment Time": "appointment_time",
  "Assigned Rep": "assigned_rep",
  "Language": "language",
  "Phone": "phone",
  "Email": "email",
  "State": "state",
  "Address": "address",
  "City": "city",
  "Zip": "zip",
  "Call Center Notes": "call_center_notes",
  "Date Submitted": "date_submitted",
  "Rep Notes": "rep_notes",
  "Lead Source": "lead_source",
  "Appointment Type": "appointment_type",
  "Status": "status_legacy",
};

function parseTimeString(timeStr: string): string | null {
  if (!timeStr) return null;
  // Handle duplicate values like "3:00pm, 3:00pm" - take the first one
  const firstValue = timeStr.split(",")[0].trim();
  const normalized = firstValue.toLowerCase().replace(/\s+/g, "").trim();
  if (!normalized) return null;
  const match = normalized.match(/^(\d{1,2}):?(\d{2})?\s*(am|pm)?$/i);
  if (!match) return null;
  let hours = parseInt(match[1]);
  const minutes = match[2] ? parseInt(match[2]) : 0;
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}:00`;
}

async function fetchAllMondayItems(apiKey: string): Promise<any[]> {
  const allItems: any[] = [];
  let cursor: string | null = null;
  let isFirstPage = true;

  while (true) {
    let query: string;
    if (isFirstPage) {
      query = `query {
        boards(ids: ${MONDAY_BOARD_ID}) {
          items_page(limit: 500) {
            cursor
            items {
              id
              name
              column_values {
                column {
                  id
                  title
                }
                text
              }
            }
          }
        }
      }`;
    } else {
      query = `query {
        next_items_page(cursor: "${cursor}", limit: 500) {
          cursor
          items {
            id
            name
            column_values {
              column {
                id
                title
              }
              text
            }
          }
        }
      }`;
    }

    const response = await fetch("https://api.monday.com/v2", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": apiKey,
        "API-Version": "2024-10",
      },
      body: JSON.stringify({ query }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Monday API error ${response.status}: ${text}`);
    }

    const result = await response.json();
    
    if (result.errors) {
      throw new Error(`Monday GraphQL errors: ${JSON.stringify(result.errors)}`);
    }

    let page;
    if (isFirstPage) {
      page = result.data?.boards?.[0]?.items_page;
    } else {
      page = result.data?.next_items_page;
    }

    if (!page?.items?.length) break;

    allItems.push(...page.items);
    cursor = page.cursor;
    isFirstPage = false;

    console.log(`Fetched ${allItems.length} items so far...`);

    if (!cursor) break;
  }

  return allItems;
}

function extractFieldsFromItem(item: any): Record<string, string | null> {
  const fields: Record<string, string | null> = {};
  const seenFields = new Set<string>();
  
  for (const cv of item.column_values || []) {
    const colId = cv.column?.id;
    const title = cv.column?.title;
    const text = cv.text;
    
    // Prefer column ID mapping (most reliable, avoids duplicate title issues)
    let fieldKey: string | undefined;
    if (colId && ID_TO_FIELD[colId]) {
      fieldKey = ID_TO_FIELD[colId];
    } else if (title && TITLE_TO_FIELD[title] && !seenFields.has(TITLE_TO_FIELD[title])) {
      fieldKey = TITLE_TO_FIELD[title];
    }
    
    if (fieldKey && !seenFields.has(fieldKey)) {
      seenFields.add(fieldKey);
      fields[fieldKey] = text && text.trim() !== "" ? text.trim() : null;
    }
  }
  
  return fields;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const mondayApiKey = Deno.env.get("MONDAY_API_KEY");
    if (!mondayApiKey) {
      throw new Error("MONDAY_API_KEY not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("Starting Monday.com board sync...");
    const items = await fetchAllMondayItems(mondayApiKey);
    console.log(`Fetched ${items.length} total items from Monday board ${MONDAY_BOARD_ID}`);

    // Get IMPACC lead source for new customers
    const { data: leadSource } = await supabase
      .from("lead_sources")
      .select("id")
      .eq("name", "IMPACC")
      .single();

    // Pre-fetch all sales reps for matching
    const { data: allReps } = await supabase
      .from("sales_reps")
      .select("name")
      .eq("is_active", true);
    const repNames = (allReps || []).map(r => r.name.toLowerCase());

    let updatedCount = 0;
    let createdCount = 0;
    let errorCount = 0;

    for (const item of items) {
      try {
        const mondayItemId = String(item.id);
        const itemName = item.name || "";
        const fields = extractFieldsFromItem(item);

        // Log fields for debugging
        console.log(`Item ${mondayItemId} (${itemName}): phone=${fields.phone}, email=${fields.email}, outcome=${fields.appointment_outcome}, time=${fields.appointment_time}`);

        // Parse time
        const parsedTime = fields.appointment_time ? parseTimeString(fields.appointment_time) : null;

        // Build location from address parts
        const locationParts: string[] = [];
        if (fields.address) locationParts.push(fields.address);
        if (fields.city) locationParts.push(fields.city);
        if (fields.state) locationParts.push(fields.state);
        if (fields.zip) locationParts.push(fields.zip);
        const location = locationParts.length > 0 ? locationParts.join(", ") : null;

        // Build scheduled_at
        let scheduledAt: string | null = null;
        if (fields.appointment_date && parsedTime) {
          scheduledAt = `${fields.appointment_date}T${parsedTime}Z`;
        } else if (fields.appointment_date) {
          scheduledAt = `${fields.appointment_date}T00:00:00Z`;
        }

        // Match assigned rep
        let assignedRep = fields.assigned_rep;
        if (assignedRep) {
          const matched = repNames.includes(assignedRep.toLowerCase());
          if (!matched) {
            assignedRep = "Unassigned";
          }
        }

        // Parse created_at from date_submitted
        let createdAt: string | null = null;
        if (fields.date_submitted) {
          const parsed = new Date(fields.date_submitted);
          if (!isNaN(parsed.getTime())) createdAt = parsed.toISOString();
        }

        // Use appointment_outcome as the primary status, fall back to status_legacy
        const primaryStatus = fields.appointment_outcome || fields.status_legacy || "Scheduled";

        // Check if record already exists
        const { data: existingMonday } = await supabase
          .from("monday_appointments")
          .select("id, customer_id")
          .eq("monday_item_id", mondayItemId)
          .maybeSingle();

        // Customer handling
        const nameParts = itemName.split(" ");
        const firstName = nameParts[0] || "Unknown";
        const lastName = nameParts.slice(1).join(" ") || "Customer";

        let customerId = existingMonday?.customer_id || null;

        if (!customerId && itemName) {
          // Try to find existing customer
          const { data: existingCustomer } = await supabase
            .from("customers")
            .select("id, address, phone, email")
            .ilike("first_name", firstName)
            .ilike("last_name", lastName.length > 0 ? lastName : firstName)
            .maybeSingle();

          if (existingCustomer) {
            customerId = existingCustomer.id;
            // Enrich if needed
            const updates: Record<string, unknown> = {};
            if ((!existingCustomer.address || existingCustomer.address === "TBD") && location) {
              updates.address = location;
              if (fields.city) updates.city = fields.city;
              if (fields.state) updates.state = fields.state;
              if (fields.zip) updates.zip = fields.zip;
            }
            if (!existingCustomer.phone && fields.phone) updates.phone = fields.phone;
            if (!existingCustomer.email && fields.email) updates.email = fields.email;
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
                address: location || "TBD",
                city: fields.city || null,
                state: fields.state || null,
                zip: fields.zip || null,
                email: fields.email || null,
                phone: fields.phone || null,
                lead_source_id: leadSource?.id || null,
                lead_status: primaryStatus,
                is_lead: true,
              })
              .select("id")
              .single();

            if (customerError) {
              console.error(`Error creating customer for ${itemName}:`, customerError);
            } else {
              customerId = newCustomer?.id || null;
            }
          }
        }

        // Also update existing customer contact info if we have it now but they don't
        if (customerId && (fields.phone || fields.email)) {
          const { data: existCust } = await supabase
            .from("customers")
            .select("phone, email")
            .eq("id", customerId)
            .single();
          if (existCust) {
            const contactUpdates: Record<string, unknown> = {};
            if (!existCust.phone && fields.phone) contactUpdates.phone = fields.phone;
            if (!existCust.email && fields.email) contactUpdates.email = fields.email;
            if (Object.keys(contactUpdates).length > 0) {
              await supabase.from("customers").update(contactUpdates).eq("id", customerId);
            }
          }
        }

        if (!customerId) {
          console.log(`Skipping item ${mondayItemId} (${itemName}): no customer`);
          continue;
        }

        // Build monday_appointments payload
        const mondayPayload: Record<string, unknown> = {
          monday_item_id: mondayItemId,
          monday_board_id: MONDAY_BOARD_ID,
          name: itemName || null,
          customer_id: customerId,
          status: primaryStatus,
          appointment_date: fields.appointment_date || null,
          appointment_time: parsedTime || null,
          assigned_rep: assignedRep || null,
          location: location || null,
          call_center_notes: fields.call_center_notes || null,
          rep_notes: fields.rep_notes || null,
          language: fields.language || null,
          lead_source: fields.lead_source || "IMPACC",
        };
        if (createdAt) mondayPayload.created_at = createdAt;

        // Build appointments payload - use appointment_outcome as the status
        const apptPayload: Record<string, unknown> = {
          customer_id: customerId,
          monday_item_id: mondayItemId,
          monday_board_id: MONDAY_BOARD_ID,
          scheduled_at: scheduledAt || new Date().toISOString(),
          status: primaryStatus,
          assigned_rep: assignedRep || null,
          location: location || null,
          call_center_notes: fields.call_center_notes || null,
          rep_notes: fields.rep_notes || null,
          language: fields.language || null,
          lead_source: fields.lead_source || "IMPACC",
          notes: `Monday Item: ${itemName}`,
          type: "consultation",
        };

        if (existingMonday) {
          // Update existing records
          const { error: mondayErr } = await supabase
            .from("monday_appointments")
            .update(mondayPayload)
            .eq("monday_item_id", mondayItemId);
          if (mondayErr) console.error(`Error updating monday_appointments for ${mondayItemId}:`, mondayErr);

          const { error: apptErr } = await supabase
            .from("appointments")
            .update(apptPayload)
            .eq("monday_item_id", mondayItemId);
          if (apptErr) console.error(`Error updating appointments for ${mondayItemId}:`, apptErr);

          updatedCount++;
        } else {
          // Insert new records
          const { error: mondayErr } = await supabase
            .from("monday_appointments")
            .insert(mondayPayload);
          if (mondayErr) console.error(`Error inserting monday_appointments for ${mondayItemId}:`, mondayErr);

          const { error: apptErr } = await supabase
            .from("appointments")
            .insert(apptPayload);
          if (apptErr) console.error(`Error inserting appointments for ${mondayItemId}:`, apptErr);

          createdCount++;
        }

        // Update customer lead_status
        if (primaryStatus) {
          await supabase
            .from("customers")
            .update({ lead_status: primaryStatus })
            .eq("id", customerId);
        }
      } catch (itemError) {
        console.error(`Error processing item ${item.id}:`, itemError);
        errorCount++;
      }
    }

    const summary = {
      success: true,
      total_fetched: items.length,
      updated: updatedCount,
      created: createdCount,
      errors: errorCount,
    };
    console.log("Sync complete:", JSON.stringify(summary));

    return new Response(JSON.stringify(summary), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Sync error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
