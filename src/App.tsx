import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Sales from "./pages/Sales";
import Installs from "./pages/Installs";
import Permitting from "./pages/Permitting";
import Funding from "./pages/Funding";
import CustomerService from "./pages/CustomerService";
import ComingSoon from "./pages/ComingSoon";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter>
      <div className="dark">
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/sales" element={<Sales />} />
            <Route path="/installs" element={<Installs />} />
            <Route path="/permitting" element={<Permitting />} />
            <Route path="/funding" element={<Funding />} />
            <Route path="/customer-service" element={<CustomerService />} />
            <Route path="/subcontractors" element={<ComingSoon department="Subcontractors" />} />
            <Route path="/admin" element={<ComingSoon department="Admin" />} />
            <Route path="/projects/:id" element={<ComingSoon department="Project Detail" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </TooltipProvider>
      </div>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
