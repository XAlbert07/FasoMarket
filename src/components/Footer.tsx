import { Facebook, Instagram, Mail, MapPin, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { useCategories } from "@/hooks/useCategories";

const platformLinks = [
  { name: "Comment publier", href: "/how-to-publish" },
  { name: "Aide et support", href: "/help-support" },
  { name: "À propos", href: "/about" },
  { name: "Blog", href: "/blog" },
];

const legalLinks = [
  { name: "Conditions d'utilisation", href: "/terms-of-service" },
  { name: "Politique de confidentialité", href: "/privacy-policy" },
  { name: "Mentions légales", href: "/legal-notice" },
];

export const Footer = () => {
  const year = new Date().getFullYear();
  const { categories } = useCategories();

  /* Catégories réelles de la base, celles qui ont des annonces,
     les plus fournies d'abord : le pied de page ne peut plus
     lister une catégorie qui n'existe pas ou qui est vide. */
  const popularCategories = [...categories]
    .filter((category) => category.listing_count > 0)
    .sort((a, b) => b.listing_count - a.listing_count)
    .slice(0, 5)
    .map((category) => ({ name: category.name, href: category.href }));

  return (
    <footer className="bg-pine text-pine-foreground">
      <div className="container mx-auto px-4 py-10 md:py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo tone="light" markClassName="h-9 w-9" />
            <p className="mt-4 max-w-xs text-ui text-pine-foreground/75">
              Petites annonces au Burkina Faso. Achetez et vendez dans votre
              ville, en contactant directement les vendeurs.
            </p>
            <div className="mt-5 flex items-center gap-2">
              <a
                href="#"
                aria-label="Facebook"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-pine-foreground/25 text-pine-foreground/80 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground"
              >
                <Facebook className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </a>
              <a
                href="#"
                aria-label="Instagram"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-pine-foreground/25 text-pine-foreground/80 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground"
              >
                <Instagram className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </a>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-meta font-semibold text-pine-foreground">Catégories</h3>
            <ul className="space-y-1 text-ui">
              {popularCategories.length > 0 ? (
                popularCategories.map((link) => (
                  <li key={link.name}>
                    <Link to={link.href} className="inline-block py-1 text-pine-foreground/75 transition-colors hover:text-pine-foreground">
                      {link.name}
                    </Link>
                  </li>
                ))
              ) : (
                <li>
                  <Link to="/listings" className="inline-block py-1 text-pine-foreground/75 transition-colors hover:text-pine-foreground">
                    Toutes les annonces
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-meta font-semibold text-pine-foreground">FasoMarket</h3>
            <ul className="space-y-1 text-ui">
              {platformLinks.map((link) => (
                <li key={link.name}>
                  <Link to={link.href} className="inline-block py-1 text-pine-foreground/75 transition-colors hover:text-pine-foreground">
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-meta font-semibold text-pine-foreground">Contact</h3>
            <ul className="space-y-2 text-ui text-pine-foreground/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                <span>Koudougou, Burkina Faso</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                <a href="tel:+22660194555" className="tnum transition-colors hover:text-pine-foreground">
                  +226 60 19 45 55
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={1.75} />
                <a href="mailto:contact@fasomarket.bf" className="transition-colors hover:text-pine-foreground">
                  contact@fasomarket.bf
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-pine-foreground/15 pt-6 text-meta text-pine-foreground/70 md:flex-row md:items-center md:justify-between">
          <p>© {year} FasoMarket. Tous droits réservés.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {legalLinks.map((link) => (
              <Link key={link.name} to={link.href} className="transition-colors hover:text-pine-foreground">
                {link.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
