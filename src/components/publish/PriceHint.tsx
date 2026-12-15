import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { categoryIdByName } from "./publishForm";

interface PriceHintProps {
  categoryName: string;
  /** Annonce en cours d'édition, à exclure du calcul. */
  excludeListingId?: string;
}

interface Hint {
  median: number;
  count: number;
}

/**
 * Repère de prix factuel : médiane des prix réels des annonces actives de la
 * même catégorie (requête Supabase). Rien n'est affiché sous 3 annonces,
 * en cas d'erreur ou sans catégorie — aucun prix inventé.
 */
const PriceHint = ({ categoryName, excludeListingId }: PriceHintProps) => {
  const [hint, setHint] = useState<Hint | null>(null);

  useEffect(() => {
    const categoryId = categoryIdByName(categoryName);
    setHint(null);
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
      const median =
        prices.length % 2 === 1
          ? prices[middle]
          : Math.round((prices[middle - 1] + prices[middle]) / 2);
      if (!cancelled) setHint({ median, count: prices.length });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [categoryName, excludeListingId]);

  if (!hint) return null;

  return (
    <p className="mt-1.5 text-meta text-muted-foreground">
      Prix médian des annonces {categoryName} :{" "}
      <span className="tnum font-semibold text-foreground">
        {hint.median.toLocaleString("fr-FR").replace(/,/g, " ")} F CFA
      </span>{" "}
      <span className="tnum">({hint.count} annonces actives)</span>
    </p>
  );
};

export default PriceHint;
