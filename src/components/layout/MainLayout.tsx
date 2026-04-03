import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";
import { TopBar } from "./TopBar";
import { useAuth } from "@/hooks/useAuth";

interface MainLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function MainLayout({ children, title }: MainLayoutProps) {
  const { isImpersonating } = useAuth();
  return (
    <div className={`min-h-screen bg-background ${isImpersonating ? 'pt-10' : ''}`}>
      {/* Desktop Sidebar */}
      <Sidebar />
      
      {/* Mobile Navigation */}
      <MobileNav />
      
      {/* Main Content */}
      <main className="lg:ml-64 min-h-screen">
        <TopBar title={title} />
        <div className="p-4 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
