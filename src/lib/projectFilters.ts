// Shared project filtering utilities

// Projects are considered "active" if they have install_status set to a non-complete status
// and were sold after January 1, 2025
export const ACTIVE_PROJECT_CUTOFF_DATE = '2025-01-01';

export const isActiveProject = (project: {
  install_status: string | null;
  sold_date?: string | null;
}): boolean => {
  // Must have an install_status that's not null
  if (!project.install_status) return false;
  
  // Exclude completed projects
  const completedStatuses = ['COMPLETE', 'CANCELLED', 'CANCELED'];
  if (completedStatuses.includes(project.install_status.toUpperCase())) return false;
  
  // Check sold_date if present - must be on or after Jan 1, 2025
  if (project.sold_date) {
    const soldDate = new Date(project.sold_date);
    const cutoffDate = new Date(ACTIVE_PROJECT_CUTOFF_DATE);
    if (soldDate < cutoffDate) return false;
  }
  
  return true;
};
