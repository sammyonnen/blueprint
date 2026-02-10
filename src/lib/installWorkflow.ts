/**
 * Install Workflow Definitions — Phase 3
 * 
 * Defines the full 20-step Install department workflow with requirements,
 * branching logic, conditional requirements, and cross-department triggers.
 * 
 * Editors: Admin, Field Ops
 * Viewers: CX (read-only)
 */

import type { StatusDef } from '@/lib/permittingWorkflow';

export const INSTALL_STATUS_KEYS = [
  'PENDING_WELCOME_CALL',
  'READY_FOR_SITE_SURVEY',
  'SITE_SURVEY_SCHEDULED',
  'REVIEW_SITE_SURVEY',
  'READY_FOR_DESIGN',
  'SUBMITTED_TO_DESIGN',
  'DESIGN_PENDING_CUSTOMER_APPROVAL',
  'PENDING_PERMIT',
  'ASSIGN_SCHEDULE_INSTALL',
  'INSTALL_SCHEDULED',
  'INSTALL_IN_PROGRESS',
  'READY_FOR_INSPECTION',
  'AHJ_INSPECTION_SCHEDULED',
  'AHJ_INSPECTION_FAILED',
  'AHJ_REINSP_SCHEDULED',
  'PENDING_UTILITY_SUBMISSION',
  'UTILITY_INSP_REQUESTED',
  'UTILITY_INSPECTION_FAILED',
  'UTILITY_REINSP_REQUESTED',
  'PENDING_FUNDING_M3',
  'COMPLETE',
] as const;

export type InstallStatusKey = typeof INSTALL_STATUS_KEYS[number];

export const INSTALL_STATUSES: Record<InstallStatusKey, StatusDef> = {
  // 1) PENDING_WELCOME_CALL
  PENDING_WELCOME_CALL: {
    key: 'PENDING_WELCOME_CALL',
    label: 'Pending Welcome Call',
    order: 1,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for Welcome Call to be logged by CX',
      autoCompleteTrigger: {
        department: 'Install',
        statusKey: 'WELCOME_CALL_LOGGED',
        nextStatus: 'READY_FOR_SITE_SURVEY',
        auditReason: 'Welcome call logged; auto-advancing to Ready for Site Survey',
      },
    },
  },

  // 2) READY_FOR_SITE_SURVEY
  READY_FOR_SITE_SURVEY: {
    key: 'READY_FOR_SITE_SURVEY',
    label: 'Ready for Site Survey',
    order: 2,
    requirements: [
      {
        key: 'schedule_site_survey',
        type: 'checkbox',
        label: 'Schedule site survey via calendar',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'SITE_SURVEY_SCHEDULED',
    },
  },

  // 3) SITE_SURVEY_SCHEDULED
  SITE_SURVEY_SCHEDULED: {
    key: 'SITE_SURVEY_SCHEDULED',
    label: 'Site Survey Scheduled',
    order: 3,
    requirements: [
      {
        key: 'site_survey_completed',
        type: 'radio',
        label: 'Site survey completed?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { site_survey_completed: 'Yes' },
          nextStatus: 'REVIEW_SITE_SURVEY',
          auditReason: 'Site survey completed; advancing to Review Site Survey',
        },
        {
          conditions: { site_survey_completed: 'No' },
          nextStatus: 'READY_FOR_SITE_SURVEY',
          auditReason: 'Site survey not completed; moving backward to Ready for Site Survey',
        },
      ],
    },
  },

  // 4) REVIEW_SITE_SURVEY
  REVIEW_SITE_SURVEY: {
    key: 'REVIEW_SITE_SURVEY',
    label: 'Review Site Survey',
    order: 4,
    requirements: [
      {
        key: 'survey_photos_sufficient',
        type: 'radio',
        label: 'Are the site survey photos sufficient?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { survey_photos_sufficient: 'Yes' },
          nextStatus: 'READY_FOR_DESIGN',
          auditReason: 'Site survey photos approved; advancing to Ready for Design',
        },
        {
          conditions: { survey_photos_sufficient: 'No' },
          nextStatus: 'READY_FOR_SITE_SURVEY',
          auditReason: 'Site survey photos insufficient; moving backward to Ready for Site Survey',
        },
      ],
    },
  },

  // 5) READY_FOR_DESIGN
  READY_FOR_DESIGN: {
    key: 'READY_FOR_DESIGN',
    label: 'Ready for Design',
    order: 5,
    requirements: [
      {
        key: 'submit_to_engineering',
        type: 'checkbox',
        label: 'Submit photos and instructions to engineering',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'SUBMITTED_TO_DESIGN',
    },
  },

  // 6) SUBMITTED_TO_DESIGN
  SUBMITTED_TO_DESIGN: {
    key: 'SUBMITTED_TO_DESIGN',
    label: 'Submitted to Design',
    order: 6,
    requirements: [
      {
        key: 'send_plans_for_approval',
        type: 'checkbox',
        label: 'Send plans for customer approval',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'DESIGN_PENDING_CUSTOMER_APPROVAL',
    },
  },

  // 7) DESIGN_PENDING_CUSTOMER_APPROVAL
  DESIGN_PENDING_CUSTOMER_APPROVAL: {
    key: 'DESIGN_PENDING_CUSTOMER_APPROVAL',
    label: 'Design Pending Customer Approval',
    order: 7,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Plans sent to Customer Portal. CX should call customer to request plan approval.',
    },
  },

  // 8) PENDING_PERMIT
  PENDING_PERMIT: {
    key: 'PENDING_PERMIT',
    label: 'Pending Permit',
    order: 8,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for Permitting to advance to Pending Install',
    },
  },

  // 9) ASSIGN_SCHEDULE_INSTALL
  ASSIGN_SCHEDULE_INSTALL: {
    key: 'ASSIGN_SCHEDULE_INSTALL',
    label: 'Assign & Schedule Install',
    order: 9,
    requirements: [
      {
        key: 'schedule_install',
        type: 'checkbox',
        label: 'Schedule install via calendar',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'INSTALL_SCHEDULED',
    },
  },

  // 10) INSTALL_SCHEDULED
  INSTALL_SCHEDULED: {
    key: 'INSTALL_SCHEDULED',
    label: 'Install Scheduled',
    order: 10,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Install will auto-advance to In Progress at midnight on the install date',
    },
  },

  // 11) INSTALL_IN_PROGRESS
  INSTALL_IN_PROGRESS: {
    key: 'INSTALL_IN_PROGRESS',
    label: 'Install In Progress',
    order: 11,
    requirements: [
      {
        key: 'install_completed',
        type: 'radio',
        label: 'Install completed?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'return_date',
        type: 'date',
        label: 'Enter return date',
        isRequired: true,
        visibleWhen: { requirementKey: 'install_completed', value: 'No' },
      },
    ],
    transition: {
      branches: [
        {
          conditions: { install_completed: 'Yes' },
          nextStatus: 'READY_FOR_INSPECTION',
          auditReason: 'Install completed; advancing to Ready for Inspection',
          crossDeptEffects: [
            { department: 'Permitting', fromStatus: 'PENDING_INSTALL', toStatus: 'VERIFY_SCHEDULE_AHJ_INSPECTION' },
          ],
        },
        {
          conditions: { install_completed: 'No' },
          nextStatus: 'INSTALL_SCHEDULED',
          auditReason: 'Install not completed; scheduling return visit',
        },
      ],
    },
  },

  // 12) READY_FOR_INSPECTION
  READY_FOR_INSPECTION: {
    key: 'READY_FOR_INSPECTION',
    label: 'Ready for Inspection',
    order: 12,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for Permitting to schedule AHJ inspection',
    },
  },

  // 12.5) AHJ_INSPECTION_SCHEDULED
  AHJ_INSPECTION_SCHEDULED: {
    key: 'AHJ_INSPECTION_SCHEDULED',
    label: 'AHJ Inspection Scheduled',
    order: 13,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for AHJ inspection results from Permitting',
    },
  },

  // 14) AHJ_INSPECTION_FAILED
  AHJ_INSPECTION_FAILED: {
    key: 'AHJ_INSPECTION_FAILED',
    label: 'AHJ Inspection Failed',
    order: 14,
    requirements: [
      {
        key: 'ahj_issues_resolved',
        type: 'radio',
        label: 'Have the inspection issues been resolved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { ahj_issues_resolved: 'Yes' },
          nextStatus: 'AHJ_REINSP_SCHEDULED',
          auditReason: 'AHJ inspection issues resolved; awaiting re-inspection scheduling',
        },
      ],
    },
  },

  // 15) AHJ_REINSP_SCHEDULED
  AHJ_REINSP_SCHEDULED: {
    key: 'AHJ_REINSP_SCHEDULED',
    label: 'AHJ Re-Inspection Scheduled',
    order: 15,
    requirements: [
      {
        key: 'reinspection_passed',
        type: 'radio',
        label: 'Inspection passed?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { reinspection_passed: 'Yes' },
          nextStatus: 'PENDING_UTILITY_SUBMISSION',
          auditReason: 'AHJ re-inspection passed; advancing to Pending Utility Submission',
        },
        {
          conditions: { reinspection_passed: 'No' },
          nextStatus: 'AHJ_INSPECTION_FAILED',
          auditReason: 'AHJ re-inspection failed; moving backward to AHJ Inspection Failed',
        },
      ],
    },
  },

  // 16) PENDING_UTILITY_SUBMISSION
  PENDING_UTILITY_SUBMISSION: {
    key: 'PENDING_UTILITY_SUBMISSION',
    label: 'Pending Utility Submission',
    order: 16,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for Permitting to request utility inspection',
    },
  },

  // 17) UTILITY_INSP_REQUESTED
  UTILITY_INSP_REQUESTED: {
    key: 'UTILITY_INSP_REQUESTED',
    label: 'Utility Inspection Requested',
    order: 17,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Pending results from utility company',
    },
  },

  // 18) UTILITY_INSPECTION_FAILED
  UTILITY_INSPECTION_FAILED: {
    key: 'UTILITY_INSPECTION_FAILED',
    label: 'Utility Inspection Failed',
    order: 18,
    requirements: [
      {
        key: 'utility_issues_resolved',
        type: 'radio',
        label: 'Have the inspection issues been resolved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { utility_issues_resolved: 'Yes' },
          nextStatus: 'UTILITY_REINSP_REQUESTED',
          auditReason: 'Utility inspection issues resolved; requesting re-inspection',
        },
      ],
    },
  },

  // 19) UTILITY_REINSP_REQUESTED
  UTILITY_REINSP_REQUESTED: {
    key: 'UTILITY_REINSP_REQUESTED',
    label: 'Utility Re-Inspection Requested',
    order: 19,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Pending results from utility company',
    },
  },

  // 20) PENDING_FUNDING_M3
  PENDING_FUNDING_M3: {
    key: 'PENDING_FUNDING_M3',
    label: 'Pending Funding (M3)',
    order: 20,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for Funding to reach Complete',
      autoCompleteTrigger: {
        department: 'Funding',
        statusKey: 'COMPLETE',
        nextStatus: 'COMPLETE',
        auditReason: 'Funding complete; auto-advancing Install to Complete',
      },
    },
  },

  // 21) COMPLETE
  COMPLETE: {
    key: 'COMPLETE',
    label: 'Complete',
    order: 21,
    requirements: [],
    transition: {
      noManualComplete: true,
    },
  },
};

/** Get ordered list of install statuses */
export function getInstallStatusList(): StatusDef[] {
  return INSTALL_STATUS_KEYS.map(key => INSTALL_STATUSES[key]);
}

/** Get status definition by key */
export function getInstallStatus(key: string): StatusDef | undefined {
  return INSTALL_STATUSES[key as InstallStatusKey];
}

/** Get human-readable label for a status key */
export function getInstallStatusLabel(key: string): string {
  return INSTALL_STATUSES[key as InstallStatusKey]?.label || key.replace(/_/g, ' ');
}

/** Calculate install progress percentage */
export function getInstallProgress(statusKey: string): number {
  const status = INSTALL_STATUSES[statusKey as InstallStatusKey];
  if (!status) return 0;
  return Math.round((status.order / INSTALL_STATUS_KEYS.length) * 100);
}

/** Map legacy install status strings to new status keys */
export function mapLegacyInstallStatus(status: string): string {
  const map: Record<string, string> = {
    'PENDING WELCOME CALL': 'PENDING_WELCOME_CALL',
    'READY FOR SITE SURVEY': 'READY_FOR_SITE_SURVEY',
    'SITE SURVEY SCHEDULED': 'SITE_SURVEY_SCHEDULED',
    'REVIEW SITE SURVEY': 'REVIEW_SITE_SURVEY',
    'READY FOR DESIGN': 'READY_FOR_DESIGN',
    'SUBMITTED TO DESIGN': 'SUBMITTED_TO_DESIGN',
    'PENDING CUSTOMER APPROVAL': 'DESIGN_PENDING_CUSTOMER_APPROVAL',
    'PENDING PERMIT': 'PENDING_PERMIT',
    'ASSIGN & SCHEDULE INSTALL': 'ASSIGN_SCHEDULE_INSTALL',
    'ORDER MATERIALS': 'ASSIGN_SCHEDULE_INSTALL',
    'INSTALL SCHEDULED': 'INSTALL_SCHEDULED',
    'INSTALL IN PROGRESS': 'INSTALL_IN_PROGRESS',
    'READY FOR INSPECTION': 'READY_FOR_INSPECTION',
    'AHJ INSPECTION SCHEDULED': 'AHJ_INSPECTION_SCHEDULED',
    'PENDING CONTRACT APPROVAL': 'READY_FOR_INSPECTION',
    'AHJ INSPECTION FAILED': 'AHJ_INSPECTION_FAILED',
    'AHJ RE-INSP. SCHEDULED': 'AHJ_REINSP_SCHEDULED',
    'PENDING UTILITY SUBMISSION': 'PENDING_UTILITY_SUBMISSION',
    'UTILITY INSP. REQUESTED': 'UTILITY_INSP_REQUESTED',
    'UTILITY INSPECTION FAILED': 'UTILITY_INSPECTION_FAILED',
    'UTILITY RE-INSP. SCHEDULED': 'UTILITY_REINSP_REQUESTED',
    'PENDING PTO': 'PENDING_FUNDING_M3',
    'PENDING FUNDING (M3)': 'PENDING_FUNDING_M3',
    'COMPLETE': 'COMPLETE',
  };
  return map[status] || 'PENDING_WELCOME_CALL';
}
