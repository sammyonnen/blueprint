import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CSVRow {
  office: string;
  sales_company: string;
  customer_firstName: string;
  customer_lastName: string;
  customer_email: string;
  customer_phone: string;
  customer_address: string;
  customer_city: string;
  customer_state: string;
  customer_zip: string;
  customer_lat: string;
  customer_lng: string;
  lead_source: string;
  rep_name: string;
  rep_email: string;
  rep_phone: string;
  system_size: string;
  system_offset: string;
  panel_count: string;
  inverter_count: string;
  tpo_rate: string;
  panel_name: string;
  inverter_name: string;
  lender: string;
  term: string;
  tpo_escalator: string;
  monthlyPayment_initial: string;
  monthlyPayment_adjusted: string;
  systemCost_base: string;
  systemCost_baseAdders: string;
  systemCost_baseGross: string;
  costPPW_net: string;
  costPPW_full: string;
  costPPW_gross: string;
  costPPW_base: string;
  adders_total: string;
  utilityBill_pre: string;
  utilityCompany_name: string;
  sold_date: string;
  adders: string;
  status: string;
  Type: string;
  roof_material: string;
}

function parseCSV(csvContent: string): CSVRow[] {
  const lines = csvContent.split('\n');
  const headers = parseCSVLine(lines[0]);
  const rows: CSVRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    const values = parseCSVLine(line);
    const row: Record<string, string> = {};
    
    headers.forEach((header, index) => {
      row[header.trim()] = values[index]?.trim() || '';
    });
    
    rows.push(row as unknown as CSVRow);
  }
  
  return rows;
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  result.push(current);
  return result;
}

function parseDate(dateStr: string): string | null {
  if (!dateStr) return null;
  
  // Handle M/D/YYYY format
  const parts = dateStr.split('/');
  if (parts.length === 3) {
    const month = parts[0].padStart(2, '0');
    const day = parts[1].padStart(2, '0');
    const year = parts[2];
    return `${year}-${month}-${day}`;
  }
  
  return null;
}

function mapFinanceType(lender: string): string {
  const lenderLower = lender.toLowerCase();
  if (lenderLower.includes('lightreach')) return 'lightreach';
  if (lenderLower.includes('enfin')) return 'enfin';
  if (lenderLower.includes('cash')) return 'cash';
  return 'lightreach';
}

// Keep original deal status from CSV
function normalizeDealStatus(status: string): string {
  const statusUpper = status.toUpperCase().trim();
  if (statusUpper === 'ACTIVE') return 'Active';
  if (statusUpper === 'CANCELLED' || statusUpper === 'CANCELED') return 'Cancelled';
  if (statusUpper === 'COMPLETE' || statusUpper === 'COMPLETED') return 'Complete';
  if (statusUpper === 'VOIDED') return 'Voided';
  if (statusUpper === 'PENDING') return 'Pending';
  return status || 'Active';
}

// Default install milestone for new projects
function getDefaultMilestone(): string {
  return 'PENDING WELCOME CALL';
}

function mapProjectType(type: string): string {
  if (!type) return 'valoa';
  const typeLower = type.toLowerCase().trim();
  // Check for subcontract variations
  if (typeLower === 'subcontract' || typeLower === 'sub' || typeLower === 'partner') return 'subcontract';
  if (typeLower === 'service') return 'service';
  if (typeLower === 'valoa') return 'valoa';
  // Default to valoa only if explicitly blank or unrecognized
  return 'valoa';
}

function parseNumber(value: string): number | null {
  if (!value) return null;
  const num = parseFloat(value.replace(/,/g, ''));
  return isNaN(num) ? null : num;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let csvContent: string;
    const body = await req.json();
    
    if (body.csvUrl) {
      // Fetch CSV from URL
      const response = await fetch(body.csvUrl);
      csvContent = await response.text();
    } else if (body.csvContent) {
      csvContent = body.csvContent;
    } else {
      return new Response(
        JSON.stringify({ error: "CSV content or URL is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const clearExisting = body.clearExisting || false;

    const rows = parseCSV(csvContent);
    console.log(`Parsed ${rows.length} rows from CSV`);

    // Optionally clear existing data
    if (clearExisting) {
      console.log("Clearing existing projects and customers...");
      await supabase.from('projects').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      await supabase.from('customers').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    }

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    for (const row of rows) {
      try {
        // Check if customer exists by name only (not address) to consolidate multi-project customers
        let customerId: string;
        
        const { data: existingCustomer } = await supabase
          .from('customers')
          .select('id')
          .ilike('first_name', row.customer_firstName.trim())
          .ilike('last_name', row.customer_lastName.trim())
          .maybeSingle();

        if (existingCustomer) {
          customerId = existingCustomer.id;
          // Update existing customer with lat/lng
          await supabase
            .from('customers')
            .update({
              lat: parseNumber(row.customer_lat),
              lng: parseNumber(row.customer_lng),
              office: row.office || null,
            })
            .eq('id', customerId);
        } else {
          // Create new customer
          const { data: newCustomer, error: customerError } = await supabase
            .from('customers')
            .insert({
              first_name: row.customer_firstName,
              last_name: row.customer_lastName,
              email: row.customer_email || null,
              phone: row.customer_phone || null,
              address: row.customer_address,
              city: row.customer_city || null,
              state: row.customer_state || null,
              zip: row.customer_zip || null,
              office: row.office || null,
              lat: parseNumber(row.customer_lat),
              lng: parseNumber(row.customer_lng),
              is_lead: false,
            })
            .select('id')
            .single();

          if (customerError) {
            throw new Error(`Customer creation failed: ${customerError.message}`);
          }
          customerId = newCustomer.id;
        }

        // Parse adders into JSON array
        const addersArray = row.adders ? row.adders.split(',').map(a => a.trim()).filter(a => a) : [];

        // Create equipment JSON
        const equipment = {
          panel_name: row.panel_name || null,
          panel_count: parseNumber(row.panel_count),
          inverter_name: row.inverter_name || null,
          inverter_count: parseNumber(row.inverter_count),
        };

        // Create financing JSON
        const financing = {
          lender: row.lender || null,
          term: parseNumber(row.term),
          tpo_rate: parseNumber(row.tpo_rate),
          tpo_escalator: parseNumber(row.tpo_escalator),
          monthly_payment_initial: parseNumber(row.monthlyPayment_initial),
          monthly_payment_adjusted: parseNumber(row.monthlyPayment_adjusted),
          utility_company: row.utilityCompany_name || null,
          utility_bill_pre: parseNumber(row.utilityBill_pre),
        };

        // Create project with all new columns mapped directly
        const { error: projectError } = await supabase
          .from('projects')
          .insert({
            customer_id: customerId,
            // Store address on project level
            address: row.customer_address || null,
            city: row.customer_city || null,
            state: row.customer_state || null,
            zip: row.customer_zip || null,
            type: mapProjectType(row.Type),
            project_type: row.Type || null,
            finance_type: mapFinanceType(row.lender),
            deal_status: normalizeDealStatus(row.status),
            install_status: getDefaultMilestone(),
            system_size: parseNumber(row.system_size),
            system_offset: parseNumber(row.system_offset),
            panel_count: parseNumber(row.panel_count),
            inverter_count: parseNumber(row.inverter_count),
            tpo_rate: parseNumber(row.tpo_rate),
            panel_name: row.panel_name || null,
            inverter_name: row.inverter_name || null,
            lender: row.lender || null,
            term: parseNumber(row.term),
            tpo_escalator: parseNumber(row.tpo_escalator),
            monthly_payment_initial: parseNumber(row.monthlyPayment_initial),
            monthly_payment_adjusted: parseNumber(row.monthlyPayment_adjusted),
            system_cost_base: parseNumber(row.systemCost_base),
            system_cost_base_adders: parseNumber(row.systemCost_baseAdders),
            system_cost_base_gross: parseNumber(row.systemCost_baseGross),
            cost_ppw_net: parseNumber(row.costPPW_net),
            cost_ppw_full: parseNumber(row.costPPW_full),
            cost_ppw_gross: parseNumber(row.costPPW_gross),
            cost_ppw_base: parseNumber(row.costPPW_base),
            utility_bill_pre: parseNumber(row.utilityBill_pre),
            utility_company_name: row.utilityCompany_name || null,
            lead_source: row.lead_source || null,
            sold_date: parseDate(row.sold_date),
            gross_cost: parseNumber(row.systemCost_baseGross),
            net_cost: parseNumber(row.systemCost_base),
            net_cost_with_adders: parseNumber(row.systemCost_baseAdders),
            gross_ppw: parseNumber(row.costPPW_gross),
            net_ppw: parseNumber(row.costPPW_net),
            adders_total: parseNumber(row.adders_total),
            adders: addersArray,
            equipment: equipment,
            financing: financing,
            sales_company: row.sales_company || null,
            sales_rep_name: row.rep_name || null,
            sales_rep_email: row.rep_email || null,
            sales_rep_phone: row.rep_phone || null,
            roof_material: row.roof_material || (row as Record<string, string>)['roofType'] || (row as Record<string, string>)['roof_type'] || null,
          });

        if (projectError) {
          throw new Error(`Project creation failed: ${projectError.message}`);
        }

        successCount++;
      } catch (err) {
        errorCount++;
        const errorMessage = err instanceof Error ? err.message : String(err);
        errors.push(`Row ${row.customer_firstName} ${row.customer_lastName}: ${errorMessage}`);
        console.error(`Error processing row:`, err);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Import completed. ${successCount} records imported, ${errorCount} errors.`,
        successCount,
        errorCount,
        errors: errors.slice(0, 10), // Return first 10 errors
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Import error:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
