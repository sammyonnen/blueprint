/**
 * Permitting Workflow Definitions — Phase 1
 * 
 * Defines the exact 14-step permitting workflow with requirements,
 * branching logic, and cross-department triggers.
 */

export type RequirementType = 'checkbox' | 'dropdown' | 'date' | 'text';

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
      department: 'Install' | 'Funding';
      fromStatus?: string;
      toStatus: string;
    }>;
    auditReason?: string;
    activityMessage?: string;
  }>;
  /** Cross-department effects on completion (non-branching) */
  crossDeptEffects?: Array<{
    department: 'Install' | 'Funding';
    fromStatus?: string;
    toStatus: string;
  }>;
  /** If true, this status cannot be manually completed */
  noManualComplete?: boolean;
  /** Read-only message for editors when no tasks */
  waitingMessage?: string;
  /** Auto-complete trigger from another department */
  autoCompleteTrigger?: {
    department: 'Install' | 'Funding';
    statusKey: string;
    nextStatus: string;
    auditReason: string;
  };
}

export interface PermittingStatusDef {
  key: string;
  label: string;
  order: number;
  requirements: RequirementDef[];
  transition: StatusTransition;
}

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
  'REQUEST_UTILITY_INSPECTION',
  'UTILITY_INSPECTION_REQUESTED',
  'UTILITY_INSPECTION_FAILED',
  'PTO_GRANTED',
] as const;

export type PermittingStatusKey = typeof PERMITTING_STATUS_KEYS[number];

export const PERMITTING_STATUSES: Record<PermittingStatusKey, PermittingStatusDef> = {
  VERIFY_APPROVED_SYSTEM_SIZE: {
    key: 'VERIFY_APPROVED_SYSTEM_SIZE',
    label: 'Verify Approved System Size',
    order: 1,
    requirements: [
      {
        key: 'system_size_within_limits',
        type: 'checkbox',
        label: 'Is the proposed system size within the limits of the approved size provided by the utility?',
        isRequired: true,
      },
      {
        key: 'admin_notified',
        type: 'checkbox',
        label: 'If no, have you notified an admin of the issue?',
        isRequired: false,
        visibleWhen: { requirementKey: 'system_size_within_limits', value: false },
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
        label: 'Have you verified which city/county has jurisdiction over this project?',
        isRequired: true,
      },
      {
        key: 'ahj_requirements_updated',
        type: 'checkbox',
        label: 'Are the requirements up to date in the AHJ database?',
        isRequired: true,
      },
      {
        key: 'ahj_selection',
        type: 'dropdown',
        label: 'Select that jurisdiction',
        options: [], // Will be populated from AHJ data at runtime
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
        label: 'Required documents submitted to utility?',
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
        type: 'dropdown',
        label: 'Permit approved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'fees_paid',
        type: 'dropdown',
        label: 'Fees paid?',
        options: ['Yes', 'No'],
        isRequired: true,
        visibleWhen: { requirementKey: 'permit_approved', value: 'Yes' },
      },
      {
        key: 'requires_redesign',
        type: 'dropdown',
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
        type: 'dropdown',
        label: 'Shutoff required?',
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
        type: 'dropdown',
        label: 'Does this project require an AHJ inspection?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'ahj_inspection_scheduled_date',
        type: 'date',
        label: 'Enter scheduled AHJ inspection date',
        isRequired: true,
        visibleWhen: { requirementKey: 'ahj_inspection_required', value: 'Yes' },
      },
    ],
    transition: {
      defaultNext: 'REQUEST_UTILITY_INSPECTION',
      branches: [
        {
          conditions: { ahj_inspection_required: 'Yes' },
          nextStatus: 'REQUEST_UTILITY_INSPECTION',
          crossDeptEffects: [
            { department: 'Install', fromStatus: 'READY_FOR_INSPECTION', toStatus: 'AHJ_INSPECTION_SCHEDULED' },
          ],
          auditReason: 'AHJ inspection required and date provided; updating Install status',
        },
      ],
    },
  },

  REQUEST_UTILITY_INSPECTION: {
    key: 'REQUEST_UTILITY_INSPECTION',
    label: 'Request Utility Inspection',
    order: 11,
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
    order: 12,
    requirements: [
      {
        key: 'utility_inspection_result',
        type: 'dropdown',
        label: 'Utility inspection result',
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
    order: 13,
    requirements: [
      {
        key: 'issues_resolved',
        type: 'dropdown',
        label: 'Have all issues been resolved?',
        options: ['Yes', 'No'],
        isRequired: true,
      },
      {
        key: 'new_inspection_requested',
        type: 'dropdown',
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
    order: 14,
    requirements: [],
    transition: {
      noManualComplete: true,
    },
  },
};

/** Get ordered list of permitting statuses */
export function getPermittingStatusList(): PermittingStatusDef[] {
  return PERMITTING_STATUS_KEYS.map(key => PERMITTING_STATUSES[key]);
}

/** Get status definition by key */
export function getPermittingStatus(key: string): PermittingStatusDef | undefined {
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
 * Evaluate which requirements are visible based on current values.
 * Returns requirement keys that should be visible.
 */
export function getVisibleRequirements(
  statusDef: PermittingStatusDef,
  values: Record<string, unknown>
): RequirementDef[] {
  return statusDef.requirements.filter(req => {
    if (!req.visibleWhen) return true;
    const parentValue = values[req.visibleWhen.requirementKey];
    // For checkboxes, the value is stored as { checked: true/false }
    if (typeof req.visibleWhen.value === 'boolean') {
      const checked = parentValue && typeof parentValue === 'object' && 'checked' in parentValue
        ? (parentValue as { checked: boolean }).checked
        : parentValue === true;
      return checked === req.visibleWhen.value;
    }
    // For dropdowns, compare the selected value
    const selected = parentValue && typeof parentValue === 'object' && 'selected' in parentValue
      ? (parentValue as { selected: string }).selected
      : parentValue;
    return selected === req.visibleWhen.value;
  });
}

/**
 * Check if all required visible requirements are complete.
 */
export function areRequirementsComplete(
  statusDef: PermittingStatusDef,
  values: Record<string, unknown>
): boolean {
  const visible = getVisibleRequirements(statusDef, values);
  return visible
    .filter(r => r.isRequired)
    .every(req => {
      const val = values[req.key];
      if (!val) return false;
      if (req.type === 'checkbox') {
        return typeof val === 'object' && val !== null && 'checked' in val && (val as { checked: boolean }).checked === true;
      }
      if (req.type === 'dropdown') {
        return typeof val === 'object' && val !== null && 'selected' in val && (val as { selected: string }).selected !== '';
      }
      if (req.type === 'date') {
        return typeof val === 'object' && val !== null && 'date' in val && (val as { date: string }).date !== '';
      }
      if (req.type === 'text') {
        return typeof val === 'object' && val !== null && 'text' in val && (val as { text: string }).text.trim() !== '';
      }
      return false;
    });
}

/**
 * Evaluate P1 special logic: If system_size_within_limits = NO, 
 * require admin_notified = YES to allow Complete.
 */
export function evaluateP1Logic(values: Record<string, unknown>): boolean {
  const sizeOk = values.system_size_within_limits;
  const isChecked = sizeOk && typeof sizeOk === 'object' && 'checked' in sizeOk && (sizeOk as { checked: boolean }).checked;
  
  if (isChecked) return true;
  
  // Size NOT ok — require admin_notified
  const adminNotified = values.admin_notified;
  return !!(adminNotified && typeof adminNotified === 'object' && 'checked' in adminNotified && (adminNotified as { checked: boolean }).checked);
}

/**
 * Evaluate P6 special logic for enabling Complete button.
 */
export function evaluateP6Logic(values: Record<string, unknown>): boolean {
  const permitApproved = values.permit_approved;
  const approved = permitApproved && typeof permitApproved === 'object' && 'selected' in permitApproved
    ? (permitApproved as { selected: string }).selected
    : null;

  if (approved === 'Yes') {
    const feesPaid = values.fees_paid;
    const paid = feesPaid && typeof feesPaid === 'object' && 'selected' in feesPaid
      ? (feesPaid as { selected: string }).selected
      : null;
    return paid === 'Yes';
  }
  
  if (approved === 'No') {
    const redesign = values.requires_redesign;
    const redesignVal = redesign && typeof redesign === 'object' && 'selected' in redesign
      ? (redesign as { selected: string }).selected
      : null;
    return redesignVal !== null && redesignVal !== '';
  }
  
  return false;
}

/**
 * Evaluate P8 Schedule Shutoff special logic.
 */
export function evaluateP8Logic(values: Record<string, unknown>): boolean {
  const shutoffRequired = values.shutoff_required;
  const required = shutoffRequired && typeof shutoffRequired === 'object' && 'selected' in shutoffRequired
    ? (shutoffRequired as { selected: string }).selected
    : null;
  
  if (required === 'No') return true;
  
  if (required === 'Yes') {
    const date = values.shutoff_date;
    return !!(date && typeof date === 'object' && 'date' in date && (date as { date: string }).date);
  }
  
  return false;
}

/**
 * Evaluate P10 special logic.
 */
export function evaluateP10Logic(values: Record<string, unknown>): boolean {
  const required = values.ahj_inspection_required;
  const reqVal = required && typeof required === 'object' && 'selected' in required
    ? (required as { selected: string }).selected
    : null;
  
  if (reqVal === 'No') return true;
  
  if (reqVal === 'Yes') {
    const date = values.ahj_inspection_scheduled_date;
    return !!(date && typeof date === 'object' && 'date' in date && (date as { date: string }).date);
  }
  
  return false;
}

/**
 * Evaluate P13 Utility Inspection Failed logic.
 */
export function evaluateP13Logic(values: Record<string, unknown>): boolean {
  const resolved = values.issues_resolved;
  const resolvedVal = resolved && typeof resolved === 'object' && 'selected' in resolved
    ? (resolved as { selected: string }).selected
    : null;
  
  const requested = values.new_inspection_requested;
  const requestedVal = requested && typeof requested === 'object' && 'selected' in requested
    ? (requested as { selected: string }).selected
    : null;
  
  return resolvedVal === 'Yes' && requestedVal === 'Yes';
}

/**
 * Check if the Complete button should be enabled for a given status.
 */
export function isCompleteEnabled(statusKey: string, values: Record<string, unknown>): boolean {
  const statusDef = PERMITTING_STATUSES[statusKey as PermittingStatusKey];
  if (!statusDef) return false;
  if (statusDef.transition.noManualComplete) return false;
  
  // Special logic per status
  switch (statusKey) {
    case 'VERIFY_APPROVED_SYSTEM_SIZE':
      return evaluateP1Logic(values);
    case 'PERMIT_APPLICATION_SUBMITTED':
      return evaluateP6Logic(values);
    case 'SCHEDULE_SHUTOFF':
      return evaluateP8Logic(values);
    case 'VERIFY_SCHEDULE_AHJ_INSPECTION':
      return evaluateP10Logic(values);
    case 'UTILITY_INSPECTION_FAILED':
      return evaluateP13Logic(values);
    default:
      return areRequirementsComplete(statusDef, values);
  }
}

/**
 * Determine the next status and effects when Complete is clicked.
 */
export function resolveTransition(
  statusKey: string,
  values: Record<string, unknown>
): {
  nextStatus: string;
  auditReason: string;
  crossDeptEffects: Array<{ department: string; fromStatus?: string; toStatus: string }>;
  activityMessage?: string;
} | null {
  const statusDef = PERMITTING_STATUSES[statusKey as PermittingStatusKey];
  if (!statusDef) return null;
  
  const transition = statusDef.transition;
  
  // Check branches first
  if (transition.branches) {
    for (const branch of transition.branches) {
      const matches = Object.entries(branch.conditions).every(([key, expected]) => {
        const val = values[key];
        if (typeof expected === 'boolean') {
          const checked = val && typeof val === 'object' && 'checked' in val
            ? (val as { checked: boolean }).checked
            : val === true;
          return checked === expected;
        }
        const selected = val && typeof val === 'object' && 'selected' in val
          ? (val as { selected: string }).selected
          : val;
        return selected === expected;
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
