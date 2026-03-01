import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Phone, Mail, Clock, Globe, User } from "lucide-react";

interface AHJRecord {
  id: string;
  city: string;
  county: string;
  state: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  average_permit_days: number | null;
  compliance_status: string | null;
  ahj_name?: string | null;
  ahj_type?: string | null;
  portal?: string | null;
  contact_department?: string | null;
  contact_extension?: string | null;
  biz_lic_required?: string | null;
  active_biz_lic?: string | null;
  biz_lic_exp_date?: string | null;
  contractor_lic_required?: string | null;
  active_contractor_lic?: string | null;
  contractor_lic_exp_date?: string | null;
  building_permit_required?: string | null;
  electrical_permit_required?: string | null;
  other_permit_requirements?: string | null;
  ibc?: string | null;
  nec?: string | null;
  structural_stamp?: string | null;
  electrical_stamp?: string | null;
  plan_set_requirements?: string | null;
  site_map_placard?: string | null;
  inspection_contact?: string | null;
  inspection_attendees?: string | null;
  rough_inspection?: string | null;
  final_inspection?: string | null;
  timeline?: string | null;
  // legacy
  inspection_requirements?: string | null;
  licensing_rules?: string | null;
  notes?: string | null;
}

interface AHJDetailPanelProps {
  ahj: AHJRecord | null;
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between items-start gap-4 py-1.5 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value || '—'}</span>
    </div>
  );
}

export function AHJDetailPanel({ ahj }: AHJDetailPanelProps) {
  if (!ahj) {
    return (
      <Card className="lg:col-span-2">
        <CardContent className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Select a city from the list to view details</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const portalUrl = ahj.portal && ahj.portal !== 'http://Yes' && ahj.portal.startsWith('http') ? ahj.portal : null;

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">{ahj.city}</CardTitle>
            <CardDescription className="mt-1">
              {ahj.ahj_type || ahj.county} · {ahj.state}
            </CardDescription>
          </div>
          <Badge className={getComplianceColor(ahj.compliance_status)}>
            {ahj.compliance_status || 'unknown'}
          </Badge>
        </div>
        {portalUrl && (
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline mt-1"
          >
            <Globe className="w-3.5 h-3.5" />
            Portal
          </a>
        )}
        {ahj.portal && !portalUrl && ahj.portal !== 'http://Yes' && (
          <p className="text-sm text-muted-foreground mt-1">Portal: {ahj.portal}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Card 1: Contact Info */}
        <div className="rounded-lg border bg-card p-4 space-y-1">
          <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
            <User className="w-4 h-4 text-muted-foreground" />
            Contact Info
          </h4>
          <DetailRow label="Department" value={ahj.contact_department} />
          <DetailRow label="Name" value={ahj.contact_name} />
          <DetailRow label="Phone" value={ahj.contact_phone} />
          <DetailRow label="Extension" value={ahj.contact_extension} />
          <DetailRow label="Email" value={ahj.contact_email} />
        </div>

        {/* Card 2: Licensing */}
        <div className="rounded-lg border bg-card p-4 space-y-1">
          <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            Licensing
          </h4>
          <DetailRow label="Business License Required" value={ahj.biz_lic_required} />
          <DetailRow label="Active Business License" value={ahj.active_biz_lic} />
          <DetailRow label="Business License Exp. Date" value={ahj.biz_lic_exp_date} />
          <DetailRow label="Contractors License Required" value={ahj.contractor_lic_required} />
          <DetailRow label="Active Contractors License" value={ahj.active_contractor_lic} />
          <DetailRow label="Contractors License Exp. Date" value={ahj.contractor_lic_exp_date} />
        </div>

        {/* Card 3: Permits & Plans */}
        <div className="rounded-lg border bg-card p-4 space-y-1">
          <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            Permits & Plans
          </h4>
          <DetailRow label="Average Permit Timeline" value={ahj.timeline || (ahj.average_permit_days ? `${ahj.average_permit_days} days` : null)} />
          <DetailRow label="Building Permit Required" value={ahj.building_permit_required} />
          <DetailRow label="Electrical/Solar Permit Required" value={ahj.electrical_permit_required} />
          <DetailRow label="Other Permit Requirements" value={ahj.other_permit_requirements} />
          <div className="border-t border-border/50 my-2" />
          <DetailRow label="IBC" value={ahj.ibc} />
          <DetailRow label="NEC" value={ahj.nec} />
          <DetailRow label="Structural Stamp Required" value={ahj.structural_stamp} />
          <DetailRow label="Electrical Stamp Required" value={ahj.electrical_stamp} />
          <DetailRow label="Plan Set Requirements" value={ahj.plan_set_requirements} />
          <DetailRow label="Site Map Placard Required" value={ahj.site_map_placard} />
        </div>

        {/* Card 4: Inspections */}
        <div className="rounded-lg border bg-card p-4 space-y-1">
          <h4 className="font-semibold text-sm flex items-center gap-2 mb-2">
            <Phone className="w-4 h-4 text-muted-foreground" />
            Inspections
          </h4>
          <DetailRow label="Inspection Contact" value={ahj.inspection_contact} />
          <DetailRow label="Inspection Attendee Required" value={ahj.inspection_attendees} />
          <DetailRow label="Rough Inspection Required" value={ahj.rough_inspection} />
          <DetailRow label="Final Inspection Required" value={ahj.final_inspection} />
        </div>
      </CardContent>
    </Card>
  );
}

function getComplianceColor(status: string | null) {
  switch (status) {
    case 'compliant': return 'bg-green-500/20 text-green-500';
    case 'pending': return 'bg-yellow-500/20 text-yellow-500';
    case 'issue': return 'bg-destructive/20 text-destructive';
    default: return 'bg-muted text-muted-foreground';
  }
}
