import { InstallMilestone, DealStatus } from "@/types";

// Install milestone sequence (workflow progression)
export const INSTALL_MILESTONE_SEQUENCE: InstallMilestone[] = [
  'PENDING WELCOME CALL',
  'READY FOR SITE SURVEY',
  'SITE SURVEY SCHEDULED',
  'REVIEW SITE SURVEY',
  'READY FOR DESIGN',
  'SUBMITTED TO DESIGN',
  'PENDING CUSTOMER APPROVAL',
  'PENDING PERMIT',
  'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS',
  'INSTALL SCHEDULED',
  'INSTALL IN PROGRESS',
  'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED',
  'PENDING CONTRACT APPROVAL',
  'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED',
  'PENDING UTILITY SUBMISSION',
  'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED',
  'UTILITY RE-INSP. SCHEDULED',
  'PENDING PTO',
  'PENDING FUNDING (M3)',
  'COMPLETE',
];

// Legacy alias
export const INSTALL_STATUS_SEQUENCE = INSTALL_MILESTONE_SEQUENCE;

export function getMilestoneIndex(milestone: InstallMilestone): number {
  return INSTALL_MILESTONE_SEQUENCE.indexOf(milestone);
}

// Legacy alias
export const getInstallStatusIndex = getMilestoneIndex;

export function getMilestoneProgress(milestone: InstallMilestone): number {
  const index = getMilestoneIndex(milestone);
  if (index === -1) return 0;
  return Math.round((index / (INSTALL_MILESTONE_SEQUENCE.length - 1)) * 100);
}

// Legacy alias
export const getInstallProgress = getMilestoneProgress;

export function getMilestoneColor(milestone: InstallMilestone): string {
  const index = getMilestoneIndex(milestone);
  const progress = index / (INSTALL_MILESTONE_SEQUENCE.length - 1);
  
  if (progress < 0.25) return 'text-valoa-mint';
  if (progress < 0.5) return 'text-valoa-teal';
  if (progress < 0.75) return 'text-valoa-gold';
  if (progress < 1) return 'text-valoa-orange';
  return 'text-green-500';
}

// Legacy alias
export const getStatusColor = getMilestoneColor;

// Deal status colors
export function getDealStatusColor(status: DealStatus): string {
  switch (status) {
    case 'Active': return 'text-green-500';
    case 'Cancelled': return 'text-red-500';
    case 'Complete': return 'text-blue-500';
    case 'Voided': return 'text-gray-500';
    case 'Pending': return 'text-yellow-500';
    default: return 'text-muted-foreground';
  }
}

export function getDealStatusBgColor(status: DealStatus): string {
  switch (status) {
    case 'Active': return 'bg-green-500/20';
    case 'Cancelled': return 'bg-red-500/20';
    case 'Complete': return 'bg-blue-500/20';
    case 'Voided': return 'bg-gray-500/20';
    case 'Pending': return 'bg-yellow-500/20';
    default: return 'bg-muted';
  }
}

export function getMilestoneBgColor(milestone: InstallMilestone): string {
  const index = getMilestoneIndex(milestone);
  const progress = index / (INSTALL_MILESTONE_SEQUENCE.length - 1);
  
  if (progress < 0.25) return 'bg-valoa-mint/20';
  if (progress < 0.5) return 'bg-valoa-teal/20';
  if (progress < 0.75) return 'bg-valoa-gold/20';
  if (progress < 1) return 'bg-valoa-orange/20';
  return 'bg-green-500/20';
}

// Legacy alias
export const getStatusBgColor = getMilestoneBgColor;

// Days in milestone thresholds for aging alerts
export function isMilestoneAging(milestone: InstallMilestone, daysInStatus: number): boolean {
  // Different thresholds based on milestone type
  const thresholds: Partial<Record<InstallMilestone, number>> = {
    'PENDING WELCOME CALL': 2,
    'READY FOR SITE SURVEY': 3,
    'SITE SURVEY SCHEDULED': 5,
    'REVIEW SITE SURVEY': 3,
    'PENDING PERMIT': 14,
    'ASSIGN & SCHEDULE INSTALL': 5,
    'INSTALL SCHEDULED': 7,
    'READY FOR INSPECTION': 3,
    'PENDING PTO': 21,
  };
  
  const threshold = thresholds[milestone] || 7;
  return daysInStatus > threshold;
}

// Legacy alias
export const isStatusAging = isMilestoneAging;
