// Subcontractor rate matching utilities

export interface SubcontractorRates {
  main_rates?: {
    ppw?: number;
    ppp?: number;
    pricing_mode?: 'ppw' | 'ppp';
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

// Adder name mappings to subcontractor rate keys (simplified: batteries unified)
const ADDER_MAPPINGS: Record<string, { category: string; key: string; rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft' }> = {
  // Battery mappings - all unified now
  'q save 10': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'q save 5': { category: 'batteries', key: 'partial_backup', rateType: 'fixed' },
  'tesla powerwall': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'tesla powerwall 3': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'enphase battery': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'enphase iq battery': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'enphase: iq battery': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'iq battery': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'solaredge battery': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'battery (solaredge)': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'battery (solar edge)': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'battery solaredge': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'battery backup': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'full battery backup': { category: 'batteries', key: 'full_backup', rateType: 'fixed' },
  'partial battery backup': { category: 'batteries', key: 'partial_backup', rateType: 'fixed' },
  'additional battery': { category: 'batteries', key: 'additional_battery', rateType: 'fixed' },
  'consumption only': { category: 'batteries', key: 'partial_backup', rateType: 'fixed' },
  
  // Electrical upgrade mappings
  'main service panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_200_225a', rateType: 'fixed' },
  'msp upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_200_225a', rateType: 'fixed' },
  'mpu upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_200_225a', rateType: 'fixed' },
  'panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_200_225a', rateType: 'fixed' },
  '200a panel upgrade': { category: 'electrical_upgrades', key: 'mpu_upgrade_200_225a', rateType: 'fixed' },
  'breaker de-rate': { category: 'electrical_upgrades', key: 'breaker_de_rate', rateType: 'fixed' },
  'breaker derate': { category: 'electrical_upgrades', key: 'breaker_de_rate', rateType: 'fixed' },
  'ground mount': { category: 'electrical_upgrades', key: 'ground_mount_ppw', rateType: 'per_watt' },
  'meter upgrade': { category: 'electrical_upgrades', key: 'meter_upgrade', rateType: 'fixed' },
  'ev charger': { category: 'electrical_upgrades', key: 'ev_charger', rateType: 'fixed' },
  'full service upgrade': { category: 'electrical_upgrades', key: 'full_service_upgrade', rateType: 'fixed' },
  
  // Site adders
  'soft trenching': { category: 'site_adders', key: 'trenching_soft_per_ft', rateType: 'per_ft' },
  'hard trenching': { category: 'site_adders', key: 'trenching_hard_per_ft', rateType: 'per_ft' },
  'trenching': { category: 'site_adders', key: 'trenching_soft_per_ft', rateType: 'per_ft' },
  
  // Travel adders
  'travel adder': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  'travel': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  'travel tier 1': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  'travel tier 2': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  'travel tier 3': { category: 'travel', key: 'tier_2_125_199_miles', rateType: 'fixed' },
  
  // Other
  're-roof': { category: 'other', key: 're_set_pp', rateType: 'per_panel' },
  'reroof': { category: 'other', key: 're_set_pp', rateType: 'per_panel' },
  'roof reset': { category: 'other', key: 're_set_pp', rateType: 'per_panel' },
  'detach reset': { category: 'other', key: 'detach_pp', rateType: 'per_panel' },
  'detach & reset': { category: 'other', key: 'detach_pp', rateType: 'per_panel' },
  'detach': { category: 'other', key: 'detach_pp', rateType: 'per_panel' },
  'h frame': { category: 'other', key: 'small_system_5kw_or_less', rateType: 'fixed' },
  'small system': { category: 'other', key: 'small_system_5kw_or_less', rateType: 'fixed' },
  'site survey': { category: 'other', key: 'site_survey', rateType: 'fixed' },
  'tile': { category: 'other', key: 'tile_ppw', rateType: 'per_watt' },
  'roof steep': { category: 'other', key: 'roof_steep_ppw', rateType: 'per_watt' },
  'steep roof': { category: 'other', key: 'roof_steep_ppw', rateType: 'per_watt' },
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
  if (!adderName) return true;
  const normalized = normalizeAdderName(adderName);
  return NON_BILLABLE_ADDERS.some(nb => normalized.includes(normalizeAdderName(nb)));
}

function isNonBillable(adderName: string | null | undefined): boolean {
  return isAdderNonBillable(adderName);
}

function findMatchingRate(
  adderName: string, 
  rates: SubcontractorRates
): { category: string; key: string; rateType: 'fixed' | 'per_panel' | 'per_watt' | 'per_ft'; rate: number } | null {
  const normalized = normalizeAdderName(adderName);
  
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

export function getAdderExtraInputType(adderName: string): { type: 'feet' | 'miles' | 'quantity' | null; label: string } {
  const normalized = normalizeAdderName(adderName);
  
  if (normalized.includes('trench')) {
    return { type: 'feet', label: 'Feet' };
  }
  
  if (normalized.includes('travel')) {
    return { type: 'miles', label: 'Miles' };
  }
  
  if (normalized.includes('additional battery') || normalized.includes('extra battery')) {
    return { type: 'quantity', label: 'Qty' };
  }
  
  return { type: null, label: '' };
}

export function getTravelTier(miles: number): 'tier_2_125_199_miles' | null {
  if (miles >= 125) return 'tier_2_125_199_miles';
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
  
  const pricingMode = subcontractorRates.main_rates?.pricing_mode || 'ppw';
  const ppp = subcontractorRates.main_rates?.ppp || 0;
  const ppw = subcontractorRates.main_rates?.ppw || 0;
  
  let mainRate: number;
  if (pricingMode === 'ppp') {
    // PPP mode: Price Per Panel × Panel Count
    mainRate = ppp * panelCount;
    // Fallback to PPW if PPP calc is 0
    if (mainRate === 0 && ppw > 0) {
      mainRate = ppw * systemSizeWatts;
    }
  } else {
    // PPW mode: Price Per Watt × System Size in Watts
    mainRate = ppw * systemSizeWatts;
    // Fallback to PPP if PPW calc is 0
    if (mainRate === 0 && ppp > 0) {
      mainRate = ppp * panelCount;
    }
  }
  
  const matchedAdders: MatchedAdder[] = [];
  let addersTotal = 0;
  
  for (const adderName of projectAdders) {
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
