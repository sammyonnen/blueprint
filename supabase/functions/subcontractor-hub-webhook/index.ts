import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/**
 * Determine initial funding status key from finance fields.
 */
function getInitialFundingStatus(financeType: string | null, lender: string | null): string {
  const combined = `${financeType || ''} ${lender || ''}`.toLowerCase();
  if (combined.includes('lightreach')) return 'SUBMIT_FOR_NTP';
  if (combined.includes('enfin')) return 'SUBMIT_CONTRACT';
  return 'SUBMIT_FOR_NTP';
}

/**
 * Map SubcontractorHub finance_type to our internal finance_type.
 */
function mapFinanceType(raw: string | null): string {
  if (!raw) return 'cash';
  const lower = raw.toLowerCase();
  if (lower.includes('lease') || lower.includes('ppa')) return 'lightreach';
  if (lower.includes('loan')) return 'enfin';
  if (lower.includes('cash')) return 'cash';
  return 'cash';
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const payload = await req.json();
    console.log("SubcontractorHub webhook received:", JSON.stringify(payload));

    // Support both wrapped { event, data } and flat payload formats
    const isWrapped = payload.event && payload.data;
    const data = isWrapped ? payload.data : payload;
    const eventType = isWrapped ? payload.event : "project.created";

    const subhubId = String(data.subhub_id || data.id || "");
    const subhubUuid = data.subhub_uuid || data.uuid || null;

    // Extract customer name
    const firstName = data.first_name || data.homeowner?.first_name || "";
    const lastName = data.last_name || data.homeowner?.last_name || "";
    const customerName = [firstName, lastName].filter(Boolean).join(" ") || null;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1. Store raw webhook
    const { data: webhookRow, error: webhookError } = await supabase
      .from("subcontractor_hub_webhooks")
      .insert({
        event_type: eventType,
        subhub_id: subhubId,
        subhub_uuid: subhubUuid,
        customer_name: customerName,
        raw_payload: payload,
      })
      .select("id")
      .single();

    if (webhookError) {
      console.error("Failed to store webhook:", webhookError);
      return new Response(
        JSON.stringify({ success: false, error: webhookError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 2. Find or create customer
    const customerEmail = data.email || null;
    const customerPhone = data.phone || null;
    const address = data.street || "";
    const city = data.city || null;
    const stateCode = data.state_code || data.state || null;
    const zip = data.postal_code || null;

    let customerId: string | null = null;

    // Try matching by email first, then by name + address
    if (customerEmail) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("email", customerEmail)
        .limit(1)
        .maybeSingle();
      if (existing) customerId = existing.id;
    }

    if (!customerId && firstName && lastName && address) {
      const { data: existing } = await supabase
        .from("customers")
        .select("id")
        .eq("first_name", firstName)
        .eq("last_name", lastName)
        .eq("address", address)
        .limit(1)
        .maybeSingle();
      if (existing) customerId = existing.id;
    }

    if (!customerId) {
      // Create new customer
      const { data: newCustomer, error: custError } = await supabase
        .from("customers")
        .insert({
          first_name: firstName || "Unknown",
          last_name: lastName || "Unknown",
          email: customerEmail,
          phone: customerPhone,
          address: address || "TBD",
          city,
          state: stateCode,
          zip,
          is_lead: false,
          lead_status: "Sale",
          office: data.office_name || null,
        })
        .select("id")
        .single();

      if (custError) {
        console.error("Failed to create customer:", custError);
        return new Response(
          JSON.stringify({ success: false, error: custError.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      customerId = newCustomer.id;
      console.log("Created new customer:", customerId);
    } else {
      // Update existing customer: mark as no longer just a lead
      await supabase
        .from("customers")
        .update({ is_lead: false, lead_status: "Sale" })
        .eq("id", customerId);
      console.log("Matched existing customer:", customerId);
    }

    // 3. Check for duplicate project (same subhub_uuid)
    if (subhubUuid) {
      const { data: existingProject } = await supabase
        .from("projects")
        .select("id")
        .eq("open_solar_project_id", subhubUuid)
        .limit(1)
        .maybeSingle();

      if (existingProject) {
        console.log("Project already exists for this subhub_uuid, skipping creation");
        await supabase
          .from("subcontractor_hub_webhooks")
          .update({ processed: true })
          .eq("id", webhookRow.id);
        return new Response(
          JSON.stringify({ success: true, action: "duplicate_skipped", project_id: existingProject.id }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // 4. Map payload to project fields
    const salesRepName = [data.sales_rep_first_name, data.sales_rep_last_name].filter(Boolean).join(" ")
      || data.sales_representative_name || null;
    const salesRepEmail = data.sales_representative_email || data.owner_email || null;
    const financeType = mapFinanceType(data.finance_type);
    const lender = data.finance_partner || null;

    // Build equipment JSONB
    const equipmentData = {
      panel: data.module_name || null,
      panel_count: data.module_total_panels || null,
      panel_wattage: data.module_watts || null,
      panel_manufacturer: data.module_manufacturer || null,
      panel_description: data.module_description || null,
      inverter: data.inverter_name || null,
      inverter_count: data.inverter_quantity || null,
      inverter_manufacturer: data.inverter_manufacturer || null,
      battery: data.battery_name || null,
      battery_manufacturer: data.battery_manufacturer || null,
      battery_count: data.battery_quantity || null,
      battery_capacity: data.battery_size_kwh || null,
      battery_price: data.battery_price || null,
    };

    // Build financing JSONB
    const financingData = {
      lender: lender,
      finance_type: data.finance_type || null,
      contract_type: data.contract_type || "Finance",
      term: data.finance_term_year || null,
      rate: data.finance_rate || null,
      escalator: data.finance_escalator_rate || null,
      ppw: data.finance_ppw || null,
      monthly_payment: data.finance_monthly_payment || null,
    };

    // Build rebates array
    const rebatesData: Array<{ name: string; amount: number }> = [];
    if (data.state_rebate !== undefined && data.state_rebate !== null) {
      rebatesData.push({ name: "State Rebate", amount: data.state_rebate });
    }

    const projectInsert = {
      customer_id: customerId,
      type: "subcontract",
      finance_type: financeType,
      install_status: "PENDING WELCOME CALL",
      permitting_status: "Verify Approved System Size",
      funding_milestone: getInitialFundingStatus(financeType, lender),
      deal_status: "Active",
      system_size: data.system_size_kw || null,
      contract_value: data.contract_amount || data.balance || null,
      address: address || null,
      city: city,
      state: stateCode,
      zip: zip,
      sold_date: data.contract_signed_date || null,
      sales_rep_name: salesRepName,
      sales_rep_email: salesRepEmail,
      sales_company: data.sales_organization_name || null,
      lead_source: data.customer_lead_source || "SubcontractorHub",
      lender: lender,
      panel_name: data.module_name || null,
      panel_count: data.module_total_panels || null,
      inverter_name: data.inverter_name || null,
      inverter_count: data.inverter_quantity || null,
      adders_total: data.adders_total || null,
      adders: data.adders || [],
      dealer_fees: data.dealer_fee || 0,
      dealer_fee_percent: data.dealer_fee_rate || 0,
      discounts: data.discounts_total || 0,
      system_offset: data.offset || null,
      utility_company_name: data.utility_company || null,
      utility_bill_pre: data.pre_solar_utility_bill || data.utility_bill || null,
      net_ppw: data.estimated_net_ppw || null,
      gross_cost: data.base_system_cost || null,
      open_solar_project_id: subhubUuid,
      opensolar_url: data.proposal_url || null,
      monthly_payment_initial: data.finance_monthly_payment || null,
      term: data.finance_term_year || null,
      tpo_rate: data.finance_rate || null,
      tpo_escalator: data.finance_escalator_rate || null,
      project_type: "subcontract",
      data_source: "subcontractor_hub",
      equipment: equipmentData,
      financing: financingData,
      rebates: rebatesData,
    };

    const { data: newProject, error: projError } = await supabase
      .from("projects")
      .insert(projectInsert)
      .select("id")
      .single();

    if (projError) {
      console.error("Failed to create project:", projError);
      return new Response(
        JSON.stringify({ success: false, error: projError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("Created project:", newProject.id);

    // 5. Create initial department status records
    const deptStatuses = [
      { department: "Install", current_status_key: "PENDING_WELCOME_CALL" },
      { department: "Permitting", current_status_key: "VERIFY_APPROVED_SYSTEM_SIZE" },
      { department: "Funding", current_status_key: getInitialFundingStatus(financeType, lender) },
    ];

    const { error: deptError } = await supabase
      .from("project_department_status")
      .insert(
        deptStatuses.map((d) => ({
          project_id: newProject.id,
          department: d.department,
          current_status_key: d.current_status_key,
        }))
      );

    if (deptError) {
      console.error("Failed to create department statuses:", deptError);
    }

    // 6. Log activity
    await supabase.from("activities").insert({
      project_id: newProject.id,
      customer_id: customerId,
      activity_type: "project_created",
      content: `Project created via SubcontractorHub webhook (SubHub ID: ${subhubId})`,
      metadata: { source: "subcontractor_hub", subhub_id: subhubId, subhub_uuid: subhubUuid },
    });

    // 7. Fire NEW_PROJECT milestone notification
    try {
      const milestoneResp = await fetch(
        `${Deno.env.get("SUPABASE_URL")}/functions/v1/milestone-webhook`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
          },
          body: JSON.stringify({
            milestone_key: "NEW_PROJECT",
            customer_id: customerId,
            project_id: newProject.id,
          }),
        }
      );
      console.log("NEW_PROJECT milestone fired:", milestoneResp.status);
    } catch (e) {
      console.error("Failed to fire NEW_PROJECT milestone:", e);
    }

    // 7. Mark webhook as processed
    await supabase
      .from("subcontractor_hub_webhooks")
      .update({ processed: true })
      .eq("id", webhookRow.id);

    return new Response(
      JSON.stringify({ success: true, customer_id: customerId, project_id: newProject.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("Webhook processing error:", err);
    return new Response(
      JSON.stringify({ success: false, error: "Invalid payload" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
