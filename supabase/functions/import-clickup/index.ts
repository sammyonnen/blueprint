import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Normalize an address string for fuzzy comparison.
 * Strips punctuation, extra spaces, common suffixes like "USA", and lowercases.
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

/**
 * Compare two addresses with fuzzy matching.
 * Returns true if they're considered the same address.
 */
function addressesMatch(a: string, b: string): boolean {
  const na = normalizeAddress(a);
  const nb = normalizeAddress(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  // Check if one contains the other (handles extra info like zip/state appended)
  if (na.includes(nb) || nb.includes(na)) return true;
  // Token-based comparison: at least 80% of tokens match
  const tokensA = na.split(" ").filter(Boolean);
  const tokensB = nb.split(" ").filter(Boolean);
  const smaller = tokensA.length < tokensB.length ? tokensA : tokensB;
  const larger = tokensA.length >= tokensB.length ? tokensA : tokensB;
  const matchCount = smaller.filter(t => larger.includes(t)).length;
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
  // Handle multiline quoted fields with character-by-character parsing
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

function parseNumber(value: string): number | null {
  if (!value) return null;
  const num = parseFloat(value.replace(/[,$%]/g, ""));
  return isNaN(num) ? null : num;
}

function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;
  // Handle M/D/YYYY
  const parts = dateStr.split("/");
  if (parts.length === 3) {
    const month = parts[0].padStart(2, "0");
    const day = parts[1].padStart(2, "0");
    const year = parts[2];
    return `${year}-${month}-${day}`;
  }
  // Handle YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return dateStr.substring(0, 10);
  return null;
}

function mapFinanceType(lender: string): string {
  const lower = (lender || "").toLowerCase();
  if (lower.includes("lightreach")) return "lightreach";
  if (lower.includes("enfin")) return "enfin";
  if (lower.includes("cash")) return "cash";
  return "lightreach";
}

function normalizeDealStatus(status: string): string {
  const upper = (status || "").toUpperCase().trim();
  if (upper === "ACTIVE") return "Active";
  if (upper === "CANCELLED" || upper === "CANCELED") return "Cancelled";
  if (upper === "COMPLETE" || upper === "COMPLETED") return "Complete";
  if (upper === "VOIDED" || upper === "VOID") return "Voided";
  if (upper === "PENDING") return "Pending";
  if (upper === "INACTIVE") return "Inactive";
  return status || "Active";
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
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const rows = parseCSV(csvContent);
    console.log(`Parsed ${rows.length} ClickUp rows`);

    if (rows.length === 0) {
      return new Response(
        JSON.stringify({ error: "No data rows found in CSV" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Track all ClickUp-imported project IDs for status normalization
    const clickupProjectIds: string[] = [];
    let successCount = 0;
    let mergedCount = 0;
    let createdCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    // Pre-fetch all existing customers for matching
    const { data: allCustomers } = await supabase
      .from("customers")
      .select("id, first_name, last_name, address, email")
      .order("created_at", { ascending: false });

    // Pre-fetch all existing projects for duplicate detection
    const { data: allProjects } = await supabase
      .from("projects")
      .select("id, customer_id, address, clickup_task_id, deal_status, data_source, customer:customers(first_name, last_name)")
      .order("created_at", { ascending: false });

    for (const row of rows) {
      try {
        // Extract customer info - support common ClickUp column variations
        const firstName = row.customer_firstName || row.first_name || row.firstName || row["First Name"] || "";
        const lastName = row.customer_lastName || row.last_name || row.lastName || row["Last Name"] || "";
        const email = row.customer_email || row.email || row["Email"] || "";
        const phone = row.customer_phone || row.phone || row["Phone"] || "";
        const address = row.customer_address || row.address || row["Address"] || "";
        const city = row.customer_city || row.city || row["City"] || "";
        const state = row.customer_state || row.state || row["State"] || "";
        const zip = row.customer_zip || row.zip || row["Zip"] || "";
        const clickupTaskId = row.clickup_task_id || row.task_id || row["Task ID"] || "";

        if (!firstName && !lastName) {
          errorCount++;
          errors.push(`Row skipped: no customer name found`);
          continue;
        }

        const fullAddress = [address, city, state, zip].filter(Boolean).join(", ");

        // 1. Find or create customer
        let customerId: string | null = null;

        // Match by name + address (fuzzy)
        const matchingCustomer = (allCustomers || []).find((c) => {
          const nameMatch =
            c.first_name?.toLowerCase().trim() === firstName.toLowerCase().trim() &&
            c.last_name?.toLowerCase().trim() === lastName.toLowerCase().trim();
          if (!nameMatch) return false;
          // If address provided, match fuzzy
          if (address && c.address) {
            return addressesMatch(fullAddress, [c.address].join(", "));
          }
          // If no address on either side, match by name alone
          return !address || !c.address;
        });

        if (matchingCustomer) {
          customerId = matchingCustomer.id;
          // Update customer with any new info from ClickUp
          const updates: Record<string, unknown> = {};
          if (email && !matchingCustomer.email) updates.email = email;
          if (phone) updates.phone = phone;
          if (address) updates.address = address;
          if (city) updates.city = city;
          if (state) updates.state = state;
          if (zip) updates.zip = zip;
          updates.is_lead = false;
          updates.lead_status = "Sale";

          if (Object.keys(updates).length > 0) {
            await supabase.from("customers").update(updates).eq("id", customerId);
          }
        } else {
          const { data: newCust, error: custErr } = await supabase
            .from("customers")
            .insert({
              first_name: firstName || "Unknown",
              last_name: lastName || "Unknown",
              email: email || null,
              phone: phone || null,
              address: address || "TBD",
              city: city || null,
              state: state || null,
              zip: zip || null,
              is_lead: false,
              lead_status: "Sale",
              office: row.office || null,
            })
            .select("id")
            .single();

          if (custErr) throw new Error(`Customer creation failed: ${custErr.message}`);
          customerId = newCust.id;
          // Add to local cache
          allCustomers?.push({
            id: customerId,
            first_name: firstName,
            last_name: lastName,
            address: address,
            email: email || null,
          });
        }

        // 2. Check for duplicate project
        let existingProjectId: string | null = null;

        // First check by clickup_task_id (exact dedup on re-import)
        if (clickupTaskId) {
          const existing = (allProjects || []).find(
            (p) => p.clickup_task_id === clickupTaskId
          );
          if (existing) existingProjectId = existing.id;
        }

        // Then check by customer name + address
        if (!existingProjectId) {
          const existing = (allProjects || []).find((p) => {
            const cust = p.customer as any;
            if (!cust) return false;
            const nameMatch =
              cust.first_name?.toLowerCase().trim() === firstName.toLowerCase().trim() &&
              cust.last_name?.toLowerCase().trim() === lastName.toLowerCase().trim();
            if (!nameMatch) return false;
            if (address && p.address) {
              return addressesMatch(fullAddress, p.address);
            }
            return false;
          });
          if (existing) existingProjectId = existing.id;
        }

        // 3. Build project data
        const lender = row.lender || row["Lender"] || "";
        const dealStatus = normalizeDealStatus(row.status || row.deal_status || row["Status"] || "Active");
        const repName = row.rep_name || row.sales_rep_name || row["Sales Rep"] || null;
        const repEmail = row.rep_email || row.sales_rep_email || row["Rep Email"] || null;

        const projectData: Record<string, unknown> = {
          customer_id: customerId,
          address: address || null,
          city: city || null,
          state: state || null,
          zip: zip || null,
          type: row.Type ? row.Type.toLowerCase() : "valoa",
          finance_type: mapFinanceType(lender),
          deal_status: dealStatus,
          install_status: row.install_status || row["Install Status"] || "PENDING WELCOME CALL",
          permitting_status: row.permitting_status || row["Permitting Status"] || "Verify Approved System Size",
          funding_milestone: row.funding_milestone || row["Funding Milestone"] || null,
          system_size: parseNumber(row.system_size || row["System Size"] || ""),
          panel_count: parseNumber(row.panel_count || row["Panel Count"] || ""),
          inverter_count: parseNumber(row.inverter_count || row["Inverter Count"] || ""),
          panel_name: row.panel_name || row["Panel"] || null,
          inverter_name: row.inverter_name || row["Inverter"] || null,
          lender: lender || null,
          sold_date: parseDate(row.sold_date || row["Sold Date"] || ""),
          contract_value: parseNumber(row.contract_value || row["Contract Value"] || ""),
          lead_source: row.lead_source || row["Lead Source"] || null,
          sales_company: row.sales_company || row["Sales Company"] || null,
          sales_rep_name: repName,
          sales_rep_email: repEmail,
          utility_company_name: row.utilityCompany_name || row["Utility"] || null,
          data_source: "clickup",
          clickup_task_id: clickupTaskId || null,
        };

        // Set funding milestone based on finance type if not provided
        if (!projectData.funding_milestone) {
          const ft = (projectData.finance_type as string) || "lightreach";
          if (ft === "lightreach") projectData.funding_milestone = "Intake";
          else if (ft === "enfin") projectData.funding_milestone = "Submit Contract";
          else if (ft === "cash") projectData.funding_milestone = "60% Due (Sale)";
          else projectData.funding_milestone = "Intake";
        }

        if (existingProjectId) {
          // MERGE: ClickUp overrides, but preserve existing data where ClickUp is empty
          // Skip terminal statuses
          const existingProject = (allProjects || []).find(p => p.id === existingProjectId);
          if (existingProject && TERMINAL_STATUSES.includes(existingProject.deal_status || "")) {
            // Don't modify terminal projects, but still mark as clickup
            await supabase
              .from("projects")
              .update({ data_source: "clickup", clickup_task_id: clickupTaskId || null })
              .eq("id", existingProjectId);
            clickupProjectIds.push(existingProjectId);
            mergedCount++;
            successCount++;
            continue;
          }

          // Remove null/empty values so we don't overwrite good data with blanks
          const updateData: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(projectData)) {
            if (key === "customer_id") continue; // Don't change customer linkage
            if (value !== null && value !== undefined && value !== "") {
              updateData[key] = value;
            }
          }

          const { error: updateErr } = await supabase
            .from("projects")
            .update(updateData)
            .eq("id", existingProjectId);

          if (updateErr) throw new Error(`Project merge failed: ${updateErr.message}`);
          clickupProjectIds.push(existingProjectId);
          mergedCount++;
        } else {
          // CREATE new project
          const { data: newProj, error: projErr } = await supabase
            .from("projects")
            .insert(projectData)
            .select("id")
            .single();

          if (projErr) throw new Error(`Project creation failed: ${projErr.message}`);
          clickupProjectIds.push(newProj.id);
          createdCount++;

          // Create department status records
          const deptStatuses = [
            { department: "Install", current_status_key: (projectData.install_status as string) || "PENDING_WELCOME_CALL" },
            { department: "Permitting", current_status_key: "VERIFY_APPROVED_SYSTEM_SIZE" },
            { department: "Funding", current_status_key: (projectData.funding_milestone as string) || "Intake" },
          ];
          await supabase.from("project_department_status").insert(
            deptStatuses.map((d) => ({
              project_id: newProj.id,
              department: d.department,
              current_status_key: d.current_status_key,
            }))
          );

          // Log activity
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
        const name = row.customer_firstName || row.first_name || "?";
        errors.push(`${name} ${row.customer_lastName || row.last_name || ""}: ${msg}`);
        console.error("Row error:", err);
      }
    }

    // 4. Status normalization: set non-ClickUp active projects to Inactive
    // Don't touch terminal statuses (Cancelled, Voided, Complete)
    const { data: activeNonClickup, error: normErr } = await supabase
      .from("projects")
      .update({ deal_status: "Inactive" })
      .eq("deal_status", "Active")
      .not("data_source", "in", '("clickup","subcontractor_hub")')
      .not("deal_status", "in", `(${TERMINAL_STATUSES.map(s => `"${s}"`).join(",")})`)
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
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
