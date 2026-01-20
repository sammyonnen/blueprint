import { InstallStatus } from "@/types";

// Install status sequence
export const INSTALL_STATUS_SEQUENCE: InstallStatus[] = [
  'PENDING WELCOME CALL',
  'READY FOR SITE SURVEY',
  'SITE SURVEY SCHEDULED',
  'REVIEW SITE SURVEY',
  'READY FOR DESIGN',
  'SUBMITTED TO DESIGN',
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

export function getInstallStatusIndex(status: InstallStatus): number {
  return INSTALL_STATUS_SEQUENCE.indexOf(status);
}

export function getInstallProgress(status: InstallStatus): number {
  const index = getInstallStatusIndex(status);
  if (index === -1) return 0;
  return Math.round((index / (INSTALL_STATUS_SEQUENCE.length - 1)) * 100);
}

export function getStatusColor(status: InstallStatus): string {
  const index = getInstallStatusIndex(status);
  const progress = index / (INSTALL_STATUS_SEQUENCE.length - 1);
  
  if (progress < 0.25) return 'text-valoa-mint';
  if (progress < 0.5) return 'text-valoa-teal';
  if (progress < 0.75) return 'text-valoa-gold';
  if (progress < 1) return 'text-valoa-orange';
  return 'text-green-500';
}

export function getStatusBgColor(status: InstallStatus): string {
  const index = getInstallStatusIndex(status);
  const progress = index / (INSTALL_STATUS_SEQUENCE.length - 1);
  
  if (progress < 0.25) return 'bg-valoa-mint/20';
  if (progress < 0.5) return 'bg-valoa-teal/20';
  if (progress < 0.75) return 'bg-valoa-gold/20';
  if (progress < 1) return 'bg-valoa-orange/20';
  return 'bg-green-500/20';
}

// Days in status thresholds for aging alerts
export function isStatusAging(status: InstallStatus, daysInStatus: number): boolean {
  // Different thresholds based on status type
  const thresholds: Partial<Record<InstallStatus, number>> = {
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
  
  const threshold = thresholds[status] || 7;
  return daysInStatus > threshold;
}
