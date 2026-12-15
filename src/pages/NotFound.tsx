import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";

/**
 * Page introuvable (V4) : message plain, recherche réelle vers
 * /listings?q=, catégories principales et retour accueil.
 * Les catégories pointent vers les routes /category/:slug existantes.
 */
const MAIN_CATEGORIES = [
  { label: "Véhicules", slug: "vehicules" },
  { label: "Immobilier", slug: "immobilier" },
  { label: "Téléphones", slug: "telephones" },
  { label: "Mode", slug: "mode" },
];

const NotFound = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(
      trimmed ? `/listings?q=${encodeURIComponent(trimmed)}` : "/listings"
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="container mx-auto flex flex-1 px-4 py-10 md:py-14">
        <div className="mx-auto w-full max-w-xl">
          <p className="tnum text-meta font-semibold uppercase tracking-wide text-primary">
            Erreur 404
          </p>
          <h1 className="mt-2 text-page font-bold text-foreground md:text-page-lg">
            Cette page n'existe pas
          </h1>
          <p className="mt-2 text-body text-muted-foreground">
            L'adresse{" "}
            <span className="break-all font-medium text-foreground">
              {location.pathname}
            </span>{" "}
            ne correspond à aucune page. Elle a peut-être été déplacée, ou
            l'annonce cherchée n'est plus en ligne.
          </p>

          <form onSubmit={handleSearch} className="mt-6" role="search">
            <label htmlFor="notfound-search" className="text-ui font-medium text-foreground">
              Rechercher une annonce
            </label>
            <div className="mt-1.5 flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                />
                <input
                  id="notfound-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ex. moto, téléphone, appartement…"
                  className="h-11 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-body"
                />
              </div>
              <Button type="submit" className="min-h-11 shrink-0">
                Rechercher
              </Button>
            </div>
          </form>

          <section className="mt-10" aria-labelledby="notfound-categories">
            <h2
              id="notfound-categories"
              className="section-rule text-section font-semibold text-foreground"
            >
              Catégories principales
            </h2>
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
              {MAIN_CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    to={`/category/${category.slug}`}
                    className="flex min-h-11 items-center justify-between px-4 py-3 text-ui font-semibold text-foreground transition-colors hover:bg-muted/60"
                  >
                    {category.label}
                    <ArrowRight
                      className="h-4 w-4 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/listings"
                  className="flex min-h-11 items-center justify-between px-4 py-3 text-ui font-semibold text-foreground transition-colors hover:bg-muted/60"
                >
                  Toutes les annonces
                  <ArrowRight
                    className="h-4 w-4 text-muted-foreground"
                    strokeWidth={1.75}
                  />
                </Link>
              </li>
            </ul>
          </section>

          <Button asChild variant="outline" className="mt-8 min-h-11 w-full sm:w-auto">
            <Link to="/">Retour à l'accueil</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
