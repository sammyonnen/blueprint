import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  is_lead: boolean | null;
}

interface GlobalCustomerSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalCustomerSearch({ open, onOpenChange }: GlobalCustomerSearchProps) {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  // Fetch customers when search changes (server-side search to avoid 1000 row limit)
  useEffect(() => {
    if (!open) return;

    const fetchCustomers = async () => {
      setLoading(true);
      try {
        let query = supabase
          .from("customers")
          .select("id, first_name, last_name, address, city, is_lead")
          .order("last_name");

        if (search.trim()) {
          const q = search.trim();
          // Use ilike for server-side filtering across name, address, city
          query = query.or(
            `first_name.ilike.%${q}%,last_name.ilike.%${q}%,address.ilike.%${q}%,city.ilike.%${q}%`
          );
        }

        const { data } = await query.limit(50);
        setCustomers(data || []);
      } catch (err) {
        console.error("Search error:", err);
      } finally {
        setLoading(false);
      }
    };

    // Debounce search
    const timer = setTimeout(fetchCustomers, 200);
    return () => clearTimeout(timer);
  }, [open, search]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search all customers by name, address, or city..."
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>{loading ? "Searching..." : "No customers found."}</CommandEmpty>
        <CommandGroup heading="Customers">
          {customers.map((c) => (
            <CommandItem
              key={c.id}
              value={`${c.first_name} ${c.last_name} ${c.address}`}
              onSelect={() => {
                onOpenChange(false);
                setSearch("");
                navigate(`/customers/${c.id}`);
              }}
            >
              <Search className="mr-2 h-4 w-4 text-muted-foreground" />
              <span className="flex-1">
                {c.first_name} {c.last_name} — {c.address}
                {c.city ? `, ${c.city}` : ""}
              </span>
              {c.is_lead && (
                <span className="text-xs text-muted-foreground ml-2">Lead</span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
