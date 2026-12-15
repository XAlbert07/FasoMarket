import {
  KeyboardEvent,
  ReactNode,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { History, LayoutGrid, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
} from "@/lib/searchStore";
import { cn } from "@/lib/utils";
import VoiceSearchButton, {
  isVoiceSearchSupported,
} from "@/components/search/VoiceSearchButton";

export interface SearchCategoryOption {
  id: string;
  name: string;
  slug?: string;
  listing_count?: number;
  count?: string;
}

interface TitleSuggestion {
  id: string;
  title: string;
  location: string | null;
}

type SuggestionItem =
  | { kind: "recent"; key: string; label: string }
  | { kind: "category"; key: string; label: string; category: SearchCategoryOption }
  | { kind: "listing"; key: string; label: string; location: string | null }
  | { kind: "query"; key: string; label: string };

interface SearchComboboxProps {
  value: string;
  onValueChange: (value: string) => void;
  /** Recherche lancée (Entrée sans sélection, suggestion texte, récente). */
  onSearch: (query: string) => void;
  /**
   * Clic/Entrée sur une catégorie suggérée. Sans ce callback, la catégorie
   * est lancée comme recherche texte de son nom.
   */
  onSelectCategory?: (category: SearchCategoryOption) => void;
  /** Catégories réelles (useCategories du parent, pas de requête en plus). */
  categories?: SearchCategoryOption[];
  placeholder?: string;
  ariaLabel?: string;
  /** Classes du conteneur relatif (le panneau se positionne dessous). */
  className?: string;
  inputClassName?: string;
  /** Bouton inset à droite du champ (header desktop). */
  rightSlot?: ReactNode;
  enterKeyHint?: "search" | "go" | "done";
  /** Bouton micro (recherche vocale fr-FR), seulement si le navigateur le supporte. */
  voiceSearch?: boolean;
}

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** Surligne la partie du libellé qui correspond à la saisie (accents ignorés). */
function Highlighted({ label, query }: { label: string; query: string }) {
  const needle = normalize(query);
  if (!needle) return <>{label}</>;

  // Correspondance caractère par caractère pour garder les indices d'origine.
  let normalized = "";
  const indexMap: number[] = [];
  for (let i = 0; i < label.length; i++) {
    const stripped = label[i]
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    for (const ch of stripped) {
      normalized += ch;
      indexMap.push(i);
    }
  }
  const start = normalized.indexOf(needle);
  if (start === -1) return <>{label}</>;
  const from = indexMap[start];
  const to = indexMap[start + needle.length - 1] + 1;
  return (
    <>
      {label.slice(0, from)}
      <strong className="font-semibold text-foreground">{label.slice(from, to)}</strong>
      {label.slice(to)}
    </>
  );
}

const SECTION_LABELS: Record<SuggestionItem["kind"], string> = {
  recent: "Recherches récentes",
  category: "Catégories",
  listing: "Annonces",
  query: "",
};

/**
 * Champ de recherche avec suggestions réelles :
 * - catégories correspondantes (données du parent, filtrées localement),
 * - titres d'annonces actifs correspondants (requête Supabase légère,
 *   debounce 250 ms, 6 maximum, annulée si la saisie change),
 * - recherches récentes locales quand le champ est vide (effaçables).
 * Navigation clavier flèches/Entrée/Échap, rôles combobox/listbox/option.
 */
export const SearchCombobox = ({
  value,
  onValueChange,
  onSearch,
  onSelectCategory,
  categories = [],
  placeholder = "Rechercher une annonce",
  ariaLabel = "Rechercher une annonce",
  className,
  inputClassName,
  rightSlot,
  enterKeyHint = "search",
  voiceSearch = true,
}: SearchComboboxProps) => {
  const [voiceSupported] = useState(isVoiceSearchSupported);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recents, setRecents] = useState<string[]>([]);
  const [titles, setTitles] = useState<TitleSuggestion[]>([]);
  const [loadingTitles, setLoadingTitles] = useState(false);
  const requestSeq = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const listboxId = `search-suggestions-${uid}`;
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  const trimmed = value.trim();

  /* Titres d'annonces : debounce 250 ms, jamais une requête par frappe. */
  useEffect(() => {
    if (trimmed.length < 2) {
      setTitles([]);
      setLoadingTitles(false);
      return;
    }
    const seq = ++requestSeq.current;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingTitles(true);
      try {
        const pattern = `%${trimmed.replace(/[%_\\]/g, "\\$&")}%`;
        const { data, error } = await supabase
          .from("listings")
          .select("id, title, location")
          .eq("status", "active")
          .ilike("title", pattern)
          .order("created_at", { ascending: false })
          .limit(6)
          .abortSignal(controller.signal);
        if (requestSeq.current !== seq) return;
        if (error) throw error;
        const seen = new Set<string>();
        const unique = (data ?? []).filter((row) => {
          const key = normalize(row.title ?? "");
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setTitles(unique as TitleSuggestion[]);
      } catch {
        if (requestSeq.current === seq) setTitles([]);
      } finally {
        if (requestSeq.current === seq) setLoadingTitles(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [value]);

  const items = useMemo<SuggestionItem[]>(() => {
    if (!trimmed) {
      return recents.map((term) => ({
        kind: "recent" as const,
        key: `recent-${term}`,
        label: term,
      }));
    }
    const needle = normalize(trimmed);
    const matchedCategories = categories
      .filter((cat) => normalize(cat.name).includes(needle))
      .sort((a, b) => {
        const aStart = normalize(a.name).startsWith(needle) ? 0 : 1;
        const bStart = normalize(b.name).startsWith(needle) ? 0 : 1;
        if (aStart !== bStart) return aStart - bStart;
        return (b.listing_count ?? 0) - (a.listing_count ?? 0);
      })
      .slice(0, 3)
      .map((cat) => ({
        kind: "category" as const,
        key: `category-${cat.id}`,
        label: cat.name,
        category: cat,
      }));
    const matchedTitles = titles.map((row) => ({
      kind: "listing" as const,
      key: `listing-${row.id}`,
      label: row.title,
      location: row.location,
    }));
    return [
      ...matchedCategories,
      ...matchedTitles,
      { kind: "query" as const, key: "query", label: trimmed },
    ];
  }, [trimmed, recents, categories, titles]);

  const panelVisible = open && items.length > 0;

  const launchSearch = (query: string) => {
    const q = query.trim();
    if (q) setRecents(addRecentSearch(q));
    setOpen(false);
    setActiveIndex(-1);
    onSearch(q);
  };

  const selectItem = (item: SuggestionItem) => {
    if (item.kind === "category" && onSelectCategory) {
      setOpen(false);
      setActiveIndex(-1);
      onSelectCategory(item.category);
      return;
    }
    if (item.kind === "listing" || item.kind === "recent" || item.kind === "category") {
      onValueChange(item.label);
    }
    launchSearch(item.label);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!panelVisible) {
        if (!trimmed) setRecents(getRecentSearches());
        setOpen(true);
        if (items.length > 0) {
          event.preventDefault();
          setActiveIndex(event.key === "ArrowDown" ? 0 : items.length - 1);
        }
        return;
      }
      event.preventDefault();
      setActiveIndex((prev) => {
        const next =
          event.key === "ArrowDown"
            ? prev + 1 >= items.length
              ? 0
              : prev + 1
            : prev - 1 < 0
              ? items.length - 1
              : prev - 1;
        listRef.current
          ?.querySelector(`#${CSS.escape(optionId(next))}`)
          ?.scrollIntoView({ block: "nearest" });
        return next;
      });
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (panelVisible && activeIndex >= 0 && items[activeIndex]) {
        selectItem(items[activeIndex]);
      } else {
        launchSearch(trimmed);
      }
      return;
    }
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  let lastSection: SuggestionItem["kind"] | null = null;

  return (
    <div
      className={cn("relative", className)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setOpen(false);
          setActiveIndex(-1);
        }
      }}
    >
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
        strokeWidth={1.75}
      />
      <Input
        role="combobox"
        aria-expanded={panelVisible}
        aria-controls={listboxId}
        aria-activedescendant={
          panelVisible && activeIndex >= 0 ? optionId(activeIndex) : undefined
        }
        aria-autocomplete="list"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onValueChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          if (!trimmed) setRecents(getRecentSearches());
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "pl-10",
          inputClassName,
          // Place réservée au micro (à gauche du bouton inset éventuel).
          voiceSearch &&
            voiceSupported &&
            (rightSlot ? "pr-[10.25rem]" : "pr-12"),
        )}
        autoComplete="off"
        enterKeyHint={enterKeyHint}
      />
      {voiceSearch && voiceSupported && (
        <VoiceSearchButton
          className={rightSlot ? "right-[7.4rem]" : undefined}
          onResult={(transcript) => {
            onValueChange(transcript);
            launchSearch(transcript);
          }}
        />
      )}
      {rightSlot}

      {panelVisible && (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-border bg-card text-left shadow-md">
          {!trimmed && recents.length > 0 && (
            <div className="flex items-center justify-between px-3 pt-2.5">
              <span className="text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                Recherches récentes
              </span>
              <button
                type="button"
                className="text-meta font-medium text-foreground underline-offset-4 hover:underline"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  clearRecentSearches();
                  setRecents([]);
                }}
              >
                Tout effacer
              </button>
            </div>
          )}

          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label="Suggestions de recherche"
            className="max-h-[min(24rem,70vh)] overflow-y-auto py-1.5"
          >
            {items.map((item, index) => {
              const showHeader =
                item.kind !== lastSection &&
                SECTION_LABELS[item.kind] !== "" &&
                // L'en-tête « Recherches récentes » est déjà au-dessus de la liste.
                item.kind !== "recent";
              lastSection = item.kind;
              const active = index === activeIndex;
              return (
                <li key={item.key} role="presentation">
                  {showHeader && (
                    <p
                      aria-hidden="true"
                      className="px-3 pb-1 pt-2 text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground"
                    >
                      {SECTION_LABELS[item.kind]}
                    </p>
                  )}
                  <div
                    id={optionId(index)}
                    role="option"
                    aria-selected={active}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-2 text-ui text-foreground",
                      active ? "bg-muted" : "hover:bg-muted/60",
                      item.kind === "query" &&
                        "mt-1 border-t border-border font-medium"
                    )}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectItem(item);
                    }}
                    onMouseEnter={() => setActiveIndex(index)}
                  >
                    {item.kind === "recent" && (
                      <History className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    )}
                    {item.kind === "category" && (
                      <LayoutGrid className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                    )}
                    {(item.kind === "listing" || item.kind === "query") && (
                      <Search
                        className={cn(
                          "h-4 w-4 shrink-0",
                          item.kind === "query" ? "text-primary" : "text-muted-foreground"
                        )}
                        strokeWidth={1.75}
                      />
                    )}

                    <span className="min-w-0 flex-1 truncate">
                      {item.kind === "query" ? (
                        <>Rechercher « {item.label} »</>
                      ) : (
                        <Highlighted label={item.label} query={trimmed} />
                      )}
                    </span>

                    {item.kind === "category" &&
                      (item.category.listing_count ?? 0) > 0 && (
                        <span className="tnum shrink-0 text-meta text-muted-foreground">
                          {item.category.count ??
                            item.category.listing_count?.toLocaleString("fr-FR")}{" "}
                          annonce{(item.category.listing_count ?? 0) !== 1 ? "s" : ""}
                        </span>
                      )}
                    {item.kind === "listing" && item.location && (
                      <span className="max-w-[40%] shrink-0 truncate text-meta text-muted-foreground">
                        {item.location}
                      </span>
                    )}
                    {item.kind === "recent" && (
                      <button
                        type="button"
                        aria-label={`Retirer « ${item.label} » des recherches récentes`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-border/60 hover:text-foreground"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setRecents(removeRecentSearch(item.label));
                        }}
                      >
                        <X className="h-4 w-4" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {loadingTitles && trimmed.length >= 2 && (
            <p className="border-t border-border px-3 py-2 text-meta text-muted-foreground">
              Recherche de suggestions…
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default SearchCombobox;
