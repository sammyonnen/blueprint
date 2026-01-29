import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const start = url.searchParams.get("start");
    const end = url.searchParams.get("end");
    const rep = url.searchParams.get("rep");
    const location = url.searchParams.get("location");

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    
    // Get auth header for RLS
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: authHeader ? { Authorization: authHeader } : {},
      },
    });

    // Build query
    let query = supabase
      .from("monday_appointments")
      .select("id, status, appointment_date, assigned_rep, location");

    // Apply filters
    if (start) {
      query = query.gte("appointment_date", start);
    }
    if (end) {
      query = query.lte("appointment_date", end);
    }
    if (rep) {
      query = query.ilike("assigned_rep", `%${rep}%`);
    }
    if (location) {
      query = query.ilike("location", `%${location}%`);
    }

    const { data: appointments, error } = await query;

    if (error) {
      console.error("Query error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Aggregate by status
    const statusCounts: Record<string, number> = {};
    for (const apt of appointments || []) {
      const status = apt.status || "Unknown";
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }

    // Convert to sorted array
    const byStatus = Object.entries(statusCounts)
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => b.count - a.count);

    // Get unique reps and locations for filter options
    const uniqueReps = [...new Set((appointments || []).map(a => a.assigned_rep).filter(Boolean))];
    const uniqueLocations = [...new Set((appointments || []).map(a => a.location).filter(Boolean))];

    const response = {
      total: appointments?.length || 0,
      by_status: byStatus,
      filter_options: {
        reps: uniqueReps,
        locations: uniqueLocations,
      },
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Report error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});