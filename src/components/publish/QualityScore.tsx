import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import {
  computeListingQuality,
  type ListingQualityInput,
  type ListingQualityResult,
} from "@/lib/listingQuality";
import { categoryIdByName } from "./publishForm";

/**
 * Médiane réelle des prix des annonces actives de la catégorie, même
 * requête en lecture seule que PriceHint (N ≥ 3 sinon rien). Sert
 * uniquement à la part « cohérence du prix » du score.
 */
function useCategoryMedian(categoryName?: string, excludeListingId?: string): number | null {
  const [median, setMedian] = useState<number | null>(null);

  useEffect(() => {
    const categoryId = categoryName ? categoryIdByName(categoryName) : null;
    setMedian(null);
    if (!categoryId) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      let query = supabase
        .from("listings")
        .select("price")
        .eq("category_id", categoryId)
        .eq("status", "active")
        .gt("price", 0)
        .limit(200);
      if (excludeListingId) query = query.neq("id", excludeListingId);

      const { data, error } = await query;
      if (cancelled || error || !data) return;
      const prices = data
        .map((row: { price: number }) => Number(row.price))
        .filter((p) => Number.isFinite(p) && p > 0)
        .sort((a, b) => a - b);
      if (prices.length < 3) return;
      const middle = Math.floor(prices.length / 2);
      const value =
        prices.length % 2 === 1
          ? prices[middle]
          : Math.round((prices[middle - 1] + prices[middle]) / 2);
      if (!cancelled) setMedian(value);
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [categoryName, excludeListingId]);

  return median;
}

const ScoreBar = ({ score }: { score: number }) => (
  <div
    className="h-2 overflow-hidden rounded-full bg-muted"
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={score}
    aria-label={`Qualité de l'annonce : ${score} sur 100`}
  >
    <div
      className="h-full rounded-full bg-primary transition-all duration-300"
      style={{ width: `${score}%` }}
    />
  </div>
);

const CriteriaList = ({ quality, twoColumns = false }: { quality: ListingQualityResult; twoColumns?: boolean }) => (
  <ul className={cn("space-y-2", twoColumns && "sm:grid sm:grid-cols-2 sm:gap-x-6 sm:space-y-0 sm:gap-y-2")}>
    {quality.criteria.map((criterion) => (
      <li key={criterion.key} className="flex items-start gap-2 text-meta">
        {criterion.ok ? (
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden />
        )}
        <span className="min-w-0 flex-1">
          <span className="font-medium text-foreground">{criterion.label}</span>{" "}
          <span className="tnum text-muted-foreground">
            {criterion.points}/{criterion.max} pts
          </span>
          {criterion.advice && (
            <span className="block text-muted-foreground">{criterion.advice}</span>
          )}
        </span>
      </li>
    ))}
  </ul>
);

/** Règles du barème, visibles dans l'interface (transparence du score). */
const ScoreRules = () => {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3 border-t border-border pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-1.5 text-meta font-semibold text-primary hover:underline"
      >
        Comment le score est calculé
        <ChevronDown
          className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
          strokeWidth={1.75}
        />
      </button>
      {open && (
        <div className="space-y-2 text-meta text-muted-foreground">
          <p>
            Le score additionne des points sur le contenu renseigné : photos
            (25 pts, maximum à partir de 3 photos), description (20 pts), titre
            (15 pts, un titre tout en majuscules est plafonné), prix (10 pts),
            numéro de contact (10 pts), ville, catégorie et état (5 pts chacun).
          </p>
          <p>
            Quand au moins 3 annonces actives existent dans la catégorie, 5 points
            supplémentaires comparent votre prix au prix médian de la catégorie.
            Sans cette médiane, ces 5 points sont simplement retirés du total :
            votre annonce n'est pas pénalisée.
          </p>
          <p>
            Le score décrit le contenu de l'annonce. Il ne bloque pas la
            publication et ne garantit ni vues ni messages.
          </p>
        </div>
      )}
    </div>
  );
};

export interface QualityScoreProps {
  input: ListingQualityInput;
  /** Nom de catégorie : déclenche la lecture de la médiane réelle (wizard). */
  categoryName?: string;
  excludeListingId?: string;
  /** panel = publication en direct ; compact = badge dépliable par annonce. */
  variant?: "panel" | "compact";
}

/**
 * Affichage du score qualité : barre + critères + conseils, mis à jour
 * à la saisie dans le wizard, badge dépliable dans Mes annonces.
 * Aucune promesse de performance, aucun blocage.
 */
const QualityScore = ({ input, categoryName, excludeListingId, variant = "panel" }: QualityScoreProps) => {
  const median = useCategoryMedian(categoryName, excludeListingId);
  const quality = useMemo(
    () =>
      computeListingQuality({
        ...input,
        categoryMedian: input.categoryMedian ?? median,
      }),
    [input, median],
  );
  const [open, setOpen] = useState(false);

  if (variant === "compact") {
    return (
      <div className="rounded-lg border border-border bg-background px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-h-11 w-full items-center gap-2 text-left"
        >
          <span className="text-meta font-semibold text-foreground">Qualité</span>
          <span className="tnum text-meta font-bold text-primary">{quality.score}/100</span>
          <span className="min-w-0 flex-1">
            <ScoreBar score={quality.score} />
          </span>
          <ChevronDown
            className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            strokeWidth={1.75}
          />
        </button>
        {open && (
          <div className="pb-1 pt-2">
            <CriteriaList quality={quality} />
            <ScoreRules />
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Qualité de l'annonce"
      className="rounded-lg border border-border bg-card p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="section-rule text-section font-semibold text-foreground">
          Qualité de l'annonce
        </h2>
        <p className="tnum text-body font-bold text-foreground" aria-live="polite">
          {quality.score}
          <span className="text-meta font-medium text-muted-foreground"> / 100</span>
        </p>
      </div>
      <div className="mt-3">
        <ScoreBar score={quality.score} />
      </div>
      <p className="mt-2 text-meta text-muted-foreground">
        Ce score se met à jour pendant que vous écrivez. Il ne bloque pas la
        publication : complétez ce que vous pouvez, publiez quand vous êtes prêt.
      </p>
      <div className="mt-4">
        <CriteriaList quality={quality} twoColumns />
      </div>
      <ScoreRules />
    </section>
  );
};

export default QualityScore;
