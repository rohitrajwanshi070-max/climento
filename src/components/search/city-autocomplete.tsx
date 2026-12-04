"use client";

import { useEffect, useId, useState } from "react";
import { MapPin } from "lucide-react";

type Suggestion = { city: string; district: string; state: string; label: string };

export function CityAutocomplete({ id, name = "city", defaultValue = "", className = "" }: {
  id?: string;
  name?: string;
  defaultValue?: string;
  className?: string;
}) {
  const listboxId = useId();
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const query = value.trim();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/marketplace/locations?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (!response.ok) return;
        const data = await response.json() as { locations?: Suggestion[] };
        setSuggestions(data.locations ?? []);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") setSuggestions([]);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  return (
    <div className="relative">
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" aria-hidden="true" />
        <input
          id={id}
          name={name}
          value={value}
          onChange={(event) => { setValue(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 140)}
          autoComplete="off"
          maxLength={60}
          placeholder="Start typing a city or town"
          role="combobox"
          aria-label="City or town"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listboxId}
          className={`${className} pl-9`}
        />
      </div>
      {open && suggestions.length > 0 ? (
        <ul id={listboxId} role="listbox" className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-midnight/10 bg-white p-1 shadow-xl">
          {suggestions.map((item) => (
            <li key={item.label} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => { setValue(item.city); setSuggestions([]); setOpen(false); }}
                className="w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-ivory focus:bg-ivory focus:outline-none"
              >
                <span className="block text-sm font-semibold text-midnight">{item.city}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{item.district}, {item.state}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
