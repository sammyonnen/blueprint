import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Users } from "lucide-react";

interface MentionUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

interface MentionDepartment {
  key: string;
  label: string;
}

const DEPARTMENTS: MentionDepartment[] = [
  { key: "customer_service", label: "CX" },
  { key: "field_ops", label: "Field Ops" },
  { key: "permitting", label: "Permitting" },
  { key: "funding", label: "Funding" },
  { key: "accounting", label: "Accounting" },
  { key: "admin", label: "Admin" },
];

interface MentionTextareaProps {
  value: string;
  onChange: (value: string) => void;
  users: MentionUser[];
  placeholder?: string;
  className?: string;
  id?: string;
  onMentionDepartment?: (departmentKey: string) => void;
}

type SuggestionItem =
  | { type: "user"; user: MentionUser }
  | { type: "department"; department: MentionDepartment };

export function MentionTextarea({
  value,
  onChange,
  users,
  placeholder,
  className,
  id,
  onMentionDepartment,
}: MentionTextareaProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionFilter, setSuggestionFilter] = useState("");
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const filteredItems: SuggestionItem[] = (() => {
    const q = suggestionFilter.toLowerCase();
    const deptMatches: SuggestionItem[] = DEPARTMENTS.filter(
      (d) => d.label.toLowerCase().includes(q) || d.key.toLowerCase().includes(q)
    ).map((d) => ({ type: "department" as const, department: d }));

    const userMatches: SuggestionItem[] = users
      .filter((u) => {
        const name = `${u.first_name || ""} ${u.last_name || ""}`.trim().toLowerCase();
        const email = (u.email || "").toLowerCase();
        return name.includes(q) || email.includes(q);
      })
      .slice(0, 6)
      .map((u) => ({ type: "user" as const, user: u }));

    return [...deptMatches, ...userMatches].slice(0, 10);
  })();

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      const cursor = e.target.selectionStart || 0;
      onChange(val);

      const textBefore = val.slice(0, cursor);
      const atIndex = textBefore.lastIndexOf("@");

      if (atIndex !== -1) {
        const charBeforeAt = atIndex > 0 ? textBefore[atIndex - 1] : " ";
        const textAfterAt = textBefore.slice(atIndex + 1);
        if ((charBeforeAt === " " || charBeforeAt === "\n" || atIndex === 0) && !/\n/.test(textAfterAt)) {
          setMentionStart(atIndex);
          setSuggestionFilter(textAfterAt);
          setShowSuggestions(true);
          setSelectedIndex(0);
          return;
        }
      }

      setShowSuggestions(false);
      setMentionStart(null);
    },
    [onChange]
  );

  const insertMention = useCallback(
    (item: SuggestionItem) => {
      if (mentionStart === null) return;
      let displayName: string;

      if (item.type === "department") {
        displayName = item.department.label;
        onMentionDepartment?.(item.department.key);
      } else {
        displayName = `${item.user.first_name || ""} ${item.user.last_name || ""}`.trim() || item.user.email;
      }

      const before = value.slice(0, mentionStart);
      const cursor = textareaRef.current?.selectionStart || value.length;
      const after = value.slice(cursor);
      const newValue = `${before}@${displayName} ${after}`;
      onChange(newValue);
      setShowSuggestions(false);
      setMentionStart(null);

      setTimeout(() => {
        const pos = before.length + displayName.length + 2;
        textareaRef.current?.setSelectionRange(pos, pos);
        textareaRef.current?.focus();
      }, 0);
    },
    [mentionStart, value, onChange, onMentionDepartment]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!showSuggestions || filteredItems.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % filteredItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + filteredItems.length) % filteredItems.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(filteredItems[selectedIndex]);
      } else if (e.key === "Escape") {
        setShowSuggestions(false);
      }
    },
    [showSuggestions, filteredItems, selectedIndex, insertMention]
  );

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        popupRef.current &&
        !popupRef.current.contains(e.target as Node) &&
        textareaRef.current &&
        !textareaRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" style={{ overflow: 'visible' }}>
      <Textarea
        ref={textareaRef}
        id={id}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={cn("min-h-[60px] text-sm", className)}
      />
      {showSuggestions && filteredItems.length > 0 && (
        <div
          ref={popupRef}
          className="absolute z-[9999] top-full mt-1 left-0 w-full max-h-48 overflow-y-auto rounded-md border bg-popover shadow-lg"
          style={{ position: 'absolute' }}
        >
          {filteredItems.map((item, i) => {
            if (item.type === "department") {
              return (
                <button
                  key={`dept-${item.department.key}`}
                  type="button"
                  className={cn(
                    "w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center gap-2",
                    i === selectedIndex && "bg-accent"
                  )}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(item);
                  }}
                >
                  <Users className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <span className="font-medium">@{item.department.label}</span>
                  <span className="text-xs text-muted-foreground ml-auto">Department</span>
                </button>
              );
            }

            const name = `${item.user.first_name || ""} ${item.user.last_name || ""}`.trim();
            return (
              <button
                key={item.user.id}
                type="button"
                className={cn(
                  "w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between",
                  i === selectedIndex && "bg-accent"
                )}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(item);
                }}
              >
                <span className="font-medium truncate">{name || item.user.email}</span>
                {name && (
                  <span className="text-xs text-muted-foreground ml-2 truncate">
                    {item.user.email}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
