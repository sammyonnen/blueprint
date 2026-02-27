// Subcontractor rate matching utilities

export interface SubcontractorRates {
  main_rates?: {
    ppw?: number;
    ppp?: number;
  };
  batteries?: Record<string, number | null>;
  electrical_upgrades?: Record<string, number>;
  site_adders?: Record<string, number>;
  travel?: Record<string, number>;
  other?: Record<string, number>;
}

export interface MatchedAdder {
  adderName: string;
  matchedRate: string | null;
  amount: number;
  rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft' | 'none';
  rateCategory: string;
}

// Adder name mappings to subcontractor rate keys
const ADDER_MAPPINGS: Record<string, { category: string; key: string; rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft' }> = {
  // Battery mappings
  'q save 10': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'q save 5': { category: 'batteries', key: 'enphase_partial_backup', rateType: 'fixed' },
  'tesla powerwall': { category: 'batteries', key: 'tesla_full_backup', rateType: 'fixed' },
  'tesla powerwall 3': { category: 'batteries', key: 'tesla_full_backup', rateType: 'fixed' },
  'enphase battery': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'enphase iq battery': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'enphase: iq battery': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'iq battery': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'solaredge battery': { category: 'batteries', key: 'solaredge_full_backup', rateType: 'fixed' },
  // Contract often stores as "Battery (SolarEdge)" (order reversed)
  'battery (solaredge)': { category: 'batteries', key: 'solaredge_full_backup', rateType: 'fixed' },
  'battery (solar edge)': { category: 'batteries', key: 'solaredge_full_backup', rateType: 'fixed' },
  'battery solaredge': { category: 'batteries', key: 'solaredge_full_backup', rateType: 'fixed' },
  'battery backup': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'full battery backup': { category: 'batteries', key: 'enphase_full_backup', rateType: 'fixed' },
  'partial battery backup': { category: 'batteries', key: 'enphase_partial_backup', rateType: 'fixed' },
  'additional battery': { category: 'batteries', key: 'enphase_additional_battery', rateType: 'fixed' },
  'consumption only': { category: 'batteries', key: 'enphase_consumption_only', rateType: 'fixed' },
  
  // Electrical upgrade mappings
  'main service panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_220_225a', rateType: 'fixed' },
  'msp upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_220_225a', rateType: 'fixed' },
  'mpu upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_220_225a', rateType: 'fixed' },
  'panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_220_225a', rateType: 'fixed' },
  '200a panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_220_225a', rateType: 'fixed' },
  'sub panel': { category: 'electrical_upgrades', key: 'interior_sub_panel_100a', rateType: 'fixed' },
  '8 circuit sub panel': { category: 'electrical_upgrades', key: '8_circuit_sub_panel', rateType: 'fixed' },
  'breaker de-rate': { category: 'electrical_upgrades', key: 'breaker_de_rate', rateType: 'fixed' },
  'breaker derate': { category: 'electrical_upgrades', key: 'breaker_de_rate', rateType: 'fixed' },
  'production meter': { category: 'electrical_upgrades', key: 'production_meter', rateType: 'fixed' },
  'ground mount': { category: 'electrical_upgrades', key: 'ground_mount_ppw', rateType: 'per_watt' },
  
  // Site adders
  'soft trenching': { category: 'site_adders', key: 'soft_trenching_per_ft', rateType: 'per_ft' },
  'hard trenching': { category: 'site_adders', key: 'hard_trenching_per_ft', rateType: 'per_ft' },
  'trenching': { category: 'site_adders', key: 'soft_trenching_per_ft', rateType: 'per_ft' },
  
  // Travel adders
  'travel adder': { category: 'travel', key: 'tier_1_75_124_miles', rateType: 'fixed' },
  'travel': { category: 'travel', key: 'tier_1_75_124_miles', rateType: 'fixed' },
  'travel tier 1': { category: 'travel', key: 'tier_1_75_124_miles', rateType: 'fixed' },
  'travel tier 2': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  'travel tier 3': { category: 'travel', key: 'tier_3_200_plus_miles', rateType: 'fixed' },
  
  // Other
  're-roof': { category: 'other', key: 're_set_ppw', rateType: 'per_watt' },
  'reroof': { category: 'other', key: 're_set_ppw', rateType: 'per_watt' },
  'roof reset': { category: 'other', key: 're_set_ppw', rateType: 'per_watt' },
  'detach reset': { category: 'other', key: 'detach_ppw', rateType: 'per_watt' },
  'detach & reset': { category: 'other', key: 'detach_ppw', rateType: 'per_watt' },
  'critter guard': { category: 'other', key: 'critter_guard_ppw', rateType: 'per_watt' },
  'skirt': { category: 'other', key: 'skirt_ppw', rateType: 'per_watt' },
  'h frame': { category: 'other', key: 'h_frame', rateType: 'fixed' },
  'dry run': { category: 'other', key: 'dry_run', rateType: 'fixed' },
  'small system': { category: 'other', key: 'small_system_5kw_or_less', rateType: 'fixed' },
};

// Adders that are NOT billable to subcontractors (internal costs)
const NON_BILLABLE_ADDERS = [
  'system monitoring',
  'pv active monitoring',
  'pv active monitoring-1year',
  'customer concierge fee',
  'physical survey',
  'amp home',
  'amp smart',
  'amp home - panel',
  'amp home - office',
  'amp smart - panel',
  'amp smart - office',
  'amp smart - tariff',
  'amp smart - inverter',
];

function normalizeAdderName(name: string | null | undefined): string {
  if (!name) return '';
  return name.toLowerCase().trim();
}

export function isAdderNonBillable(adderName: string | null | undefined): boolean {
  if (!adderName) return true; // Treat undefined/null as non-billable
  const normalized = normalizeAdderName(adderName);
  return NON_BILLABLE_ADDERS.some(nb => normalized.includes(normalizeAdderName(nb)));
}

// Internal alias for backwards compatibility
function isNonBillable(adderName: string | null | undefined): boolean {
  return isAdderNonBillable(adderName);
}

function findMatchingRate(
  adderName: string, 
  rates: SubcontractorRates
): { category: string; key: string; rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft'; rate: number } | null {
  const normalized = normalizeAdderName(adderName);
  
  // First check exact mappings
  for (const [pattern, mapping] of Object.entries(ADDER_MAPPINGS)) {
    if (normalized.includes(pattern)) {
      const categoryRates = rates[mapping.category as keyof SubcontractorRates];
      if (categoryRates && typeof categoryRates === 'object') {
        const rate = (categoryRates as Record<string, number | null>)[mapping.key];
        if (rate !== null && rate !== undefined) {
          return { ...mapping, rate };
        }
      }
    }
  }
  
  return null;
}

// Get extra input requirements for adders
export function getAdderExtraInputType(adderName: string): { type: 'feet' | 'miles' | 'quantity' | null; label: string } {
  const normalized = normalizeAdderName(adderName);
  
  // Trenching requires feet
  if (normalized.includes('trench')) {
    return { type: 'feet', label: 'Feet' };
  }
  
  // Travel requires miles to determine tier
  if (normalized.includes('travel')) {
    return { type: 'miles', label: 'Miles' };
  }
  
  // Additional batteries may need quantity
  if (normalized.includes('additional battery') || normalized.includes('extra battery')) {
    return { type: 'quantity', label: 'Qty' };
  }
  
  return { type: null, label: '' };
}

// Get travel tier based on miles
export function getTravelTier(miles: number): 'tier_1_75_124_miles' | 'tier_2_125_199_miles' | 'tier_3_200_plus_miles' | null {
  if (miles >= 200) return 'tier_3_200_plus_miles';
  if (miles >= 125) return 'tier_2_125_199_miles';
  if (miles >= 75) return 'tier_1_75_124_miles';
  return null;
}

export function calculateSubcontractorPayment(
  projectAdders: string[],
  subcontractorRates: SubcontractorRates,
  panelCount: number,
  systemSizeKw: number,
  extraInputs?: Record<string, number>
): { mainRate: number; matchedAdders: MatchedAdder[]; total: number } {
  const systemSizeWatts = systemSizeKw * 1000;
  
  // Calculate main rate (using PPP - price per panel as SSP default)
  const ppp = subcontractorRates.main_rates?.ppp || 0;
  const ppw = subcontractorRates.main_rates?.ppw || 0;
  
  // SSP defaults to PPP (price per panel)
  let mainRate = ppp * panelCount;
  
  // If PPP calculation is 0 but PPW exists, use PPW
  if (mainRate === 0 && ppw > 0) {
    mainRate = ppw * systemSizeWatts;
  }
  
  const matchedAdders: MatchedAdder[] = [];
  let addersTotal = 0;
  
  for (const adderName of projectAdders) {
    // Skip non-billable adders
    if (isNonBillable(adderName)) {
      matchedAdders.push({
        adderName,
        matchedRate: null,
        amount: 0,
        rateType: 'none',
        rateCategory: 'Non-billable'
      });
      continue;
    }
    
    const match = findMatchingRate(adderName, subcontractorRates);
    const extraInput = extraInputs?.[adderName];
    
    if (match) {
      let amount = 0;
      
      switch (match.rateType) {
        case 'fixed':
          amount = match.rate;
          break;
        case 'per_panel':
          amount = match.rate * panelCount;
          break;
        case 'per_watt':
          amount = match.rate * systemSizeWatts;
          break;
        case 'per_ft':
          // Use extra input for feet if provided, otherwise default to 50
          const feet = extraInput || 50;
          amount = match.rate * feet;
          break;
      }
      
      matchedAdders.push({
        adderName,
        matchedRate: match.key.replace(/_/g, ' '),
        amount,
        rateType: match.rateType,
        rateCategory: match.category
      });
      addersTotal += amount;
    } else {
      // Unmatched adder - flag for review
      matchedAdders.push({
        adderName,
        matchedRate: null,
        amount: 0,
        rateType: 'none',
        rateCategory: 'Unmatched'
      });
    }
  }
  
  return {
    mainRate,
    matchedAdders,
    total: mainRate + addersTotal
  };
}

export function formatRateType(rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft' | 'none'): string {
  switch (rateType) {
    case 'fixed': return 'flat';
    case 'per_panel': return '/panel';
    case 'per_watt': return '/W';
    case 'per_ft': return '/ft';
    default: return '';
  }
}
