import { supabase } from "@/integrations/supabase/client";

/**
 * Fire a milestone notification webhook.
 * This is fire-and-forget — errors are logged but never block the caller.
 */
export async function fireMilestoneNotification(
  milestoneKey: string,
  customerId: string,
  projectId?: string | null,
  extraPayload?: Record<string, any>
) {
  try {
    const projectId_ = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    const url = `https://${projectId_}.supabase.co/functions/v1/milestone-webhook`;
    
    const { data: { session } } = await supabase.auth.getSession();
    
    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify({
        milestone_key: milestoneKey,
        customer_id: customerId,
        project_id: projectId || null,
        payload: extraPayload || {},
      }),
    });
    console.log(`[Milestone] Fired ${milestoneKey} for customer ${customerId}`);
  } catch (err) {
    console.error(`[Milestone] Failed to fire ${milestoneKey}:`, err);
  }
}
