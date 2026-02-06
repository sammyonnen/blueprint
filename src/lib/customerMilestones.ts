import { addDays, format } from "date-fns";
import { INSTALL_MILESTONE_SEQUENCE } from "./statusUtils";

export interface CustomerMilestone {
  label: string;
  daysOffset: number | null;
  actionRequired?: boolean;
  useScheduledDate?: 'survey' | 'install';
}

export const CUSTOMER_MILESTONES: CustomerMilestone[] = [
  { label: 'Contract Signed', daysOffset: 2 },
  { label: 'Site Survey Scheduled', daysOffset: 2, useScheduledDate: 'survey' },
  { label: 'Submitted to Engineering', daysOffset: 7 },
  { label: 'Pending Customer Approval', daysOffset: null, actionRequired: true },
  { label: 'Pending Permit Submission', daysOffset: 2 },
  { label: 'Permit Application Submitted', daysOffset: 7 },
  { label: 'Ready to Install', daysOffset: 2 },
  { label: 'Install Scheduled', daysOffset: null, useScheduledDate: 'install' },
  { label: 'City Inspection Scheduled', daysOffset: 2 },
  { label: 'Pending Utility Inspection', daysOffset: 14 },
  { label: 'Pending Lender Approval', daysOffset: 14 },
  { label: 'Complete', daysOffset: null },
];

function getInstallIndex(status: string): number {
  return INSTALL_MILESTONE_SEQUENCE.indexOf(status as any);
}

/**
 * Maps the internal install_status + permitting_status to a customer milestone index (0-11).
 */
export function getCustomerMilestoneIndex(
  installStatus: string | null,
  permittingStatus: string | null
): number {
  if (!installStatus) return 0;
  
  const idx = getInstallIndex(installStatus);
  
  if (installStatus === 'COMPLETE') return 11;
  if (idx >= getInstallIndex('PENDING FUNDING (M3)')) return 10;
  if (idx >= getInstallIndex('PENDING UTILITY SUBMISSION')) return 9;
  if (idx >= getInstallIndex('AHJ INSPECTION SCHEDULED')) return 8;
  if (idx >= getInstallIndex('INSTALL SCHEDULED')) return 7;
  if (idx >= getInstallIndex('ASSIGN & SCHEDULE INSTALL')) return 6;
  
  // Permit-related milestones
  if (idx >= getInstallIndex('PENDING PERMIT')) {
    if (permittingStatus?.toLowerCase().includes('permit application submitted')) return 5;
    if (permittingStatus?.toLowerCase().includes('pending permit submission')) return 4;
    return 4; // Pending Permit Submission
  }
  
  // Customer approval milestone
  if (idx >= getInstallIndex('PENDING CUSTOMER APPROVAL')) return 3;
  
  if (idx >= getInstallIndex('SUBMITTED TO DESIGN')) return 2;
  if (idx >= getInstallIndex('SITE SURVEY SCHEDULED')) return 1;
  
  return 0;
}

/**
 * Returns the completion percentage for the customer portal (0-100).
 */
export function getCustomerProgress(milestoneIndex: number): number {
  if (milestoneIndex >= 11) return 100;
  return Math.round((milestoneIndex / 11) * 100);
}

/**
 * Returns the estimated completion date/text for the current milestone.
 * installEventDate: the scheduled_start of the earliest upcoming 'install' project_event (fallback for scheduled_install_date).
 */
export function getEstimatedCompletion(
  milestoneIndex: number,
  lastStatusChange: string | null,
  scheduledSurveyDate: string | null,
  scheduledInstallDate: string | null,
  customerOverride: string | null,
  installEventDate?: string | null
): string {
  // Admin override takes priority
  if (customerOverride) {
    return format(new Date(customerOverride), 'MMM d, yyyy');
  }

  const milestone = CUSTOMER_MILESTONES[milestoneIndex];
  if (!milestone) return '';

  // Complete milestone
  if (milestoneIndex === 11) return 'Complete!';

  // Action Required for customer approval
  if (milestone.actionRequired) return 'Action Required';

  // Use scheduled date if available
  if (milestone.useScheduledDate === 'survey' && scheduledSurveyDate) {
    return format(new Date(scheduledSurveyDate), 'MMM d, yyyy');
  }
  if (milestone.useScheduledDate === 'install') {
    const dateToUse = scheduledInstallDate || installEventDate;
    if (dateToUse) {
      return format(new Date(dateToUse), 'MMM d, yyyy');
    }
  }

  // Rule-based estimate
  if (milestone.daysOffset && lastStatusChange) {
    const estimated = addDays(new Date(lastStatusChange), milestone.daysOffset);
    return format(estimated, 'MMM d, yyyy');
  }

  return 'Pending';
}
