// Shared project filtering utilities

// Projects are considered "active" if they have deal_status = 'Active'
// and were sold after January 1, 2025
export const ACTIVE_PROJECT_CUTOFF_DATE = '2025-01-01';

export const isActiveProject = (project: {
  deal_status?: string | null;
  install_status?: string | null;
  sold_date?: string | null;
}): boolean => {
  // Check deal_status - must be 'Active' (not Cancelled, Voided, etc.)
  const dealStatus = project.deal_status?.toLowerCase() || 'active';
  if (dealStatus !== 'active') return false;
  
  // Check sold_date if present - must be on or after Jan 1, 2025
  if (project.sold_date) {
    const soldDate = new Date(project.sold_date);
    const cutoffDate = new Date(ACTIVE_PROJECT_CUTOFF_DATE);
    if (soldDate < cutoffDate) return false;
  }
  
  return true;
};

// Check if a project's milestone indicates completion
export const isCompletedMilestone = (milestone: string | null): boolean => {
  if (!milestone) return false;
  const completedMilestones = ['COMPLETE', 'PENDING FUNDING (M3)'];
  return completedMilestones.includes(milestone.toUpperCase());
};
