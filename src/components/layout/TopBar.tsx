import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Search, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GlobalCustomerSearch } from "./GlobalCustomerSearch";
import { NotificationPanel } from "./NotificationPanel";
import { useAuth } from "@/hooks/useAuth";
import { OnboardingNotificationBell } from "@/components/shared/OnboardingNotificationBell";

interface TopBarProps {
  title?: string;
}

export function TopBar({ title }: TopBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const navigate = useNavigate();
  const { profile, signOut } = useAuth();

  const displayName = profile
    ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() || profile.email
    : "User";

  return (
    <>
      <header className="hidden lg:flex h-16 border-b border-border bg-card items-center justify-between px-6">
        <div className="flex items-center gap-4">
          {title && <h2 className="text-lg font-semibold text-foreground">{title}</h2>}
        </div>

        <div className="flex items-center gap-4">
          {/* Search */}
          <div className="relative cursor-pointer" onClick={() => setSearchOpen(true)}>
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search customers..."
              className="w-64 pl-9 bg-muted border-border cursor-pointer"
              readOnly
            />
          </div>

          {/* Onboarding Notifications */}
          <OnboardingNotificationBell />

          {/* Notifications */}
          <Button variant="ghost" size="icon" className="relative" onClick={() => setNotifOpen(true)}>
            <Bell className="w-5 h-5" />
          </Button>

          {/* User Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-valoa-teal to-valoa-mint flex items-center justify-center">
                  <User className="w-4 h-4 text-primary-foreground" />
                </div>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div>
                  <p className="font-medium">{displayName}</p>
                  <p className="text-xs text-muted-foreground">{profile?.email}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate("/notification-settings")}>
                Notification Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => signOut()}>
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <GlobalCustomerSearch open={searchOpen} onOpenChange={setSearchOpen} />
      <NotificationPanel open={notifOpen} onOpenChange={setNotifOpen} />
    </>
  );
}
