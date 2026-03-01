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
}

interface GlobalCustomerSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalCustomerSearch({ open, onOpenChange }: GlobalCustomerSearchProps) {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (open && !loaded) {
      supabase
        .from("customers")
        .select("id, first_name, last_name, address")
        .order("last_name")
        .limit(1000)
        .then(({ data }) => {
          setCustomers(data || []);
          setLoaded(true);
        });
    }
  }, [open, loaded]);

  const filtered = useMemo(() => {
    if (!search) return customers.slice(0, 50);
    const q = search.toLowerCase();
    return customers
      .filter(
        (c) =>
          c.first_name.toLowerCase().includes(q) ||
          c.last_name.toLowerCase().includes(q) ||
          c.address.toLowerCase().includes(q)
      )
      .slice(0, 50);
  }, [customers, search]);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search customers by name or address..."
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>No customers found.</CommandEmpty>
        <CommandGroup heading="Customers">
          {filtered.map((c) => (
            <CommandItem
              key={c.id}
              value={c.id}
              onSelect={() => {
                onOpenChange(false);
                setSearch("");
                navigate(`/customers/${c.id}`);
              }}
            >
              <Search className="mr-2 h-4 w-4 text-muted-foreground" />
              <span>
                {c.first_name} {c.last_name} — {c.address}
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
