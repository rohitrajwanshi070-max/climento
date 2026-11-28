import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ViewfinderFrame } from "@/components/ui/viewfinder-frame";
import type { CategoryGroupDTO } from "@/features/services/types";
import { cn } from "@/utils/cn";

const fieldLabel = "mb-1.5 block text-xs font-medium text-mist";
const fieldControl =
  "h-12 w-full rounded-lg border border-ivory/15 bg-midnight-deep px-4 text-base text-ivory placeholder:text-mist/70 " +
  "focus:border-peach focus:outline-none [color-scheme:dark]";

/**
 * Plain GET form: it works without JavaScript and lands on /explore?category=...&location=...
 * Location autocomplete is added with the search phase; until then it is free text.
 */
export function HeroSearch({ groups, className }: { groups: CategoryGroupDTO[]; className?: string }) {
  return (
    <form action="/explore" method="get" role="search" className={cn("max-w-2xl", className)}>
      <ViewfinderFrame>
        <div className="grid gap-4 bg-midnight-raised/70 p-4 sm:grid-cols-[1.1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="hero-category" className={fieldLabel}>
              What do you need?
            </label>
            <select id="hero-category" name="category" defaultValue="" className={fieldControl}>
              <option value="">All services</option>
              {groups.map((group) => (
                <optgroup key={group.group} label={group.label}>
                  {group.categories.map((category) => (
                    <option key={category.id} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="hero-location" className={fieldLabel}>
              Where?
            </label>
            <input
              id="hero-location"
              name="location"
              type="text"
              autoComplete="off"
              placeholder="City or district"
              maxLength={80}
              className={fieldControl}
            />
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto">
            <Search className="h-4 w-4" aria-hidden="true" />
            Find professionals
          </Button>
        </div>
      </ViewfinderFrame>
    </form>
  );
}
