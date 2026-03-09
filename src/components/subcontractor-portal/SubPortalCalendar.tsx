import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays } from "lucide-react";

interface SubPortalCalendarProps {
  subcontractorCompanyId: string;
  userEmail?: string;
}

export function SubPortalCalendar({ subcontractorCompanyId, userEmail }: SubPortalCalendarProps) {
  const calendarEmail = userEmail || '';
  const encodedEmail = encodeURIComponent(calendarEmail);
  const calendarSrc = calendarEmail
    ? `https://calendar.google.com/calendar/embed?src=${encodedEmail}&ctz=America/Chicago&mode=WEEK`
    : '';

  if (!calendarEmail) {
    return (
      <div className="p-4 md:p-6 space-y-4">
        <h2 className="text-xl md:text-2xl font-bold text-foreground">Calendar</h2>
        <Card>
          <CardContent className="p-8 text-center">
            <CalendarDays className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">
              No email address associated with your account. Please contact administration.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Calendar</h2>
      <Card>
        <CardContent className="p-0 overflow-hidden rounded-b-lg">
          <iframe
            src={calendarSrc}
            className="w-full border-0"
            style={{ minHeight: '600px', height: 'calc(100vh - 220px)' }}
            title="Google Calendar"
          />
        </CardContent>
      </Card>
    </div>
  );
}
