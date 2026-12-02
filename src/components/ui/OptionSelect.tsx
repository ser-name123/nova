"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

type OptionSelectProps = {
  value: string;
  options: string[];
  onChange: (val: string) => void;
  onRemove?: (val: string) => void;
  placeholder?: string;
};

export function OptionSelect({
  value,
  options,
  onChange,
  onRemove,
  placeholder = "Select...",
}: OptionSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-surface-border bg-background px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-brand-primary/50 focus:border-brand-primary focus:outline-none"
      >
        <span className="truncate">{value || placeholder}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1 max-h-52 overflow-y-auto rounded-xl border border-surface-border bg-surface p-1 shadow-2xl">
          {options.map((opt) => {
            const selected = opt === value;
            return (
              <div
                key={opt}
                className={`flex items-center justify-between gap-1 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  selected
                    ? "bg-brand-primary/15 font-semibold text-brand-primary"
                    : "text-foreground hover:bg-background"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onChange(opt);
                    setOpen(false);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  {selected && <Check className="h-3 w-3 shrink-0" />}
                  <span className="truncate">{opt}</span>
                </button>
                {onRemove && options.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(opt);
                    }}
                    title={`Remove "${opt}"`}
                    className="shrink-0 rounded p-0.5 text-muted hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
