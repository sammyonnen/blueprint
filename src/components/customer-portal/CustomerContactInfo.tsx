import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Mail, Clock, Building, CreditCard } from "lucide-react";

interface CustomerContactInfoProps {
  lender: string | null;
}

function getFinancePartnerInfo(lender: string | null) {
  if (!lender) return null;

  const lenderLower = lender.toLowerCase();

  if (lenderLower.includes('lightreach')) {
    return {
      name: 'Lightreach (Palmetto)',
      email: 'help@palmetto.com',
      phone: '(855) 339-1831',
      phoneHref: 'tel:+18553391831',
    };
  }

  if (lenderLower.includes('enfin')) {
    return {
      name: lender,
      email: 'support@enfin.com',
      phone: '(833) 586-3677',
      phoneHref: 'tel:+18335863677',
    };
  }

  // Anything else
  return {
    name: lender,
    email: null,
    phone: null,
    phoneHref: null,
    fallbackMessage: 'See your financial contract for further details.',
  };
}

export function CustomerContactInfo({ lender }: CustomerContactInfoProps) {
  const financePartner = getFinancePartnerInfo(lender);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-full overflow-hidden">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">Contact Information</h2>
        <p className="text-sm text-muted-foreground">Reach out to us anytime — we're here to help.</p>
      </div>

      {/* Valoa Contact */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="w-5 h-5 text-valoa-gold flex-shrink-0" />
            Valoa
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <a 
            href="mailto:support@valoasolar.com" 
            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Mail className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Email Support</p>
              <p className="text-sm text-muted-foreground break-all">support@valoasolar.com</p>
            </div>
          </a>

          <a 
            href="tel:+18168970991" 
            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Phone className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Phone</p>
              <p className="text-sm text-muted-foreground">(816) 897-0991</p>
            </div>
          </a>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-foreground">Office Hours</p>
              <p className="text-sm text-muted-foreground">Monday – Friday, 8:00 AM – 5:00 PM CST</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Finance Partner */}
      {financePartner && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary flex-shrink-0" />
              Finance Partner
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="font-semibold text-foreground">{financePartner.name}</p>
            </div>

            {financePartner.email && (
              <a 
                href={`mailto:${financePartner.email}`}
                className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">Email</p>
                  <p className="text-sm text-muted-foreground break-all">{financePartner.email}</p>
                </div>
              </a>
            )}

            {financePartner.phone && (
              <a 
                href={financePartner.phoneHref!}
                className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">Phone</p>
                  <p className="text-sm text-muted-foreground">{financePartner.phone}</p>
                </div>
              </a>
            )}

            {(financePartner as any).fallbackMessage && (
              <p className="text-sm text-muted-foreground p-3">
                {(financePartner as any).fallbackMessage}
              </p>
            )}

            <p className="text-xs text-muted-foreground">
              For all project-related questions, please contact Valoa directly.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
