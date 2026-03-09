import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";

const CALENDARS = [
  { id: "c_efb226d83139f9d65717a1eb53a236709ca7f84ab93189e6358c35d2d2fda318@group.calendar.google.com", color: "%238E24AA" }, // Grape (Purple)
  { id: "c_24c8c7b6165a45cf126e1d8006bfbad17d7a7b7ae37494f72b38d9d48f5d9c63@group.calendar.google.com", color: "%23E67C73" }, // Pumpkin (Orange)
  { id: "c_9353aedd955b67ea3253712de3b4ba574fddf98d949550ce559dfa7093c00ed7@group.calendar.google.com", color: "%23E4C441" }, // Citron (Yellow)
  { id: "c_c576d0b8d824c07c2e4cf4abfeb9780bf7118dec7695285716af8ad71b8bbe14@group.calendar.google.com", color: "%230B8043" }, // Eucalyptus (Green)
];

export default function CalendarPage() {
  const { profile } = useAuth();
  const userEmail = profile?.email || '';

  const srcParams = CALENDARS.map(c => `src=${encodeURIComponent(c.id)}&color=${c.color}`).join("&");
  const userParam = userEmail ? `&src=${encodeURIComponent(userEmail)}&color=%234285F4` : '';
  const calendarSrc = `https://calendar.google.com/calendar/embed?${srcParams}${userParam}&ctz=America/Chicago&mode=WEEK&showTitle=0&showNav=1&showDate=1&showPrint=0&showTabs=1&showCalendars=1`;

  return (
    <MainLayout title="Calendar">
      <Card>
        <CardContent className="p-0 overflow-hidden rounded-lg">
          <iframe
            src={calendarSrc}
            className="w-full border-0"
            style={{ minHeight: "700px", height: "calc(100vh - 160px)" }}
            title="Company Calendar"
          />
        </CardContent>
      </Card>
    </MainLayout>
  );
}
