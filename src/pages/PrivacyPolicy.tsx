import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  StaticContactLines,
  StaticList,
  StaticPage,
  StaticSection,
} from "@/components/account/StaticPage";

/**
 * Politique de confidentialité (V4) : contenu existant conservé,
 * recherche dans les sections conservée, une seule mise en page
 * lisible (l'ancien double rendu mobile/desktop a été fusionné).
 */
interface PrivacySection {
  id: string;
  title: string;
  intro?: string;
  groups?: { heading: string; items: string[] }[];
  items?: string[];
  outro?: string;
}

const SECTIONS: PrivacySection[] = [
  {
    id: "engagement",
    title: "Notre engagement",
    intro:
      "FasoMarket s'engage à protéger et respecter votre vie privée. Cette politique explique comment nous collectons, utilisons et protégeons vos informations personnelles conformément aux lois burkinabè et internationales.",
  },
  {
    id: "data-collected",
    title: "Données collectées",
    intro: "Quelles informations nous collectons :",
    groups: [
      {
        heading: "Informations personnelles",
        items: [
          "Nom, prénom et informations de contact",
          "Adresse email et numéro de téléphone",
          "Localisation géographique (si autorisée)",
          "Informations de profil utilisateur",
        ],
      },
      {
        heading: "Données d'utilisation",
        items: [
          "Historique de navigation sur la plateforme",
          "Interactions avec les annonces",
          "Préférences de recherche",
          "Données techniques (adresse IP, navigateur)",
        ],
      },
    ],
  },
  {
    id: "data-usage",
    title: "Utilisation des données",
    intro: "Nous utilisons vos informations pour :",
    items: [
      "Fournir et améliorer nos services",
      "Faciliter les transactions entre utilisateurs",
      "Personnaliser votre expérience",
      "Assurer la sécurité de la plateforme",
      "Vous envoyer des communications importantes",
      "Respecter nos obligations légales",
    ],
  },
  {
    id: "data-protection",
    title: "Protection des données",
    intro:
      "Nous mettons en place des mesures de sécurité appropriées pour protéger vos données contre tout accès non autorisé, modification, divulgation ou destruction. Mesures de sécurité :",
    items: [
      "Chiffrement des données sensibles",
      "Accès restreint aux données personnelles",
      "Surveillance continue des systèmes",
      "Formation du personnel sur la protection des données",
    ],
  },
  {
    id: "user-rights",
    title: "Vos droits",
    intro: "Vous disposez des droits suivants concernant vos données personnelles :",
    items: [
      "Droit d'accès à vos données",
      "Droit de rectification",
      "Droit à l'effacement",
      "Droit à la portabilité",
      "Droit d'opposition au traitement",
    ],
    outro:
      "Pour exercer ces droits, contactez-nous à contact@fasomarket.bf avec votre demande détaillée.",
  },
];

const PrivacyPolicy = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const visibleSections = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return SECTIONS;
    return SECTIONS.filter((section) => {
      const haystack = [
        section.title,
        section.intro || "",
        section.outro || "",
        ...(section.items || []),
        ...(section.groups || []).flatMap((g) => [g.heading, ...g.items]),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [searchQuery]);

  return (
    <StaticPage
      title="Politique de confidentialité"
      intro="Comment FasoMarket collecte, utilise et protège vos informations personnelles."
    >
      <div role="search">
        <label htmlFor="privacy-search" className="text-ui font-medium text-foreground">
          Rechercher dans la politique
        </label>
        <div className="relative mt-1.5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
          <input
            id="privacy-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ex. effacement, chiffrement, téléphone…"
            className="h-11 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-body"
          />
        </div>
        {searchQuery.trim() && (
          <p className="tnum mt-2 text-meta text-muted-foreground" aria-live="polite">
            {visibleSections.length} section{visibleSections.length !== 1 ? "s" : ""} pour
            « {searchQuery.trim()} »
          </p>
        )}
      </div>

      {visibleSections.length === 0 ? (
        <div className="mt-8 rounded-lg border border-border bg-card p-5 text-center">
          <p className="font-semibold text-foreground">Aucun résultat trouvé</p>
          <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
            Essayez d'autres mots-clés, ou consultez toutes les sections.
          </p>
          <Button
            variant="outline"
            className="mt-4 min-h-11"
            onClick={() => setSearchQuery("")}
          >
            Voir toutes les sections
          </Button>
        </div>
      ) : (
        visibleSections.map((section) => (
          <StaticSection key={section.id} title={section.title}>
            {section.intro && <p>{section.intro}</p>}
            {section.groups?.map((group) => (
              <div key={group.heading} className="pt-1">
                <h3 className="text-ui font-semibold text-foreground">
                  {group.heading}
                </h3>
                <div className="mt-2">
                  <StaticList items={group.items} />
                </div>
              </div>
            ))}
            {section.items && <StaticList items={section.items} />}
            {section.outro && <p>{section.outro}</p>}
          </StaticSection>
        ))
      )}

      <StaticSection title="Contact">
        <p>
          Pour toute question concernant cette politique de confidentialité, ou
          pour exercer vos droits :
        </p>
        <StaticContactLines
          lines={[
            {
              label: "Email",
              value: "contact@fasomarket.bf",
              href: "mailto:contact@fasomarket.bf",
            },
            {
              label: "Téléphone",
              value: "+226 60 19 45 55",
              href: "tel:+22660194555",
            },
            { label: "Adresse", value: "Koudougou, Burkina Faso" },
          ]}
        />
      </StaticSection>
    </StaticPage>
  );
};

export default PrivacyPolicy;
