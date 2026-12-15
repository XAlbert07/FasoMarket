import { ReactNode } from "react";
import { Search, X, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Normalise pour une recherche insensible aux accents et à la casse. */
export const normalizeText = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();

/** Horodatage relatif court, en français plain. */
export const formatRelativeTime = (iso: string): string => {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const sameDay = date.toDateString() === new Date().toDateString();
  if (sameDay) {
    return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return "hier";
  if (hours < 24 * 7) return `il y a ${Math.floor(hours / 24)} j`;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

export const AccountPageHeader = ({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <h1 className="text-page font-bold text-foreground md:text-page-lg">{title}</h1>
      {subtitle && <p className="tnum mt-1 text-ui text-muted-foreground">{subtitle}</p>}
    </div>
    {action}
  </div>
);

export const SearchField = ({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) => (
  <div className={cn("relative", className)}>
    <Search
      className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
      strokeWidth={1.75}
    />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={label}
      className="h-11 w-full rounded-lg border border-border bg-card pl-10 pr-10 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 md:text-ui [&::-webkit-search-cancel-button]:hidden"
    />
    {value && (
      <button
        type="button"
        aria-label="Effacer la recherche"
        onClick={() => onChange("")}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" strokeWidth={1.75} />
      </button>
    )}
  </div>
);

export const SortSelect = ({
  value,
  onChange,
  options,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  label: string;
}) => (
  <div className="relative shrink-0">
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-11 appearance-none rounded-lg border border-border bg-card pl-3 pr-9 text-ui font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
    <ChevronDown
      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      strokeWidth={1.75}
    />
  </div>
);

export const FilterChip = ({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={cn(
      "tnum inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-ui font-medium transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card text-foreground hover:border-foreground/40"
    )}
  >
    {children}
  </button>
);

export const EmptyState = ({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}) => (
  <div className="flex flex-col items-center rounded-lg border border-border bg-card px-6 py-12 text-center">
    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
      {icon}
    </div>
    <h2 className="mt-4 text-section font-semibold text-foreground">{title}</h2>
    <p className="mt-1.5 max-w-sm text-body text-muted-foreground">{description}</p>
    {children && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{children}</div>}
  </div>
);

/** Squelette de grille de cartes annonces (chargement). */
export const ListingGridSkeleton = ({ count = 8 }: { count?: number }) => (
  <div
    className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5"
    aria-label="Chargement des annonces"
    aria-busy="true"
  >
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="skeleton-pulse aspect-[4/3] bg-muted" />
        <div className="space-y-2 p-3">
          <div className="skeleton-pulse h-4 w-1/2 rounded bg-muted" />
          <div className="skeleton-pulse h-4 w-full rounded bg-muted" />
          <div className="skeleton-pulse h-3.5 w-2/3 rounded bg-muted" />
        </div>
      </div>
    ))}
  </div>
);

export const LoginRequired = ({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) => (
  <div className="mx-auto max-w-md rounded-lg border border-border bg-card px-6 py-10 text-center">
    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
      {icon}
    </div>
    <h1 className="mt-4 text-section font-semibold text-foreground">{title}</h1>
    <p className="mt-1.5 text-body text-muted-foreground">{description}</p>
    <div className="mt-5">{children}</div>
  </div>
);
