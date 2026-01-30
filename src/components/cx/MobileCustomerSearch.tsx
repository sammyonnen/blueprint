import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Search, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  phone: string | null;
}

interface MobileCustomerSearchProps {
  customers: Customer[];
  onSelectCustomer: (customer: Customer) => void;
}

export function MobileCustomerSearch({ customers, onSelectCustomer }: MobileCustomerSearchProps) {
  const [search, setSearch] = useState("");

  const filteredCustomers = customers.filter(c => {
    const searchLower = search.toLowerCase();
    return (
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(searchLower) ||
      c.address.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search customers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>
      
      <div className="space-y-1 max-h-[400px] overflow-y-auto">
        {filteredCustomers.slice(0, 50).map((customer) => (
          <button
            key={customer.id}
            onClick={() => onSelectCustomer(customer)}
            className="w-full text-left px-4 py-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors flex items-center justify-between"
          >
            <div className="min-w-0 flex-1">
              <Link
                to={`/customers/${customer.id}`}
                className="font-medium text-sm text-valoa-teal hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {customer.first_name} {customer.last_name}
              </Link>
              <p className="text-xs text-muted-foreground truncate">{customer.address}</p>
            </div>
            <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0 ml-2" />
          </button>
        ))}
        {filteredCustomers.length === 0 && (
          <p className="text-center text-muted-foreground py-8">No customers found</p>
        )}
        {filteredCustomers.length > 50 && (
          <p className="text-center text-muted-foreground text-sm py-2">
            Showing first 50 of {filteredCustomers.length} results
          </p>
        )}
      </div>
    </div>
  );
}
