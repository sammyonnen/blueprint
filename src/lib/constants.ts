// Shared constants across the application

// Standard markets available across all sales operations
export const MARKETS = [
  'Kansas City',
  'Wichita',
  'Illinois'
] as const;

export type Market = typeof MARKETS[number];

// Utility status options for permitting page
export const UTILITY_STATUS_OPTIONS = [
  'Ready to Submit',
  'Submitted',
  'Rejected',
  'Approved',
  'Attention',
  'Pending Payment',
  'Scheduling Witness Test',
  'Construction'
] as const;

export type UtilityStatus = typeof UTILITY_STATUS_OPTIONS[number];
