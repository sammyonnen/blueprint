/**
 * Funding Workflow Definitions — Phase 2
 * 
 * Two funding tracks: Lightreach and EnFin.
 * Track is determined by the project's finance_type / lender field.
 */

import type { StatusDef } from '@/lib/permittingWorkflow';

// ─── Track Selection ─────────────────────────────────────────────

export type FundingTrack = 'lightreach' | 'enfin' | 'unknown';

/**
 * Determine the funding track from a project's finance_type or lender field.
 */
export function determineFundingTrack(financeType: string | null, lender?: string | null): FundingTrack {
  const combined = `${financeType || ''} ${lender || ''}`.toLowerCase();
  if (combined.includes('lightreach')) return 'lightreach';
  if (combined.includes('enfin')) return 'enfin';
  return 'unknown';
}

// ─── Lightreach Workflow ─────────────────────────────────────────

export const LIGHTREACH_STATUS_KEYS = [
  'SUBMIT_FOR_NTP',
  'NTP_SUBMITTED',
  'NTP_REJECTED',
  'PENDING_INSTALL',
  'SUBMIT_INSTALL_PACKAGE',
  'INSTALL_PACKAGE_SUBMITTED',
  'INSTALL_PACKAGE_REJECTED',
  'PENDING_PTO',
  'SUBMIT_ACTIVATION_PACKAGE',
  'ACTIVATION_PACKAGE_SUBMITTED',
  'ACTIVATION_PACKAGE_REJECTED',
  'COMPLETE',
] as const;

export type LightreachStatusKey = typeof LIGHTREACH_STATUS_KEYS[number];

export const LIGHTREACH_STATUSES: Record<LightreachStatusKey, StatusDef> = {
  SUBMIT_FOR_NTP: {
    key: 'SUBMIT_FOR_NTP',
    label: 'Submit for NTP',
    order: 1,
    requirements: [
      { key: 'submit_ntp_docs', type: 'checkbox', label: 'Submit required documents to lender', isRequired: true },
    ],
    transition: { defaultNext: 'NTP_SUBMITTED' },
  },

  NTP_SUBMITTED: {
    key: 'NTP_SUBMITTED',
    label: 'NTP Submitted',
    order: 2,
    requirements: [
      { key: 'ntp_approved', type: 'radio', label: 'Was NTP approved?', options: ['Yes', 'No'], isRequired: true },
    ],
    transition: {
      branches: [
        { conditions: { ntp_approved: 'Yes' }, nextStatus: 'PENDING_INSTALL', auditReason: 'NTP approved; advancing to Pending Install' },
        { conditions: { ntp_approved: 'No' }, nextStatus: 'NTP_REJECTED', auditReason: 'NTP rejected by lender' },
      ],
    },
  },

  NTP_REJECTED: {
    key: 'NTP_REJECTED',
    label: 'NTP Rejected',
    order: 3,
    requirements: [
      { key: 'ntp_issues_resolved', type: 'checkbox', label: 'Identify and resolve issues', isRequired: true },
      { key: 'ntp_resubmitted', type: 'checkbox', label: 'Resubmit to lender', isRequired: true },
    ],
    transition: { defaultNext: 'NTP_SUBMITTED' },
  },

  PENDING_INSTALL: {
    key: 'PENDING_INSTALL',
    label: 'Pending Install',
    order: 4,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for install to reach Ready for Inspection',
      autoCompleteTrigger: {
        department: 'Install',
        statusKey: 'READY_FOR_INSPECTION',
        nextStatus: 'SUBMIT_INSTALL_PACKAGE',
        auditReason: 'Install reached Ready for Inspection; advancing Funding to Submit Install Package',
      },
    },
  },

  SUBMIT_INSTALL_PACKAGE: {
    key: 'SUBMIT_INSTALL_PACKAGE',
    label: 'Submit Install Package',
    order: 5,
    requirements: [
      { key: 'submit_install_photos', type: 'checkbox', label: 'Submit required photos to lender', isRequired: true },
    ],
    transition: { defaultNext: 'INSTALL_PACKAGE_SUBMITTED' },
  },

  INSTALL_PACKAGE_SUBMITTED: {
    key: 'INSTALL_PACKAGE_SUBMITTED',
    label: 'Install Package Submitted',
    order: 6,
    requirements: [
      { key: 'install_package_approved', type: 'radio', label: 'Was the install package approved?', options: ['Yes', 'No'], isRequired: true },
      { key: 'install_rejection_reason', type: 'text', label: 'Lender rejection reason', isRequired: true, visibleWhen: { requirementKey: 'install_package_approved', value: 'No' } },
    ],
    transition: {
      branches: [
        { conditions: { install_package_approved: 'Yes' }, nextStatus: 'PENDING_PTO', auditReason: 'Install package approved; advancing to Pending PTO' },
        {
          conditions: { install_package_approved: 'No' },
          nextStatus: 'INSTALL_PACKAGE_REJECTED',
          auditReason: 'Install package rejected by lender',
          activityMessage: 'Install package rejected by lender',
        },
      ],
    },
  },

  INSTALL_PACKAGE_REJECTED: {
    key: 'INSTALL_PACKAGE_REJECTED',
    label: 'Install Package Rejected',
    order: 7,
    requirements: [
      { key: 'install_corrections_uploaded', type: 'checkbox', label: 'Upload requested photos and corrections', isRequired: true },
    ],
    transition: { defaultNext: 'INSTALL_PACKAGE_SUBMITTED' },
  },

  PENDING_PTO: {
    key: 'PENDING_PTO',
    label: 'Pending PTO',
    order: 8,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for PTO to be granted',
      autoCompleteTrigger: {
        department: 'Permitting',
        statusKey: 'PTO_GRANTED',
        nextStatus: 'SUBMIT_ACTIVATION_PACKAGE',
        auditReason: 'Permitting reached PTO Granted; advancing Funding to Submit Activation Package',
      },
    },
  },

  SUBMIT_ACTIVATION_PACKAGE: {
    key: 'SUBMIT_ACTIVATION_PACKAGE',
    label: 'Submit Activation Package',
    order: 9,
    requirements: [
      { key: 'submit_pto_proof', type: 'checkbox', label: 'Submit proof of PTO to lender', isRequired: true },
    ],
    transition: { defaultNext: 'ACTIVATION_PACKAGE_SUBMITTED' },
  },

  ACTIVATION_PACKAGE_SUBMITTED: {
    key: 'ACTIVATION_PACKAGE_SUBMITTED',
    label: 'Activation Package Submitted',
    order: 10,
    requirements: [
      { key: 'activation_approved', type: 'radio', label: 'Was activation package approved?', options: ['Yes', 'No'], isRequired: true },
      { key: 'activation_rejection_reason', type: 'text', label: 'Lender rejection reason', isRequired: true, visibleWhen: { requirementKey: 'activation_approved', value: 'No' } },
    ],
    transition: {
      branches: [
        { conditions: { activation_approved: 'Yes' }, nextStatus: 'COMPLETE', auditReason: 'Activation package approved; funding complete' },
        {
          conditions: { activation_approved: 'No' },
          nextStatus: 'ACTIVATION_PACKAGE_REJECTED',
          auditReason: 'Activation package rejected by lender',
          activityMessage: 'Activation package rejected by lender',
        },
      ],
    },
  },

  ACTIVATION_PACKAGE_REJECTED: {
    key: 'ACTIVATION_PACKAGE_REJECTED',
    label: 'Activation Package Rejected',
    order: 11,
    requirements: [
      { key: 'activation_corrections', type: 'checkbox', label: 'Upload requested docs/photos', isRequired: true },
    ],
    transition: { defaultNext: 'ACTIVATION_PACKAGE_SUBMITTED' },
  },

  COMPLETE: {
    key: 'COMPLETE',
    label: 'Complete',
    order: 12,
    requirements: [],
    transition: { noManualComplete: true },
  },
};

// ─── EnFin Workflow ──────────────────────────────────────────────

export const ENFIN_STATUS_KEYS = [
  'SUBMIT_CONTRACT',
  'PENDING_DESIGN',
  'READY_FOR_M1',
  'M1_SUBMITTED',
  'M1_REJECTED',
  'READY_FOR_M2',
  'M2_SUBMITTED',
  'M2_REJECTED',
  'READY_FOR_M3',
  'M3_SUBMITTED',
  'M3_REJECTED',
  'COMPLETE',
] as const;

export type EnFinStatusKey = typeof ENFIN_STATUS_KEYS[number];

export const ENFIN_STATUSES: Record<EnFinStatusKey, StatusDef> = {
  SUBMIT_CONTRACT: {
    key: 'SUBMIT_CONTRACT',
    label: 'Submit Contract',
    order: 1,
    requirements: [
      { key: 'upload_contract', type: 'checkbox', label: 'Upload contract and project details', isRequired: true },
      { key: 'verify_signatures', type: 'checkbox', label: 'Verify customer signatures', isRequired: true },
    ],
    transition: { defaultNext: 'PENDING_DESIGN' },
  },

  PENDING_DESIGN: {
    key: 'PENDING_DESIGN',
    label: 'Pending Design',
    order: 2,
    requirements: [],
    transition: {
      noManualComplete: true,
      waitingMessage: 'Waiting for customer to approve the design',
    },
  },

  READY_FOR_M1: {
    key: 'READY_FOR_M1',
    label: 'Ready for M1',
    order: 3,
    requirements: [
      { key: 'upload_m1_docs', type: 'checkbox', label: 'Upload required documents to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M1_SUBMITTED' },
  },

  M1_SUBMITTED: {
    key: 'M1_SUBMITTED',
    label: 'M1 Submitted',
    order: 4,
    requirements: [
      { key: 'm1_approved', type: 'radio', label: 'Was M1 approved?', options: ['Approved', 'Rejected'], isRequired: true },
      { key: 'm1_rejection_reason', type: 'text', label: 'Lender rejection reason', isRequired: true, visibleWhen: { requirementKey: 'm1_approved', value: 'Rejected' } },
    ],
    transition: {
      branches: [
        { conditions: { m1_approved: 'Approved' }, nextStatus: 'READY_FOR_M2', auditReason: 'M1 approved; advancing to Ready for M2' },
        {
          conditions: { m1_approved: 'Rejected' },
          nextStatus: 'M1_REJECTED',
          auditReason: 'M1 rejected by lender',
          activityMessage: 'M1 rejected by lender',
        },
      ],
    },
  },

  M1_REJECTED: {
    key: 'M1_REJECTED',
    label: 'M1 Rejected',
    order: 5,
    requirements: [
      { key: 'm1_issues_resolved', type: 'checkbox', label: 'Resolve lender issues', isRequired: true },
      { key: 'm1_resubmitted', type: 'checkbox', label: 'Resubmit to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M1_SUBMITTED' },
  },

  READY_FOR_M2: {
    key: 'READY_FOR_M2',
    label: 'Ready for M2',
    order: 6,
    requirements: [
      { key: 'upload_m2_docs', type: 'checkbox', label: 'Upload required documents to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M2_SUBMITTED' },
  },

  M2_SUBMITTED: {
    key: 'M2_SUBMITTED',
    label: 'M2 Submitted',
    order: 7,
    requirements: [
      { key: 'm2_approved', type: 'radio', label: 'Was M2 approved?', options: ['Approved', 'Rejected'], isRequired: true },
      { key: 'm2_rejection_reason', type: 'text', label: 'Lender rejection reason', isRequired: true, visibleWhen: { requirementKey: 'm2_approved', value: 'Rejected' } },
    ],
    transition: {
      branches: [
        { conditions: { m2_approved: 'Approved' }, nextStatus: 'READY_FOR_M3', auditReason: 'M2 approved; advancing to Ready for M3' },
        {
          conditions: { m2_approved: 'Rejected' },
          nextStatus: 'M2_REJECTED',
          auditReason: 'M2 rejected by lender',
          activityMessage: 'M2 rejected by lender',
        },
      ],
    },
  },

  M2_REJECTED: {
    key: 'M2_REJECTED',
    label: 'M2 Rejected',
    order: 8,
    requirements: [
      { key: 'm2_issues_resolved', type: 'checkbox', label: 'Resolve lender issues', isRequired: true },
      { key: 'm2_resubmitted', type: 'checkbox', label: 'Resubmit to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M2_SUBMITTED' },
  },

  READY_FOR_M3: {
    key: 'READY_FOR_M3',
    label: 'Ready for M3',
    order: 9,
    requirements: [
      { key: 'upload_m3_docs', type: 'checkbox', label: 'Upload required documents to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M3_SUBMITTED' },
  },

  M3_SUBMITTED: {
    key: 'M3_SUBMITTED',
    label: 'M3 Submitted',
    order: 10,
    requirements: [
      { key: 'm3_approved', type: 'radio', label: 'Was M3 approved?', options: ['Approved', 'Rejected'], isRequired: true },
      { key: 'm3_rejection_reason', type: 'text', label: 'Lender rejection reason', isRequired: true, visibleWhen: { requirementKey: 'm3_approved', value: 'Rejected' } },
    ],
    transition: {
      branches: [
        { conditions: { m3_approved: 'Approved' }, nextStatus: 'COMPLETE', auditReason: 'M3 approved; funding complete' },
        {
          conditions: { m3_approved: 'Rejected' },
          nextStatus: 'M3_REJECTED',
          auditReason: 'M3 rejected by lender',
          activityMessage: 'M3 rejected by lender',
        },
      ],
    },
  },

  M3_REJECTED: {
    key: 'M3_REJECTED',
    label: 'M3 Rejected',
    order: 11,
    requirements: [
      { key: 'm3_issues_resolved', type: 'checkbox', label: 'Resolve lender issues', isRequired: true },
      { key: 'm3_resubmitted', type: 'checkbox', label: 'Resubmit to lender', isRequired: true },
    ],
    transition: { defaultNext: 'M3_SUBMITTED' },
  },

  COMPLETE: {
    key: 'COMPLETE',
    label: 'Complete',
    order: 12,
    requirements: [],
    transition: { noManualComplete: true },
  },
};

// ─── Generic Helpers ─────────────────────────────────────────────

/**
 * Get the status definitions map for a given funding track.
 */
export function getFundingStatuses(track: FundingTrack): Record<string, StatusDef> {
  if (track === 'lightreach') return LIGHTREACH_STATUSES;
  if (track === 'enfin') return ENFIN_STATUSES;
  return {};
}

/**
 * Get status keys for a given funding track.
 */
export function getFundingStatusKeys(track: FundingTrack): readonly string[] {
  if (track === 'lightreach') return LIGHTREACH_STATUS_KEYS;
  if (track === 'enfin') return ENFIN_STATUS_KEYS;
  return [];
}

/**
 * Get the initial funding status key for a track.
 */
export function getInitialFundingStatus(track: FundingTrack): string {
  if (track === 'lightreach') return 'SUBMIT_FOR_NTP';
  if (track === 'enfin') return 'SUBMIT_CONTRACT';
  return 'SUBMIT_FOR_NTP';
}

/**
 * Get funding status definition by key and track.
 */
export function getFundingStatus(track: FundingTrack, key: string): StatusDef | undefined {
  const statuses = getFundingStatuses(track);
  return statuses[key];
}

/**
 * Calculate funding progress percentage.
 */
export function getFundingProgress(track: FundingTrack, statusKey: string): number {
  const statuses = getFundingStatuses(track);
  const statusDef = statuses[statusKey];
  if (!statusDef) return 0;
  const keys = getFundingStatusKeys(track);
  return Math.round((statusDef.order / keys.length) * 100);
}

/**
 * Get human-readable label for a funding status key.
 */
export function getFundingStatusLabel(track: FundingTrack, key: string): string {
  const statusDef = getFundingStatus(track, key);
  return statusDef?.label || key.replace(/_/g, ' ');
}

/**
 * Map legacy / imported funding_milestone DB values to the display labels
 * used in the Funding page's milestone arrays.
 * 
 * The DB stores a mix of: workflow keys (SUBMIT_FOR_NTP), legacy labels
 * (READY FOR M2), and custom values (conditionallyApproved, rejected).
 * This function normalises them all to the display label form.
 */
const LIGHTREACH_MILESTONE_MAP: Record<string, string> = {
  'SUBMIT_FOR_NTP': 'Ready for NTP Submission',
  'NTP_SUBMITTED': 'Submitted for NTP',
  'NTP_REJECTED': 'Ready for NTP Submission',
  'PENDING_INSTALL': 'Pending Install',
  'SUBMIT_INSTALL_PACKAGE': 'Submit Install Package (M2)',
  'INSTALL_PACKAGE_SUBMITTED': 'Install Package Submitted',
  'INSTALL_PACKAGE_REJECTED': 'Submit Install Package (M2)',
  'PENDING_PTO': 'Pending PTO',
  'SUBMIT_ACTIVATION_PACKAGE': 'Submit Activation Package (M3)',
  'ACTIVATION_PACKAGE_SUBMITTED': 'Activation Package Submitted',
  'ACTIVATION_PACKAGE_REJECTED': 'Submit Activation Package (M3)',
  'COMPLETE': 'Complete',
  // Legacy imported values
  'READY FOR M2': 'Submit Install Package (M2)',
  'READY FOR M3': 'Submit Activation Package (M3)',
  'M2 SUBMITTED': 'Install Package Submitted',
  'M3 SUBMITTED': 'Activation Package Submitted',
  'conditionallyApproved': 'Submitted for NTP',
  'rejected': 'Ready for NTP Submission',
};

const ENFIN_MILESTONE_MAP: Record<string, string> = {
  'SUBMIT_CONTRACT': 'Submit Contract',
  'PENDING_DESIGN': 'Submit Contract',
  'READY_FOR_M1': 'Ready for M1',
  'M1_SUBMITTED': 'M1 Submitted',
  'M1_REJECTED': 'Ready for M1',
  'READY_FOR_M2': 'Ready for M2',
  'M2_SUBMITTED': 'M2 Submitted',
  'M2_REJECTED': 'Ready for M2',
  'READY_FOR_M3': 'Ready for M3',
  'M3_SUBMITTED': 'M3 Submitted',
  'M3_REJECTED': 'Ready for M3',
  'COMPLETE': 'M3 Complete',
  // Legacy imported values (UPPERCASE with spaces)
  'READY FOR M1': 'Ready for M1',
  'READY FOR M2': 'Ready for M2',
  'READY FOR M3': 'Ready for M3',
  'M1 SUBMITTED': 'M1 Submitted',
  'M2 SUBMITTED': 'M2 Submitted',
  'M3 SUBMITTED': 'M3 Submitted',
  'M3 COMPLETED': 'M3 Complete',
  'M3 COMPLETE': 'M3 Complete',
};

const CASH_MILESTONE_MAP: Record<string, string> = {
  'SUBMIT_FOR_NTP': '60% Due (Sale)',
  'PENDING_INSTALL': 'Pending Install',
  'READY_FOR_INSTALL': '30% Due (Ready for Install)',
  'PENDING_PTO': 'Pending PTO',
  'PTO_DUE': '10% Due (PTO)',
  'COMPLETE': 'Complete',
  // Legacy
  'Intake': '60% Due (Sale)',
  '70% Due': '60% Due (Sale)',
  '20% Due': '30% Due (Ready for Install)',
  '10% Due': '10% Due (PTO)',
};

export function normalizeFundingMilestone(raw: string | null, financeType?: string | null): string {
  if (!raw) return financeType === 'cash' ? '60% Due (Sale)' : (financeType === 'enfin' ? 'Submit Contract' : 'Intake');
  
  // Pick the right map based on finance type
  const map = financeType === 'enfin' ? ENFIN_MILESTONE_MAP 
            : financeType === 'cash' ? CASH_MILESTONE_MAP 
            : LIGHTREACH_MILESTONE_MAP;
  
  // Direct match
  if (map[raw]) return map[raw];
  
  // Case-insensitive match
  const lower = raw.toLowerCase();
  for (const [key, val] of Object.entries(map)) {
    if (key.toLowerCase() === lower) return val;
  }
  
  // Already a display label
  return raw;
}

/**
 * Map a funding milestone (raw DB value) to a workflow status key
 * for progress calculation.
 */
export function mapFundingMilestoneToKey(raw: string | null, track: FundingTrack): string {
  if (!raw) return track === 'lightreach' ? 'SUBMIT_FOR_NTP' : 'SUBMIT_CONTRACT';
  // Check if it's already a valid key
  const statuses = getFundingStatuses(track);
  if (statuses[raw]) return raw;
  // Reverse-map from display label
  for (const [key, def] of Object.entries(statuses)) {
    if (def.label === raw || def.label.toLowerCase() === raw.toLowerCase()) return key;
  }
  // Map via the normalization table then reverse-map
  const normalized = normalizeFundingMilestone(raw, track);
  for (const [key, def] of Object.entries(statuses)) {
    if (def.label === normalized) return key;
  }
  // Legacy values that map across tracks
  const legacyKeyMap: Record<string, Record<string, string>> = {
    lightreach: {
      'READY FOR M2': 'SUBMIT_INSTALL_PACKAGE',
      'READY FOR M3': 'SUBMIT_ACTIVATION_PACKAGE',
      'M2 SUBMITTED': 'INSTALL_PACKAGE_SUBMITTED',
      'conditionallyApproved': 'NTP_SUBMITTED',
      'rejected': 'NTP_REJECTED',
      'Intake': 'SUBMIT_FOR_NTP',
    },
    enfin: {
      'READY FOR M1': 'READY_FOR_M1',
      'READY FOR M2': 'READY_FOR_M2',
      'READY FOR M3': 'READY_FOR_M3',
      'M1 SUBMITTED': 'M1_SUBMITTED',
      'M2 SUBMITTED': 'M2_SUBMITTED',
      'M3 SUBMITTED': 'M3_SUBMITTED',
      'M3 COMPLETED': 'COMPLETE',
      'M3 COMPLETE': 'COMPLETE',
      'Intake': 'SUBMIT_CONTRACT',
    },
  };
  const trackMap = legacyKeyMap[track] || {};
  if (trackMap[raw]) return trackMap[raw];
  // Default
  return track === 'lightreach' ? 'SUBMIT_FOR_NTP' : 'SUBMIT_CONTRACT';
}
