import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Battery, Zap, Wrench, Truck, Package, DollarSign } from "lucide-react";

export interface AdderRatesFormData {
  main_rates: { ppw: string; ppp: string; pricing_mode: 'ppw' | 'ppp' };
  batteries: Record<string, string>;
  electrical_upgrades: Record<string, string>;
  site_adders: Record<string, string>;
  travel: Record<string, string>;
  other: Record<string, string>;
}

export const DEFAULT_RATES: AdderRatesFormData = {
  main_rates: { ppw: '0.45', ppp: '150', pricing_mode: 'ppw' },
  batteries: {
    full_backup: '2500',
    partial_backup: '2500',
    additional_battery: '500',
  },
  electrical_upgrades: {
    mpu_upgrade_200_225a: '2500',
    mpu_upgrade_400a: '3000',
    full_service_upgrade: '3500',
    breaker_de_rate: '750',
    ground_mount_ppw: '0.10',
    meter_upgrade: '1500',
    ev_charger: '750',
  },
  site_adders: {
    trenching_soft_per_ft: '15',
    trenching_hard_per_ft: '20',
    trenching_over_250_per_ft: '20',
  },
  travel: {
    tier_2_125_199_miles: '500',
  },
  other: {
    site_survey: '200',
    small_system_5kw_or_less: '750',
    detach_pp: '100',
    re_set_pp: '100',
    roof_steep_ppw: '0.05',
    tile_ppw: '0.10',
  },
};

export const EMPTY_RATES_FORM: AdderRatesFormData = {
  main_rates: { ppw: '', ppp: '', pricing_mode: 'ppw' },
  batteries: {
    full_backup: '', partial_backup: '', additional_battery: '',
  },
  electrical_upgrades: {
    mpu_upgrade_200_225a: '', mpu_upgrade_400a: '', full_service_upgrade: '',
    breaker_de_rate: '', ground_mount_ppw: '', meter_upgrade: '', ev_charger: '',
  },
  site_adders: {
    trenching_soft_per_ft: '', trenching_hard_per_ft: '', trenching_over_250_per_ft: '',
  },
  travel: {
    tier_2_125_199_miles: '',
  },
  other: {
    site_survey: '', small_system_5kw_or_less: '',
    detach_pp: '', re_set_pp: '',
    roof_steep_ppw: '', tile_ppw: '',
  },
};

const LABEL_MAP: Record<string, string> = {
  ppw: 'Price Per Watt', ppp: 'Price Per Panel',
  full_backup: 'Full Backup', partial_backup: 'Partial Backup',
  additional_battery: 'Additional Battery',
  mpu_upgrade_200_225a: 'MPU Upgrade (200/225A)', mpu_upgrade_400a: 'MPU Upgrade (400A)',
  full_service_upgrade: 'Full Service Upgrade',
  breaker_de_rate: 'Breaker De-Rate',
  ground_mount_ppw: 'Ground Mount ($/W)', meter_upgrade: 'Meter Upgrade',
  ev_charger: 'EV Charger',
  trenching_soft_per_ft: 'Soft Trenching ($/ft)', trenching_hard_per_ft: 'Hard Trenching ($/ft)',
  trenching_over_250_per_ft: 'Trenching Over 250ft ($/ft)',
  tier_2_125_199_miles: 'Travel Tier 2 (125-199 mi)',
  site_survey: 'Site Survey', small_system_5kw_or_less: 'Small System (≤5kW)',
  detach_pp: 'Detach (per panel)', re_set_pp: 'Re-Set (per panel)',
  roof_steep_ppw: 'Roof Steep ($/W)', tile_ppw: 'Tile ($/W)',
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
      {Object.entries(fields).map(([key, val]) => {
        if (key === 'pricing_mode') return null;
        return (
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
        );
      })}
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
  const pricingMode = data.main_rates.pricing_mode || 'ppw';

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
            {key === 'main_rates' && (
              <div className="flex items-center gap-3 mb-3 p-2 rounded-md bg-muted/50">
                <Label className="text-xs text-muted-foreground">PPW</Label>
                <Switch
                  checked={pricingMode === 'ppp'}
                  onCheckedChange={(checked) => {
                    onChange({
                      ...data,
                      main_rates: { ...data.main_rates, pricing_mode: checked ? 'ppp' : 'ppw' }
                    });
                  }}
                />
                <Label className="text-xs text-muted-foreground">PPP</Label>
                <span className="text-xs font-medium text-primary ml-auto">
                  Active: {pricingMode === 'ppp' ? 'Price Per Panel' : 'Price Per Watt'}
                </span>
              </div>
            )}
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
    result.main_rates = { pricing_mode: form.main_rates.pricing_mode || 'ppw' };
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
    if (json.main_rates.pricing_mode) form.main_rates.pricing_mode = json.main_rates.pricing_mode;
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
