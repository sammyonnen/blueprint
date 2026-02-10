/**
 * Permitting Workflow Definitions — Phase 1 + Phase 2 upgrades
 * 
 * Defines the exact 14-step permitting workflow with requirements,
 * branching logic, and cross-department triggers.
 * 
 * Phase 2: Yes/No questions use 'radio' type instead of dropdowns.
 */

export type RequirementType = 'checkbox' | 'dropdown' | 'date' | 'text' | 'radio';

export interface RequirementDef {
  key: string;
  type: RequirementType;
  label: string;
  options?: string[];
  isRequired: boolean;
  /** Conditional visibility: only show if parent requirement has this value */
  visibleWhen?: { requirementKey: string; value: string | boolean };
}

export interface StatusTransition {
  /** Next status key on manual Complete */
  defaultNext?: string;
  /** Branching logic: evaluated in order, first match wins */
  branches?: Array<{
    conditions: Record<string, string | boolean>;
    nextStatus: string;
    /** Cross-department effects */
    crossDeptEffects?: Array<{
      department: 'Install' | 'Funding' | 'Permitting';
      fromStatus?: string;
      toStatus: string;
    }>;
    auditReason?: string;
    activityMessage?: string;
  }>;
  /** Cross-department effects on completion (non-branching) */
  crossDeptEffects?: Array<{
    department: 'Install' | 'Funding' | 'Permitting';
    fromStatus?: string;
    toStatus: string;
  }>;
  /** If true, this status cannot be manually completed */
  noManualComplete?: boolean;
  /** Read-only message for editors when no tasks */
  waitingMessage?: string;
  /** Auto-complete trigger from another department */
  autoCompleteTrigger?: {
    department: 'Install' | 'Funding' | 'Permitting';
    statusKey: string;
    nextStatus: string;
    auditReason: string;
  };
}

export interface StatusDef {
  key: string;
  label: string;
  order: number;
  requirements: RequirementDef[];
  transition: StatusTransition;
}

// Legacy alias
export type PermittingStatusDef = StatusDef;

export const PERMITTING_STATUS_KEYS = [
  'VERIFY_APPROVED_SYSTEM_SIZE',
  'AHJ_DISCOVERY',
  'PENDING_DESIGN',
  'SUBMIT_TO_UTILITY',
  'SUBMIT_PERMIT_APPLICATION',
  'PERMIT_APPLICATION_SUBMITTED',
  'PERMIT_APPROVED',
  'SCHEDULE_SHUTOFF',
  'PENDING_INSTALL',
  'VERIFY_SCHEDULE_AHJ_INSPECTION',
  'AHJ_INSPECTION_SCHEDULED',
  'AHJ_INSPECTION_FAILED',
  'REQUEST_UTILITY_INSPECTION',
  'UTILITY_INSPECTION_REQUESTED',
  'UTILITY_INSPECTION_FAILED',
  'PTO_GRANTED',
] as const;

export type PermittingStatusKey = typeof PERMITTING_STATUS_KEYS[number];

export const PERMITTING_STATUSES: Record<PermittingStatusKey, StatusDef> = {
  VERIFY_APPROVED_SYSTEM_SIZE: {
    key: 'VERIFY_APPROVED_SYSTEM_SIZE',
    label: 'Verify Approved System Size',
    order: 1,
    requirements: [
      {
        key: 'system_size_within_limits',
        type: 'radio',
        label: 'Is the proposed system size within the limits of the approved size?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'admin_notified',
        type: 'checkbox',
        label: 'Admin has been notified of the issue',
        isRequired: true,
        visibleWhen: { requirementKey: 'system_size_within_limits', value: 'No' },
      },
    ],
    transition: {
      defaultNext: 'AHJ_DISCOVERY',
    },
  },

  AHJ_DISCOVERY: {
    key: 'AHJ_DISCOVERY',
    label: 'AHJ Discovery',
    order: 2,
    requirements: [
      {
        key: 'jurisdiction_verified',
        type: 'checkbox',
        label: 'Jurisdiction verified for this project',
        isRequired: true,
      },
      {
        key: 'ahj_requirements_updated',
        type: 'checkbox',
        label: 'AHJ requirements are up to date',
        isRequired: true,
      },
      {
        key: 'ahj_selection',
        type: 'dropdown',
        label: 'Select jurisdiction',
        options: [], // Populated from AHJ data at runtime
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'PENDING_DESIGN',
    },
  },

  PENDING_DESIGN: {
    key: 'PENDING_DESIGN',
    label: 'Pending Design',
    order: 3,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for plans to be uploaded',
    },
  },

  SUBMIT_TO_UTILITY: {
    key: 'SUBMIT_TO_UTILITY',
    label: 'Submit to Utility',
    order: 4,
    requirements: [
      {
        key: 'documents_submitted_to_utility',
        type: 'checkbox',
        label: 'Required documents submitted to utility',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'SUBMIT_PERMIT_APPLICATION',
    },
  },

  SUBMIT_PERMIT_APPLICATION: {
    key: 'SUBMIT_PERMIT_APPLICATION',
    label: 'Submit Permit Application',
    order: 5,
    requirements: [
      {
        key: 'permit_applications_submitted',
        type: 'checkbox',
        label: 'Submit all permit applications (City/County/State)',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'PERMIT_APPLICATION_SUBMITTED',
    },
  },

  PERMIT_APPLICATION_SUBMITTED: {
    key: 'PERMIT_APPLICATION_SUBMITTED',
    label: 'Permit Application Submitted',
    order: 6,
    requirements: [
      {
        key: 'permit_approved',
        type: 'radio',
        label: 'Was the permit approved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'fees_paid',
        type: 'radio',
        label: 'Have all fees been paid?',
        options: ['Yes', 'No'],
        isRequired: true,
        visibleWhen: { requirementKey: 'permit_approved', value: 'Yes' },
      },
      {
        key: 'requires_redesign',
        type: 'radio',
        label: 'Does it require a redesign?',
        options: ['Yes', 'No'],
        isRequired: true,
        visibleWhen: { requirementKey: 'permit_approved', value: 'No' },
      },
    ],
    transition: {
      branches: [
        {
          conditions: { permit_approved: 'Yes', fees_paid: 'Yes' },
          nextStatus: 'PENDING_INSTALL',
          auditReason: 'Permit approved and fees paid; advancing to Pending Install',
          crossDeptEffects: [],
        },
        {
          conditions: { permit_approved: 'No', requires_redesign: 'No' },
          nextStatus: 'SUBMIT_PERMIT_APPLICATION',
          auditReason: 'Permit not approved; no redesign required — moving back to Submit Permit Application',
        },
        {
          conditions: { permit_approved: 'No', requires_redesign: 'Yes' },
          nextStatus: 'PENDING_DESIGN',
          auditReason: 'Permit not approved; redesign required — moving back to Pending Design',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'SUBMITTED_TO_DESIGN' },
          ],
        },
      ],
    },
  },

  PERMIT_APPROVED: {
    key: 'PERMIT_APPROVED',
    label: 'Permit Approved',
    order: 7,
    requirements: [],
    transition: {
      noManualComplete: true,
      autoCompleteTrigger: {
        department: 'Install',
        statusKey: 'INSTALL_SCHEDULED',
        nextStatus: 'SCHEDULE_SHUTOFF',
        auditReason: 'Auto-completed PERMIT_APPROVED due to Install=INSTALL_SCHEDULED',
      },
    },
  },

  SCHEDULE_SHUTOFF: {
    key: 'SCHEDULE_SHUTOFF',
    label: 'Schedule Shut-Off',
    order: 8,
    requirements: [
      {
        key: 'shutoff_required',
        type: 'radio',
        label: 'Is a shutoff required?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'shutoff_date',
        type: 'date',
        label: 'Enter scheduled shutoff date',
        isRequired: true,
        visibleWhen: { requirementKey: 'shutoff_required', value: 'Yes' },
      },
    ],
    transition: {
      defaultNext: 'PENDING_INSTALL',
    },
  },

  PENDING_INSTALL: {
    key: 'PENDING_INSTALL',
    label: 'Pending Install',
    order: 9,
    requirements: [],
    transition: {
      noManualComplete: true,
      autoCompleteTrigger: {
        department: 'Install',
        statusKey: 'READY_FOR_INSPECTION',
        nextStatus: 'VERIFY_SCHEDULE_AHJ_INSPECTION',
        auditReason: 'Auto-completed due to Install=READY_FOR_INSPECTION',
      },
    },
  },

  VERIFY_SCHEDULE_AHJ_INSPECTION: {
    key: 'VERIFY_SCHEDULE_AHJ_INSPECTION',
    label: 'Verify/Schedule AHJ Inspection',
    order: 10,
    requirements: [
      {
        key: 'ahj_inspection_required',
        type: 'radio',
        label: 'Does this project require an AHJ inspection?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'ahj_inspection_event_scheduled',
        type: 'checkbox',
        label: 'Inspection event has been scheduled on the calendar',
        isRequired: true,
        visibleWhen: { requirementKey: 'ahj_inspection_required', value: 'Yes' },
      },
    ],
    transition: {
      branches: [
        {
          conditions: { ahj_inspection_required: 'Yes' },
          nextStatus: 'AHJ_INSPECTION_SCHEDULED',
          crossDeptEffects: [
            { department: 'Install', fromStatus: 'READY_FOR_INSPECTION', toStatus: 'AHJ_INSPECTION_SCHEDULED' },
          ],
          auditReason: 'AHJ inspection scheduled; advancing to AHJ Inspection Scheduled',
        },
        {
          conditions: { ahj_inspection_required: 'No' },
          nextStatus: 'REQUEST_UTILITY_INSPECTION',
          auditReason: 'No AHJ inspection required; skipping to Request Utility Inspection',
          crossDeptEffects: [
            { department: 'Install', fromStatus: 'READY_FOR_INSPECTION', toStatus: 'PENDING_UTILITY_SUBMISSION' },
          ],
        },
      ],
    },
  },

  AHJ_INSPECTION_SCHEDULED: {
    key: 'AHJ_INSPECTION_SCHEDULED',
    label: 'AHJ Inspection Scheduled',
    order: 11,
    requirements: [
      {
        key: 'ahj_inspection_result',
        type: 'radio',
        label: 'Did the AHJ inspection pass?',
        options: ['Pass', 'Fail'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { ahj_inspection_result: 'Pass' },
          nextStatus: 'REQUEST_UTILITY_INSPECTION',
          auditReason: 'AHJ inspection passed; advancing to Request Utility Inspection',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'PENDING_UTILITY_SUBMISSION' },
          ],
        },
        {
          conditions: { ahj_inspection_result: 'Fail' },
          nextStatus: 'AHJ_INSPECTION_FAILED',
          auditReason: 'AHJ inspection failed',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'AHJ_INSPECTION_FAILED' },
          ],
        },
      ],
    },
  },

  AHJ_INSPECTION_FAILED: {
    key: 'AHJ_INSPECTION_FAILED',
    label: 'AHJ Inspection Failed',
    order: 12,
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
          nextStatus: 'AHJ_INSPECTION_SCHEDULED',
          auditReason: 'AHJ issues resolved; scheduling re-inspection',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'AHJ_REINSP_SCHEDULED' },
          ],
        },
      ],
    },
  },

  REQUEST_UTILITY_INSPECTION: {
    key: 'REQUEST_UTILITY_INSPECTION',
    label: 'Request Utility Inspection',
    order: 13,
    requirements: [
      {
        key: 'utility_inspection_requested',
        type: 'checkbox',
        label: 'Mark utility inspection as requested',
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'UTILITY_INSPECTION_REQUESTED',
      crossDeptEffects: [
        { department: 'Install', toStatus: 'UTILITY_INSP_REQUESTED' },
      ],
    },
  },

  UTILITY_INSPECTION_REQUESTED: {
    key: 'UTILITY_INSPECTION_REQUESTED',
    label: 'Utility Inspection Requested',
    order: 14,
    requirements: [
      {
        key: 'utility_inspection_result',
        type: 'radio',
        label: 'Did the utility inspection pass?',
        options: ['Pass', 'Fail'],
        isRequired: true,
      },
    ],
    transition: {
      branches: [
        {
          conditions: { utility_inspection_result: 'Pass' },
          nextStatus: 'PTO_GRANTED',
          auditReason: 'Utility inspection passed; advancing to PTO Granted',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'PENDING_FUNDING_M3' },
          ],
        },
        {
          conditions: { utility_inspection_result: 'Fail' },
          nextStatus: 'UTILITY_INSPECTION_FAILED',
          auditReason: 'Utility inspection failed',
          crossDeptEffects: [
            { department: 'Install', toStatus: 'UTILITY_REINSP_REQUESTED' },
          ],
        },
      ],
    },
  },

  UTILITY_INSPECTION_FAILED: {
    key: 'UTILITY_INSPECTION_FAILED',
    label: 'Utility Inspection Failed',
    order: 15,
    requirements: [
      {
        key: 'issues_resolved',
        type: 'radio',
        label: 'Have all issues been resolved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'new_inspection_requested',
        type: 'radio',
        label: 'Has a new inspection been requested?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
    ],
    transition: {
      defaultNext: 'UTILITY_INSPECTION_REQUESTED',
    },
  },

  PTO_GRANTED: {
    key: 'PTO_GRANTED',
    label: 'PTO Granted',
    order: 16,
    requirements: [],
    transition: {
      noManualComplete: true,
    },
  },
};

/** Get ordered list of permitting statuses */
export function getPermittingStatusList(): StatusDef[] {
  return PERMITTING_STATUS_KEYS.map(key => PERMITTING_STATUSES[key]);
}

/** Get status definition by key */
export function getPermittingStatus(key: string): StatusDef | undefined {
  return PERMITTING_STATUSES[key as PermittingStatusKey];
}

/** Get human-readable label for a status key */
export function getPermittingStatusLabel(key: string): string {
  return PERMITTING_STATUSES[key as PermittingStatusKey]?.label || key;
}

/** Calculate permitting progress percentage */
export function getPermittingProgress(statusKey: string): number {
  const status = PERMITTING_STATUSES[statusKey as PermittingStatusKey];
  if (!status) return 0;
  return Math.round((status.order / PERMITTING_STATUS_KEYS.length) * 100);
}

/**
 * Extract the value from a requirement value_json object.
 * Handles: { checked: bool }, { selected: string }, { date: string }, { text: string }
 */
export function extractValue(val: unknown): string | boolean | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object' && val !== null) {
    if ('checked' in val) return (val as { checked: boolean }).checked;
    if ('selected' in val) return (val as { selected: string }).selected || null;
    if ('date' in val) return (val as { date: string }).date || null;
    if ('text' in val) return (val as { text: string }).text || null;
  }
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val;
  return null;
}

/**
 * Evaluate which requirements are visible based on current values.
 */
export function getVisibleRequirements(
  statusDef: StatusDef,
  values: Record<string, unknown>
): RequirementDef[] {
  return statusDef.requirements.filter(req => {
    if (!req.visibleWhen) return true;
    const parentVal = extractValue(values[req.visibleWhen.requirementKey]);
    return parentVal === req.visibleWhen.value;
  });
}

/**
 * Check if all required visible requirements are complete.
 */
export function areRequirementsComplete(
  statusDef: StatusDef,
  values: Record<string, unknown>
): boolean {
  const visible = getVisibleRequirements(statusDef, values);
  return visible
    .filter(r => r.isRequired)
    .every(req => {
      const val = extractValue(values[req.key]);
      if (val === null || val === '' || val === false) return false;
      if (req.type === 'checkbox') return val === true;
      return true; // radio, dropdown, date, text — any truthy/non-empty value
    });
}

/**
 * Check if the Complete button should be enabled for a given status (generic).
 * Works for any department by receiving the status definition.
 */
export function isCompleteEnabledGeneric(statusDef: StatusDef, values: Record<string, unknown>): boolean {
  if (statusDef.transition.noManualComplete) return false;
  return areRequirementsComplete(statusDef, values);
}

/**
 * Check if the Complete button should be enabled for a permitting status.
 * Delegates to generic logic now that radio types handle conditional visibility.
 */
export function isCompleteEnabled(statusKey: string, values: Record<string, unknown>): boolean {
  const statusDef = PERMITTING_STATUSES[statusKey as PermittingStatusKey];
  if (!statusDef) return false;
  return isCompleteEnabledGeneric(statusDef, values);
}

/**
 * Determine the next status and effects when Complete is clicked (generic).
 */
export function resolveTransitionGeneric(
  statusDef: StatusDef,
  values: Record<string, unknown>
): {
  nextStatus: string;
  auditReason: string;
  crossDeptEffects: Array<{ department: string; fromStatus?: string; toStatus: string }>;
  activityMessage?: string;
} | null {
  const transition = statusDef.transition;
  
  // Check branches first
  if (transition.branches) {
    for (const branch of transition.branches) {
      const matches = Object.entries(branch.conditions).every(([key, expected]) => {
        const val = extractValue(values[key]);
        return val === expected;
      });
      
      if (matches) {
        return {
          nextStatus: branch.nextStatus,
          auditReason: branch.auditReason || `Completed ${statusDef.label}`,
          crossDeptEffects: branch.crossDeptEffects || [],
          activityMessage: branch.activityMessage,
        };
      }
    }
  }
  
  // Default transition
  if (transition.defaultNext) {
    return {
      nextStatus: transition.defaultNext,
      auditReason: `Completed ${statusDef.label}`,
      crossDeptEffects: transition.crossDeptEffects || [],
    };
  }
  
  return null;
}

/**
 * Determine the next status for permitting (legacy wrapper).
 */
export function resolveTransition(
  statusKey: string,
  values: Record<string, unknown>
): ReturnType<typeof resolveTransitionGeneric> {
  const statusDef = PERMITTING_STATUSES[statusKey as PermittingStatusKey];
  if (!statusDef) return null;
  return resolveTransitionGeneric(statusDef, values);
}

/** Roles that can edit Permitting */
export const PERMITTING_EDITOR_ROLES = ['admin', 'permitting'] as const;

/** Roles that can edit Install */
export const INSTALL_EDITOR_ROLES = ['admin', 'field_ops'] as const;

/** Roles that can edit Funding */
export const FUNDING_EDITOR_ROLES = ['admin', 'funding'] as const;

/** Check if user roles include editor permissions for a department */
export function canEditDepartment(department: string, userRoles: string[]): boolean {
  switch (department) {
    case 'Permitting':
      return userRoles.some(r => (PERMITTING_EDITOR_ROLES as readonly string[]).includes(r));
    case 'Install':
      return userRoles.some(r => (INSTALL_EDITOR_ROLES as readonly string[]).includes(r));
    case 'Funding':
      return userRoles.some(r => (FUNDING_EDITOR_ROLES as readonly string[]).includes(r));
    default:
      return false;
  }
}
