import { Link } from "react-router-dom";
import {
  Car,
  Building2,
  Smartphone,
  Shirt,
  Sofa,
  Briefcase,
  Bike,
  Package,
  Wrench,
  Laptop,
  LucideIcon,
} from "lucide-react";
import { SectionHeader } from "@/components/home/SectionHeader";

const IconMap: Record<string, LucideIcon> = {
  Car,
  Building2,
  Smartphone,
  Shirt,
  Sofa,
  Briefcase,
  Bike,
  Package,
  Wrench,
  Laptop,
};

interface CategoryItem {
  id: string;
  name: string;
  count: string;
  listing_count: number;
  href: string;
  icon: string;
  slug?: string;
  color: string;
}

interface CategoryBentoProps {
  categories: CategoryItem[];
}

const getIcon = (name: string): LucideIcon => IconMap[name] ?? Package;

/**
 * Rail de catégories compact : défilant sur mobile, rangée sur desktop.
 * Seules les catégories qui ont des annonces sont montrées (triées par
 * nombre décroissant en amont, 8 maximum). Si aucune n'en a encore
 * (base vide ou compteurs indisponibles), on montre les catégories sans
 * compteurs pour garder la navigation utile.
 * Icônes monochromes en encre ; le vert n'apparaît qu'au survol.
 */
export const CategoryBento = ({ categories }: CategoryBentoProps) => {
  if (categories.length === 0) return null;

  const withListings = categories.filter((c) => c.listing_count > 0);
  const rail = (withListings.length > 0 ? withListings : categories).slice(0, 8);

  return (
    <section className="container mx-auto px-4 pt-6 md:pt-8" aria-label="Catégories">
      <SectionHeader title="Catégories" href="/listings" linkLabel="Toutes les annonces" />

      <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
        {rail.map((cat) => {
          const Icon = getIcon(cat.icon);
          const href = cat.slug ? `/category/${cat.slug}` : cat.href;

          return (
            <Link
              key={cat.id}
              to={href}
              className="group flex h-12 shrink-0 snap-start items-center gap-2.5 rounded-lg border border-border bg-card px-3.5 transition-colors hover:border-primary/50 hover:bg-secondary/60 md:shrink"
            >
              <Icon
                className="h-5 w-5 shrink-0 text-foreground/70 transition-colors group-hover:text-primary"
                strokeWidth={1.75}
              />
              <span className="truncate whitespace-nowrap text-ui font-medium text-foreground">
                {cat.name}
              </span>
              {cat.listing_count > 0 && (
                <span className="tnum ml-auto text-meta text-muted-foreground md:ml-auto">
                  {cat.count}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
};
