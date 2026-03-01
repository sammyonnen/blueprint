import { MainLayout } from "@/components/layout/MainLayout";
import { useAuth } from "@/hooks/useAuth";
import { MyTasksCard } from "@/components/dashboard/MyTasksCard";
import { MentionsCard } from "@/components/dashboard/MentionsCard";
import { UpcomingEventsCard } from "@/components/dashboard/UpcomingEventsCard";
import { StatsCard } from "@/components/dashboard/StatsCard";

export default function Dashboard() {
  const { profile } = useAuth();

  const greeting = profile?.first_name ? `Welcome, ${profile.first_name}` : "Welcome to Blueprint";

  return (
    <MainLayout title="Dashboard">
      <div className="mb-6">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
          {greeting}
        </h1>
        <p className="text-muted-foreground mt-1">Your daily overview</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MyTasksCard />
        <MentionsCard />
        <UpcomingEventsCard />
        <StatsCard />
      </div>
    </MainLayout>
  );
}
