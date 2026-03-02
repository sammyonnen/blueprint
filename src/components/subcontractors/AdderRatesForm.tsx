import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Battery, Zap, Wrench, Truck, Package, DollarSign } from "lucide-react";

export interface AdderRatesFormData {
  main_rates: { ppw: string; ppp: string };
  batteries: Record<string, string>;
  electrical_upgrades: Record<string, string>;
  site_adders: Record<string, string>;
  travel: Record<string, string>;
  other: Record<string, string>;
}

export const EMPTY_RATES_FORM: AdderRatesFormData = {
  main_rates: { ppw: '', ppp: '' },
  batteries: {
    enphase_full_backup: '', enphase_partial_backup: '', enphase_consumption_only: '',
    enphase_additional_battery: '', solaredge_full_backup: '', solaredge_partial_backup: '',
    solaredge_consumption_only: '', solaredge_additional_battery: '',
    tesla_full_backup: '', tesla_partial_backup: '', tesla_additional_battery: '',
  },
  electrical_upgrades: {
    mpu_upgrade_220_225a: '', mpu_upgrade_400a: '', full_service_upgrade: '',
    interior_sub_panel_100a: '', '8_circuit_sub_panel': '', breaker_de_rate: '',
    ground_mount_ppw: '', production_meter: '', meter_upgrade: '',
    mpu_200a_relocation: '', ev_charger: '',
  },
  site_adders: {
    soft_trenching_per_ft: '', hard_trenching_per_ft: '',
    trenching_under_250_per_ft: '', trenching_over_250_per_ft: '',
  },
  travel: {
    tier_1_75_124_miles: '', tier_2_125_199_miles: '', tier_3_200_plus_miles: '',
  },
  other: {
    site_survey: '', small_system_5kw_or_less: '', dry_run: '', h_frame: '',
    critter_guard_ppw: '', skirt_ppw: '', detach_ppw: '', re_set_ppw: '',
    tile_ppw: '', roof_flat_ppw: '', roof_steep_ppw: '',
    roof_corrugated_metal_ppw: '', roof_standing_seam_metal_ppw: '',
    roof_3_plus_stories: '',
  },
};

const LABEL_MAP: Record<string, string> = {
  ppw: 'Price Per Watt', ppp: 'Price Per Panel',
  enphase_full_backup: 'Enphase Full Backup', enphase_partial_backup: 'Enphase Partial Backup',
  enphase_consumption_only: 'Enphase Consumption Only', enphase_additional_battery: 'Additional Enphase',
  solaredge_full_backup: 'SolarEdge Full Backup', solaredge_partial_backup: 'SolarEdge Partial Backup',
  solaredge_consumption_only: 'SolarEdge Consumption Only', solaredge_additional_battery: 'Additional SolarEdge',
  tesla_full_backup: 'Tesla Full Backup', tesla_partial_backup: 'Tesla Partial Backup',
  tesla_additional_battery: 'Additional Tesla',
  mpu_upgrade_220_225a: 'MPU Upgrade (200/225A)', mpu_upgrade_400a: 'MPU Upgrade (400A)',
  full_service_upgrade: 'Full Service Upgrade', interior_sub_panel_100a: 'Interior Sub-Panel 100A',
  '8_circuit_sub_panel': '8-Circuit Sub-Panel', breaker_de_rate: 'Breaker De-Rate',
  ground_mount_ppw: 'Ground Mount ($/W)', production_meter: 'Production Meter',
  meter_upgrade: 'Meter Upgrade', mpu_200a_relocation: 'MPU 200A Relocation',
  ev_charger: 'EV Charger',
  soft_trenching_per_ft: 'Soft Trenching ($/ft)', hard_trenching_per_ft: 'Hard Trenching ($/ft)',
  trenching_under_250_per_ft: 'Trenching Under 250ft ($/ft)', trenching_over_250_per_ft: 'Trenching Over 250ft ($/ft)',
  tier_1_75_124_miles: 'Tier 1 (75-124 mi)', tier_2_125_199_miles: 'Tier 2 (125-199 mi)',
  tier_3_200_plus_miles: 'Tier 3 (200+ mi)',
  site_survey: 'Site Survey', small_system_5kw_or_less: 'Small System (≤5kW)',
  dry_run: 'Dry Run', h_frame: 'H Frame',
  critter_guard_ppw: 'Critter Guard ($/W)', skirt_ppw: 'Skirt ($/W)',
  detach_ppw: 'Detach ($/W)', re_set_ppw: 'Re-Set ($/W)',
  tile_ppw: 'Tile ($/W)', roof_flat_ppw: 'Roof Flat ($/W)', roof_steep_ppw: 'Roof Steep ($/W)',
  roof_corrugated_metal_ppw: 'Corrugated Metal ($/W)', roof_standing_seam_metal_ppw: 'Standing Seam ($/W)',
  roof_3_plus_stories: 'Roof 3+ Stories',
};

interface AdderRatesFormProps {
  data: AdderRatesFormData;
  onChange: (data: AdderRatesFormData) => void;
}

function RateInputGrid({ category, fields, data, onChange }: {
  category: string;
  fields: Record<string, string>;
  data: AdderRatesFormData;
  onChange: (data: AdderRatesFormData) => void;
}) {
  const updateField = (key: string, value: string) => {
    if (category === 'main_rates') {
      onChange({ ...data, main_rates: { ...data.main_rates, [key]: value } });
    } else {
      const cat = category as keyof Omit<AdderRatesFormData, 'main_rates'>;
      onChange({ ...data, [cat]: { ...data[cat], [key]: value } });
    }
  };

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
      {Object.entries(fields).map(([key, val]) => (
        <div key={key} className="space-y-0.5">
          <Label className="text-xs text-muted-foreground">{LABEL_MAP[key] || key}</Label>
          <Input
            type="number"
            step="any"
            placeholder="—"
            className="h-8 text-sm"
            value={val}
            onChange={(e) => updateField(key, e.target.value)}
          />
        </div>
      ))}
    </div>
  );
}

const SECTIONS = [
  { key: 'main_rates', label: 'Main Rates', icon: DollarSign, color: 'text-valoa-orange' },
  { key: 'batteries', label: 'Batteries', icon: Battery, color: 'text-valoa-teal' },
  { key: 'electrical_upgrades', label: 'Electrical Upgrades', icon: Zap, color: 'text-valoa-gold' },
  { key: 'site_adders', label: 'Site Adders', icon: Wrench, color: 'text-valoa-mint' },
  { key: 'travel', label: 'Travel', icon: Truck, color: 'text-blue-400' },
  { key: 'other', label: 'Other Adders', icon: Package, color: 'text-purple-400' },
];

export function AdderRatesForm({ data, onChange }: AdderRatesFormProps) {
  return (
    <Accordion type="multiple" className="w-full">
      {SECTIONS.map(({ key, label, icon: Icon, color }) => (
        <AccordionItem key={key} value={key} className="border-b-0">
          <AccordionTrigger className="py-2 text-sm hover:no-underline">
            <div className="flex items-center gap-2">
              <Icon className={`w-4 h-4 ${color}`} />
              {label}
            </div>
          </AccordionTrigger>
          <AccordionContent className="pb-3">
            <RateInputGrid
              category={key}
              fields={key === 'main_rates' ? data.main_rates : (data as any)[key]}
              data={data}
              onChange={onChange}
            />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

// Convert form data to the JSON format stored in the database
export function ratesToJson(form: AdderRatesFormData): Record<string, any> {
  const result: Record<string, any> = {};

  const parseVal = (v: string) => {
    if (!v || v.trim() === '') return undefined;
    const n = parseFloat(v);
    return isNaN(n) ? undefined : n;
  };

  // Main rates
  const ppw = parseVal(form.main_rates.ppw);
  const ppp = parseVal(form.main_rates.ppp);
  if (ppw !== undefined || ppp !== undefined) {
    result.main_rates = {};
    if (ppw !== undefined) result.main_rates.ppw = ppw;
    if (ppp !== undefined) result.main_rates.ppp = ppp;
  }

  for (const cat of ['batteries', 'electrical_upgrades', 'site_adders', 'travel', 'other'] as const) {
    const entries = Object.entries(form[cat])
      .map(([k, v]) => [k, parseVal(v)] as const)
      .filter(([, v]) => v !== undefined);
    if (entries.length > 0) {
      result[cat] = Object.fromEntries(entries);
    }
  }

  return result;
}

// Convert stored JSON back to form data for editing
export function jsonToRatesForm(json: any): AdderRatesFormData {
  const form = JSON.parse(JSON.stringify(EMPTY_RATES_FORM)) as AdderRatesFormData;
  if (!json || typeof json !== 'object') return form;

  if (json.main_rates) {
    if (json.main_rates.ppw != null) form.main_rates.ppw = String(json.main_rates.ppw);
    if (json.main_rates.ppp != null) form.main_rates.ppp = String(json.main_rates.ppp);
  }

  for (const cat of ['batteries', 'electrical_upgrades', 'site_adders', 'travel', 'other'] as const) {
    if (json[cat] && typeof json[cat] === 'object') {
      for (const [k, v] of Object.entries(json[cat])) {
        if (v != null && k in form[cat]) {
          (form[cat] as Record<string, string>)[k] = String(v);
        }
      }
    }
  }

  return form;
}
