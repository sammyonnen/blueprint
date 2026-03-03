import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeStr(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, " ").replace(/\s+/g, " ").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { csvContent, csvUrl, storagePath, forceMapping } = await req.json();
    let content = csvContent;
    if (!content && storagePath) {
      const { data: fileData, error: fileErr } = await supabase.storage
        .from("ahj-data")
        .download(storagePath);
      if (fileErr) {
        return new Response(
          JSON.stringify({ error: `Storage download failed: ${fileErr.message}` }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      content = await fileData.text();
    }
    if (!content && csvUrl) {
      const resp = await fetch(csvUrl);
      content = await resp.text();
    }
    if (!content) {
      return new Response(
        JSON.stringify({ error: "No csvContent, csvUrl, or storagePath provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse CSV - handle multiline quoted fields
    const rawLines = content.split("\n");
    const rows: string[][] = [];
    let currentRow = "";
    let inQuotes = false;

    for (const line of rawLines) {
      currentRow += (currentRow ? "\n" : "") + line;
      for (const char of line) {
        if (char === '"') inQuotes = !inQuotes;
      }
      if (!inQuotes) {
        rows.push(parseCSVLine(currentRow));
        currentRow = "";
        inQuotes = false;
      }
    }
    if (currentRow) {
      rows.push(parseCSVLine(currentRow));
    }

    // First row is header
    const header = rows[0];
    const taskIdIdx = header.indexOf("Task ID");
    const commentIdx = header.indexOf("Comment Value");
    const dateIdx = header.indexOf("Comment Date");
    const commenterIdx = header.indexOf("Commenter");
    const commentIdIdx = header.indexOf("Comment ID");
    const customerNameIdx = header.indexOf("Customer Name");

    if (taskIdIdx === -1 || commentIdx === -1 || dateIdx === -1 || customerNameIdx === -1) {
      return new Response(
        JSON.stringify({ error: "Missing required columns", header }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get all projects with customer info
    const { data: projects, error: projErr } = await supabase
      .from("projects")
      .select("id, customer_id, clickup_task_id, address, customers!inner(first_name, last_name)")
      .not("deal_status", "eq", "Voided");

    if (projErr) throw projErr;

    // Build lookup: clickup_task_id -> project (direct match)
    const projectsByTaskId = new Map<string, { id: string; customer_id: string }>();
    // Build lookup: normalized customer name -> project(s)
    // For multi-project customers, the CSV name includes address like "Aaron Baril - 29 Ava Rd"
    const projectsByName = new Map<string, { id: string; customer_id: string; address: string | null }[]>();
    const projectsByNameAndAddr = new Map<string, { id: string; customer_id: string }>();

    for (const p of projects || []) {
      // Index by clickup_task_id first (highest priority match)
      if (p.clickup_task_id) {
        projectsByTaskId.set(p.clickup_task_id, { id: p.id, customer_id: p.customer_id });
      }

      const c = (p as any).customers;
      if (!c) continue;
      const fullName = normalizeStr(`${c.first_name} ${c.last_name}`);
      if (!projectsByName.has(fullName)) projectsByName.set(fullName, []);
      projectsByName.get(fullName)!.push({ id: p.id, customer_id: p.customer_id, address: p.address });

      // Also index by name + address for multi-project disambiguation
      if (p.address) {
        const nameAddr = normalizeStr(`${c.first_name} ${c.last_name} ${p.address}`);
        projectsByNameAndAddr.set(nameAddr, { id: p.id, customer_id: p.customer_id });
      }
    }

    // Build task_id -> customer name mapping from CSV (first occurrence)
    const taskToCustomer = new Map<string, string>();
    const dataRows = rows.slice(1).filter((r) => r.length > Math.max(taskIdIdx, commentIdx, dateIdx));
    for (const row of dataRows) {
      const taskId = row[taskIdIdx]?.trim();
      const custName = row[customerNameIdx]?.trim();
      if (taskId && custName && !taskToCustomer.has(taskId)) {
        taskToCustomer.set(taskId, custName);
      }
    }

    // Resolve task_id -> project
    const taskToProject = new Map<string, { id: string; customer_id: string }>();
    const unmatchedTasks: string[] = [];

    for (const [taskId, csvName] of taskToCustomer) {
      let matched = false;

      // Priority 0: Force mapping provided in request
      if (forceMapping && forceMapping[taskId]) {
        taskToProject.set(taskId, forceMapping[taskId]);
        matched = true;
      }

      // Priority 1: Match by clickup_task_id already set on a project
      if (!matched) {
        const directMatch = projectsByTaskId.get(taskId);
        if (directMatch) {
          taskToProject.set(taskId, directMatch);
          matched = true;
        }
      }

      // Priority 2: Check if name contains " - " indicating address disambiguation
      if (!matched && csvName.includes(" - ")) {
        const parts = csvName.split(" - ");
        const name = parts[0].trim();
        const addr = parts.slice(1).join(" - ").trim();
        // Try exact name+address match
        const key = normalizeStr(`${name} ${addr}`);
        const proj = projectsByNameAndAddr.get(key);
        if (proj) {
          taskToProject.set(taskId, proj);
          matched = true;
        }
        // Try partial address match
        if (!matched) {
          const nameNorm = normalizeStr(name);
          const addrNorm = normalizeStr(addr);
          const candidates = projectsByName.get(nameNorm);
          if (candidates) {
            for (const c of candidates) {
              if (c.address && normalizeStr(c.address).includes(addrNorm)) {
                taskToProject.set(taskId, { id: c.id, customer_id: c.customer_id });
                matched = true;
                break;
              }
            }
            // Try reverse: CSV address contained in project address
            if (!matched) {
              for (const c of candidates) {
                if (c.address && addrNorm.includes(normalizeStr(c.address))) {
                  taskToProject.set(taskId, { id: c.id, customer_id: c.customer_id });
                  matched = true;
                  break;
                }
              }
            }
          }
        }
      }

      if (!matched) {
        // Simple name match
        const nameNorm = normalizeStr(csvName);
        const candidates = projectsByName.get(nameNorm);
        if (candidates && candidates.length === 1) {
          taskToProject.set(taskId, { id: candidates[0].id, customer_id: candidates[0].customer_id });
          matched = true;
        } else if (candidates && candidates.length > 1) {
          // Multiple projects, can't disambiguate without address - skip
          unmatchedTasks.push(`${taskId}: "${csvName}" has ${candidates.length} projects, needs address`);
        }
      }

      if (!matched && !unmatchedTasks.find(u => u.startsWith(taskId))) {
        unmatchedTasks.push(`${taskId}: "${csvName}" not found`);
      }
    }

    // Update clickup_task_id on matched projects
    let clickupUpdated = 0;
    for (const [taskId, proj] of taskToProject) {
      const { error } = await supabase
        .from("projects")
        .update({ clickup_task_id: taskId })
        .eq("id", proj.id);
      if (!error) clickupUpdated++;
    }

    // Now insert activities
    let inserted = 0;
    let skipped = 0;
    let noMatch = 0;
    const errors: string[] = [];
    const batch: any[] = [];
    const seenCommentIds = new Set<string>();

    for (const row of dataRows) {
      const taskId = row[taskIdIdx]?.trim();
      const comment = row[commentIdx]?.trim();
      const dateMs = row[dateIdx]?.trim();
      const commenter = row[commenterIdx]?.trim() || "Unknown";
      const commentId = row[commentIdIdx]?.trim() || "";
      const customerName = row[customerNameIdx]?.trim() || "";

      if (!taskId || !comment) {
        skipped++;
        continue;
      }

      // Deduplicate by comment ID
      if (commentId && seenCommentIds.has(commentId)) {
        skipped++;
        continue;
      }
      if (commentId) seenCommentIds.add(commentId);

      const proj = taskToProject.get(taskId);
      if (!proj) {
        noMatch++;
        continue;
      }

      let createdAt: string;
      try {
        createdAt = new Date(parseInt(dateMs)).toISOString();
      } catch {
        createdAt = new Date().toISOString();
      }

      batch.push({
        project_id: proj.id,
        customer_id: proj.customer_id,
        activity_type: "clickup_comment",
        content: comment,
        metadata: {
          commenter,
          clickup_comment_id: commentId,
          clickup_task_id: taskId,
          customer_name: customerName,
        },
        created_at: createdAt,
      });
      inserted++;
    }

    // Insert in batches of 500
    for (let i = 0; i < batch.length; i += 500) {
      const chunk = batch.slice(i, i + 500);
      const { error: insErr } = await supabase.from("activities").insert(chunk);
      if (insErr) {
        errors.push(`Batch ${Math.floor(i / 500)}: ${insErr.message}`);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        totalRows: dataRows.length,
        inserted,
        skipped,
        noMatch,
        clickupUpdated,
        unmatchedTasks,
        errors,
        totalProjects: projects?.length || 0,
        uniqueTaskIds: taskToCustomer.size,
        matchedTaskIds: taskToProject.size,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
