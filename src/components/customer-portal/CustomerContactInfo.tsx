import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Phone, Mail, Clock, Building, CreditCard } from "lucide-react";

interface CustomerContactInfoProps {
  lender: string | null;
}

export function CustomerContactInfo({ lender }: CustomerContactInfoProps) {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground mb-1">Contact Information</h2>
        <p className="text-muted-foreground">Reach out to us anytime — we're here to help.</p>
      </div>

      {/* Valoa Contact */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="w-5 h-5 text-valoa-gold" />
            Valoa Solar
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <a 
            href="mailto:support@valoasolar.com" 
            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Mail className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Email Support</p>
              <p className="text-sm text-muted-foreground">support@valoasolar.com</p>
            </div>
          </a>

          <a 
            href="tel:+18002345678" 
            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
          >
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Phone className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Phone</p>
              <p className="text-sm text-muted-foreground">1-800-VALOA</p>
            </div>
          </a>

          <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary/50">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-semibold text-foreground">Office Hours</p>
              <p className="text-sm text-muted-foreground">Monday – Friday, 8:00 AM – 6:00 PM CT</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Finance Partner */}
      {lender && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              Finance Partner
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-3 rounded-lg bg-secondary/50">
              <p className="font-semibold text-foreground">{lender}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Contact your lender for billing questions only.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              For all project-related questions, please contact Valoa directly.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
