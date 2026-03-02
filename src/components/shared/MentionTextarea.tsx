import { useState, useRef, useEffect, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface MentionUser {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

interface MentionTextareaProps {
  value: string;
  onChange: (value: string) => void;
  users: MentionUser[];
  placeholder?: string;
  className?: string;
  id?: string;
}

export function MentionTextarea({
  value,
  onChange,
  users,
  placeholder,
  className,
  id,
}: MentionTextareaProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionFilter, setSuggestionFilter] = useState("");
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const filteredUsers = users.filter((u) => {
    const name = `${u.first_name || ""} ${u.last_name || ""}`.trim().toLowerCase();
    const email = (u.email || "").toLowerCase();
    const q = suggestionFilter.toLowerCase();
    return name.includes(q) || email.includes(q);
  }).slice(0, 8);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const val = e.target.value;
      const cursor = e.target.selectionStart || 0;
      onChange(val);

      // Check if we're in a mention context
      const textBefore = val.slice(0, cursor);
      const atIndex = textBefore.lastIndexOf("@");

      if (atIndex !== -1) {
        const charBeforeAt = atIndex > 0 ? textBefore[atIndex - 1] : " ";
        const textAfterAt = textBefore.slice(atIndex + 1);
        // Only trigger if @ is at start or preceded by whitespace, and no space break in query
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
    (user: MentionUser) => {
      if (mentionStart === null) return;
      const displayName = `${user.first_name || ""} ${user.last_name || ""}`.trim() || user.email;
      const before = value.slice(0, mentionStart);
      const cursor = textareaRef.current?.selectionStart || value.length;
      const after = value.slice(cursor);
      const newValue = `${before}@${displayName} ${after}`;
      onChange(newValue);
      setShowSuggestions(false);
      setMentionStart(null);

      // Restore cursor position after React re-render
      setTimeout(() => {
        const pos = before.length + displayName.length + 2; // +2 for @ and space
        textareaRef.current?.setSelectionRange(pos, pos);
        textareaRef.current?.focus();
      }, 0);
    },
    [mentionStart, value, onChange]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!showSuggestions || filteredUsers.length === 0) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((i) => (i + 1) % filteredUsers.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((i) => (i - 1 + filteredUsers.length) % filteredUsers.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(filteredUsers[selectedIndex]);
      } else if (e.key === "Escape") {
        setShowSuggestions(false);
      }
    },
    [showSuggestions, filteredUsers, selectedIndex, insertMention]
  );

  // Close popup on outside click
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
    <div className="relative">
      <Textarea
        ref={textareaRef}
        id={id}
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        className={cn("min-h-[60px] text-sm", className)}
      />
      {showSuggestions && filteredUsers.length > 0 && (
        <div
          ref={popupRef}
          className="absolute z-50 bottom-full mb-1 left-0 w-full max-h-48 overflow-y-auto rounded-md border bg-popover shadow-lg"
        >
          {filteredUsers.map((u, i) => {
            const name = `${u.first_name || ""} ${u.last_name || ""}`.trim();
            return (
              <button
                key={u.id}
                type="button"
                className={cn(
                  "w-full text-left px-3 py-2 text-sm hover:bg-accent flex items-center justify-between",
                  i === selectedIndex && "bg-accent"
                )}
                onMouseDown={(e) => {
                  e.preventDefault();
                  insertMention(u);
                }}
              >
                <span className="font-medium truncate">{name || u.email}</span>
                {name && (
                  <span className="text-xs text-muted-foreground ml-2 truncate">
                    {u.email}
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
