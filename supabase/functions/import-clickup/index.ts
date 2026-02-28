import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Normalize an address string for fuzzy comparison.
 */
function normalizeAddress(addr: string): string {
  if (!addr) return "";
  return addr
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .replace(/\b(usa|united states|us)\b/gi, "")
    .replace(/\b(apt|suite|ste|unit|#)\s*/gi, "apt ")
    .trim();
}

function addressesMatch(a: string, b: string): boolean {
  const na = normalizeAddress(a);
  const nb = normalizeAddress(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const tokensA = na.split(" ").filter(Boolean);
  const tokensB = nb.split(" ").filter(Boolean);
  const smaller = tokensA.length < tokensB.length ? tokensA : tokensB;
  const larger = tokensA.length >= tokensB.length ? tokensA : tokensB;
  const matchCount = smaller.filter((t) => larger.includes(t)).length;
  return matchCount / smaller.length >= 0.8;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function parseCSV(csvContent: string): Record<string, string>[] {
  const rows: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];
    if (char === '"') {
      if (inQuotes && csvContent[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      current += char;
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && csvContent[i + 1] === "\n") i++;
      if (current.trim()) rows.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) rows.push(current);
  if (rows.length < 2) return [];

  const headers = parseCSVLine(rows[0]).map((h) => h.trim());
  const result: Record<string, string>[] = [];
  for (let i = 1; i < rows.length; i++) {
    const values = parseCSVLine(rows[i]);
    const row: Record<string, string> = {};
    headers.forEach((header, idx) => {
      row[header] = (values[idx] || "").trim();
    });
    result.push(row);
  }
  return result;
}

/**
 * Parse a combined "Customer Name" field.
 * May contain an address suffix for multi-project customers, e.g.:
 *   "John Smith - 123 Main St"
 *   "John Smith (123 Main St)"
 *   "Smith, John"
 * Returns { firstName, lastName, addressHint }
 */
function parseCustomerName(raw: string): {
  firstName: string;
  lastName: string;
  addressHint: string;
} {
  if (!raw) return { firstName: "", lastName: "", addressHint: "" };

  let name = raw.trim();
  let addressHint = "";

  // Check for address in parentheses: "John Smith (123 Main St)"
  const parenMatch = name.match(/^(.+?)\s*\((.+?)\)\s*$/);
  if (parenMatch) {
    name = parenMatch[1].trim();
    addressHint = parenMatch[2].trim();
  }

  // Check for address after dash/hyphen: "John Smith - 123 Main St"
  if (!addressHint) {
    const dashMatch = name.match(/^(.+?)\s*[-–—]\s*(\d+.+)$/);
    if (dashMatch) {
      name = dashMatch[1].trim();
      addressHint = dashMatch[2].trim();
    }
  }

  // Handle "Last, First" format
  if (name.includes(",")) {
    const parts = name.split(",").map((p) => p.trim());
    return { firstName: parts[1] || "", lastName: parts[0] || "", addressHint };
  }

  // Standard "First Last" or "First Middle Last"
  const parts = name.split(/\s+/);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "", addressHint };
  }
  const firstName = parts[0];
  const lastName = parts.slice(1).join(" ");
  return { firstName, lastName, addressHint };
}

const TERMINAL_STATUSES = ["Cancelled", "Voided", "Complete"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const csvContent: string = body.csvContent;

    if (!csvContent?.trim()) {
      return new Response(
        JSON.stringify({ error: "CSV content is required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const rows = parseCSV(csvContent);
    console.log(`Parsed ${rows.length} ClickUp rows`);
    if (rows.length > 0) {
      console.log("CSV headers:", Object.keys(rows[0]).join(", "));
    }

    if (rows.length === 0) {
      return new Response(
        JSON.stringify({ error: "No data rows found in CSV" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const clickupProjectIds: string[] = [];
    let successCount = 0;
    let mergedCount = 0;
    let createdCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    // Pre-fetch existing data
    const { data: allCustomers } = await supabase
      .from("customers")
      .select("id, first_name, last_name, address, email")
      .order("created_at", { ascending: false });

    const { data: allProjects } = await supabase
      .from("projects")
      .select(
        "id, customer_id, address, clickup_task_id, deal_status, data_source, permitting_status, funding_milestone, install_status, customer:customers(first_name, last_name)"
      )
      .order("created_at", { ascending: false });

    for (const row of rows) {
      try {
        // === 1. Parse customer name ===
        // Support both combined "Customer Name" and split first/last columns
        const rawName =
          row["Customer Name"] ||
          row["Name"] ||
          row["customer_name"] ||
          row["name"] ||
          "";
        const splitFirst =
          row["customer_firstName"] ||
          row["first_name"] ||
          row["firstName"] ||
          row["First Name"] ||
          "";
        const splitLast =
          row["customer_lastName"] ||
          row["last_name"] ||
          row["lastName"] ||
          row["Last Name"] ||
          "";

        let firstName = "";
        let lastName = "";
        let addressHint = "";

        if (splitFirst || splitLast) {
          firstName = splitFirst;
          lastName = splitLast;
        } else if (rawName) {
          const parsed = parseCustomerName(rawName);
          firstName = parsed.firstName;
          lastName = parsed.lastName;
          addressHint = parsed.addressHint;
        }

        if (!firstName && !lastName) {
          errorCount++;
          errors.push(`Row skipped: no customer name found`);
          continue;
        }

        // === 2. Extract new CSV columns ===
        const clickupTaskId =
          row["ClickUp Task Id"] ||
          row["clickup_task_id"] ||
          row["Task ID"] ||
          row["task_id"] ||
          "";
        const contractor =
          row["Contractor"] || row["contractor"] || "";
        const permitMilestone =
          row["Permit Milestone"] ||
          row["permit_milestone"] ||
          row["permitting_status"] ||
          row["Permitting Status"] ||
          "";
        const utilityStatus =
          row["Utility Status"] ||
          row["utility_status"] ||
          "";
        const liveFundingStatus =
          row["Live Funding Status"] ||
          row["live_funding_status"] ||
          row["funding_milestone"] ||
          row["Funding Milestone"] ||
          "";
        const cxStatus =
          row["CX Status / To-Do"] ||
          row["CX Status"] ||
          row["cx_status"] ||
          "";
        const financeExpiration =
          row["Finance Expiration Date"] ||
          row["finance_expiration_date"] ||
          "";
        const installStatus =
          row["Install Status"] ||
          row["install_status"] ||
          "";
        const projectType =
          row["Project Type"] ||
          row["project_type"] ||
          "";

        // Also support legacy columns for backwards compatibility
        const address =
          row["customer_address"] || row["address"] || row["Address"] || addressHint || "";
        const city = row["customer_city"] || row["city"] || row["City"] || "";
        const state = row["customer_state"] || row["state"] || row["State"] || "";
        const zip = row["customer_zip"] || row["zip"] || row["Zip"] || "";
        const email = row["customer_email"] || row["email"] || row["Email"] || "";
        const phone = row["customer_phone"] || row["phone"] || row["Phone"] || "";

        const fullAddress = [address, city, state, zip].filter(Boolean).join(", ");

        // === 3. Find or create customer ===
        let customerId: string | null = null;

        const matchingCustomer = (allCustomers || []).find((c) => {
          const nameMatch =
            c.first_name?.toLowerCase().trim() ===
              firstName.toLowerCase().trim() &&
            c.last_name?.toLowerCase().trim() ===
              lastName.toLowerCase().trim();
          if (!nameMatch) return false;
          // If we have an address hint or address, use it to disambiguate multi-project customers
          if ((address || addressHint) && c.address) {
            return addressesMatch(
              fullAddress || addressHint,
              c.address
            );
          }
          return !address && !addressHint;
        });

        if (matchingCustomer) {
          customerId = matchingCustomer.id;
          // Only fill in missing customer data, never override
          const updates: Record<string, unknown> = {};
          if (email && !matchingCustomer.email) updates.email = email;
          if (phone) updates.phone = phone;
          if (!matchingCustomer.address && address)
            updates.address = address;
          updates.is_lead = false;
          updates.lead_status = "Sale";

          if (Object.keys(updates).length > 0) {
            await supabase
              .from("customers")
              .update(updates)
              .eq("id", customerId);
          }
        } else {
          const { data: newCust, error: custErr } = await supabase
            .from("customers")
            .insert({
              first_name: firstName || "Unknown",
              last_name: lastName || "Unknown",
              email: email || null,
              phone: phone || null,
              address: address || addressHint || "TBD",
              city: city || null,
              state: state || null,
              zip: zip || null,
              is_lead: false,
              lead_status: "Sale",
            })
            .select("id")
            .single();

          if (custErr)
            throw new Error(`Customer creation failed: ${custErr.message}`);
          customerId = newCust.id;
          allCustomers?.push({
            id: customerId,
            first_name: firstName,
            last_name: lastName,
            address: address || addressHint,
            email: email || null,
          });
        }

        // === 4. Find existing project ===
        let existingProject: (typeof allProjects extends (infer T)[] | null ? T : never) | null = null;

        // First by clickup_task_id
        if (clickupTaskId) {
          existingProject =
            (allProjects || []).find(
              (p) => p.clickup_task_id === clickupTaskId
            ) || null;
        }

        // Then by customer name + address
        if (!existingProject) {
          existingProject =
            (allProjects || []).find((p) => {
              if (p.customer_id !== customerId) return false;
              // If address hint present, match against project address
              if ((address || addressHint) && p.address) {
                return addressesMatch(
                  fullAddress || addressHint,
                  p.address
                );
              }
              // No address to disambiguate - match by customer_id only if single project
              return true;
            }) || null;
        }

        // === 5. Build status updates (DO NOT override existing rich data) ===
        if (existingProject) {
          const existingId = existingProject.id;

          // Skip terminal statuses entirely
          if (TERMINAL_STATUSES.includes(existingProject.deal_status || "")) {
            await supabase
              .from("projects")
              .update({
                data_source: "clickup",
                clickup_task_id: clickupTaskId || existingProject.clickup_task_id || null,
              })
              .eq("id", existingId);
            clickupProjectIds.push(existingId);
            mergedCount++;
            successCount++;
            continue;
          }

          // Only update department statuses and new fields - NEVER override existing data
          const statusUpdate: Record<string, unknown> = {
            data_source: "clickup",
            deal_status: "Active",
          };

          if (clickupTaskId) statusUpdate.clickup_task_id = clickupTaskId;
          if (projectType) statusUpdate.project_type = projectType.toLowerCase();
          if (permitMilestone) statusUpdate.permitting_status = permitMilestone;
          if (liveFundingStatus) statusUpdate.funding_milestone = liveFundingStatus;
          // Use Install Status as primary, CX Status as fallback — always UPPERCASE
          const rawInstallStatus = installStatus || cxStatus || null;
          const effectiveInstallStatus = rawInstallStatus
            ? (rawInstallStatus.toLowerCase() === 'service' ? 'Service' : rawInstallStatus.toUpperCase())
            : null;
          if (effectiveInstallStatus) statusUpdate.install_status = effectiveInstallStatus;
          if (contractor) statusUpdate.assigned_crew_id = null; // clear, we'll handle contractor separately

          // Store utility status and finance expiration in equipment JSON or dedicated fields
          // Use the existing utility_company_name for utility status if no better field
          if (utilityStatus) statusUpdate.utility_company_name = utilityStatus;

          const { error: updateErr } = await supabase
            .from("projects")
            .update(statusUpdate)
            .eq("id", existingId);

          if (updateErr)
            throw new Error(`Project merge failed: ${updateErr.message}`);

          // Update project_department_status records
          if (permitMilestone) {
            await supabase
              .from("project_department_status")
              .update({ current_status_key: permitMilestone, updated_at: new Date().toISOString() })
              .eq("project_id", existingId)
              .eq("department", "Permitting");
          }
          if (liveFundingStatus) {
            await supabase
              .from("project_department_status")
              .update({ current_status_key: liveFundingStatus, updated_at: new Date().toISOString() })
              .eq("project_id", existingId)
              .eq("department", "Funding");
          }
          if (cxStatus) {
            await supabase
              .from("project_department_status")
              .update({ current_status_key: cxStatus, updated_at: new Date().toISOString() })
              .eq("project_id", existingId)
              .eq("department", "Install");
          }

          clickupProjectIds.push(existingId);
          mergedCount++;
        } else {
          // CREATE new project - minimal data since ClickUp is primarily for statuses
          const projectData: Record<string, unknown> = {
            customer_id: customerId,
            address: address || addressHint || null,
            city: city || null,
            state: state || null,
            zip: zip || null,
            deal_status: "Active",
            install_status: installStatus
              ? (installStatus.toLowerCase() === 'service' ? 'Service' : installStatus.toUpperCase())
              : (cxStatus ? cxStatus.toUpperCase() : "PENDING WELCOME CALL"),
            permitting_status: permitMilestone || "Verify Approved System Size",
            funding_milestone: liveFundingStatus || "Intake",
            data_source: "clickup",
            clickup_task_id: clickupTaskId || null,
            project_type: projectType ? projectType.toLowerCase() : null,
          };

          if (utilityStatus) projectData.utility_company_name = utilityStatus;

          const { data: newProj, error: projErr } = await supabase
            .from("projects")
            .insert(projectData)
            .select("id")
            .single();

          if (projErr)
            throw new Error(`Project creation failed: ${projErr.message}`);
          clickupProjectIds.push(newProj.id);
          createdCount++;

          // Create department status records
          const deptStatuses = [
            {
              department: "Install",
              current_status_key: cxStatus || "PENDING_WELCOME_CALL",
            },
            {
              department: "Permitting",
              current_status_key: permitMilestone || "VERIFY_APPROVED_SYSTEM_SIZE",
            },
            {
              department: "Funding",
              current_status_key: liveFundingStatus || "Intake",
            },
          ];
          await supabase.from("project_department_status").insert(
            deptStatuses.map((d) => ({
              project_id: newProj.id,
              department: d.department,
              current_status_key: d.current_status_key,
            }))
          );

          await supabase.from("activities").insert({
            project_id: newProj.id,
            customer_id: customerId,
            activity_type: "project_created",
            content: `Project imported from ClickUp${clickupTaskId ? ` (Task: ${clickupTaskId})` : ""}`,
            metadata: { source: "clickup", clickup_task_id: clickupTaskId },
          });
        }

        successCount++;
      } catch (err) {
        errorCount++;
        const msg = err instanceof Error ? err.message : String(err);
        const rowName =
          row["Customer Name"] ||
          row["Name"] ||
          `${row["customer_firstName"] || ""} ${row["customer_lastName"] || ""}`.trim() ||
          "?";
        errors.push(`${rowName}: ${msg}`);
        console.error("Row error:", err);
      }
    }

    // === 6. Inactivate non-ClickUp projects ===
    const { data: activeNonClickup, error: normErr } = await supabase
      .from("projects")
      .update({ deal_status: "Inactive" })
      .eq("deal_status", "Active")
      .not("data_source", "in", '("clickup","subcontractor_hub")')
      .not(
        "deal_status",
        "in",
        `(${TERMINAL_STATUSES.map((s) => `"${s}"`).join(",")})`
      )
      .select("id");

    const inactivatedCount = activeNonClickup?.length || 0;
    if (normErr) {
      console.error("Status normalization error:", normErr);
    } else {
      console.log(`Inactivated ${inactivatedCount} non-ClickUp projects`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `ClickUp import completed. ${createdCount} created, ${mergedCount} merged, ${errorCount} errors. ${inactivatedCount} non-ClickUp projects set to Inactive.`,
        successCount,
        createdCount,
        mergedCount,
        errorCount,
        inactivatedCount,
        errors: errors.slice(0, 20),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("ClickUp import error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
