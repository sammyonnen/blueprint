import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ProjectWithCustomer {
  id: string;
  customer_id: string;
  customer: {
    first_name: string;
    last_name: string;
    address: string;
    city: string | null;
    state: string | null;
    zip: string | null;
    phone: string | null;
    email: string | null;
    office: string | null;
    lat: number | null;
    lng: number | null;
  } | null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log("Starting customer restructuring...");

    // Step 1: Fetch all projects with their current customer data
    const { data: projects, error: projectsError } = await supabase
      .from('projects')
      .select(`
        id,
        customer_id,
        customer:customers(
          first_name,
          last_name,
          address,
          city,
          state,
          zip,
          phone,
          email,
          office,
          lat,
          lng
        )
      `);

    if (projectsError) {
      throw new Error(`Error fetching projects: ${projectsError.message}`);
    }

    console.log(`Found ${projects?.length || 0} projects`);

    // Step 2: Group projects by unique customer (first_name + last_name combination)
    const customerGroups: Map<string, {
      customerData: {
        first_name: string;
        last_name: string;
        address: string;
        city: string | null;
        state: string | null;
        zip: string | null;
        phone: string | null;
        email: string | null;
        office: string | null;
        lat: number | null;
        lng: number | null;
      };
      projectIds: string[];
      oldCustomerIds: string[];
    }> = new Map();

    for (const project of (projects as unknown as ProjectWithCustomer[]) || []) {
      if (!project.customer) continue;

      const customerKey = `${project.customer.first_name.toLowerCase().trim()}_${project.customer.last_name.toLowerCase().trim()}`;
      
      if (!customerGroups.has(customerKey)) {
        customerGroups.set(customerKey, {
          customerData: project.customer,
          projectIds: [project.id],
          oldCustomerIds: [project.customer_id]
        });
      } else {
        const group = customerGroups.get(customerKey)!;
        group.projectIds.push(project.id);
        if (!group.oldCustomerIds.includes(project.customer_id)) {
          group.oldCustomerIds.push(project.customer_id);
        }
        // Use the most complete customer data (prefer one with email/phone)
        if (project.customer.email && !group.customerData.email) {
          group.customerData.email = project.customer.email;
        }
        if (project.customer.phone && !group.customerData.phone) {
          group.customerData.phone = project.customer.phone;
        }
      }
    }

    console.log(`Found ${customerGroups.size} unique customers from ${projects?.length || 0} projects`);

    // Step 3: Delete all existing customers (this will require temporarily removing FK constraint)
    // First, store the mapping we need
    const customerMapping: Map<string, string> = new Map(); // old_customer_id -> new_customer_id

    // Step 4: Create new unique customers and update projects
    let customersCreated = 0;
    let projectsUpdated = 0;

    for (const [customerKey, group] of customerGroups) {
      // Create new customer
      const { data: newCustomer, error: createError } = await supabase
        .from('customers')
        .insert({
          first_name: group.customerData.first_name,
          last_name: group.customerData.last_name,
          address: group.customerData.address,
          city: group.customerData.city,
          state: group.customerData.state,
          zip: group.customerData.zip,
          phone: group.customerData.phone,
          email: group.customerData.email,
          office: group.customerData.office,
          lat: group.customerData.lat,
          lng: group.customerData.lng,
          is_lead: false
        })
        .select('id')
        .single();

      if (createError) {
        console.error(`Error creating customer ${customerKey}:`, createError.message);
        continue;
      }

      customersCreated++;

      // Update all projects for this customer
      for (const projectId of group.projectIds) {
        const { error: updateError } = await supabase
          .from('projects')
          .update({ customer_id: newCustomer.id })
          .eq('id', projectId);

        if (updateError) {
          console.error(`Error updating project ${projectId}:`, updateError.message);
        } else {
          projectsUpdated++;
        }
      }

      // Store mapping for old customer IDs
      for (const oldId of group.oldCustomerIds) {
        customerMapping.set(oldId, newCustomer.id);
      }
    }

    // Step 5: Delete old orphaned customers (customers not linked to any project)
    const { data: orphanedCustomers, error: orphanError } = await supabase
      .from('customers')
      .select('id')
      .not('id', 'in', `(${Array.from(new Set([...customerMapping.values()])).join(',')})`);

    let deletedCount = 0;
    if (!orphanError && orphanedCustomers) {
      for (const orphan of orphanedCustomers) {
        // Check if any project still references this customer
        const { data: linkedProjects } = await supabase
          .from('projects')
          .select('id')
          .eq('customer_id', orphan.id)
          .limit(1);

        if (!linkedProjects || linkedProjects.length === 0) {
          const { error: deleteError } = await supabase
            .from('customers')
            .delete()
            .eq('id', orphan.id);

          if (!deleteError) {
            deletedCount++;
          }
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Restructuring complete. Created ${customersCreated} unique customers, updated ${projectsUpdated} projects, cleaned up ${deletedCount} orphaned records.`,
        customersCreated,
        projectsUpdated,
        deletedCount,
        uniqueCustomers: customerGroups.size
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Restructure error:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
