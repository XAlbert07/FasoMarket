import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { StaticPage, StaticSection } from "@/components/account/StaticPage";

/**
 * Blog (V4). L'ancienne page présentait des articles fictifs (auteurs,
 * dates et compteurs inventés, images placeholder, boutons sans
 * destination). Il n'existe pas encore de système d'articles : cette
 * page liste donc honnêtement les sujets de conseils, chacun relié à
 * la page réelle qui y répond.
 */
const TOPICS: {
  category: string;
  title: string;
  excerpt: string;
  to: string;
  linkLabel: string;
}[] = [
  {
    category: "Sécurité",
    title: "Acheter en toute sécurité",
    excerpt:
      "Rencontrer le vendeur dans un lieu public, vérifier l'article avant de payer et reconnaître les prix anormalement bas.",
    to: "/help-support",
    linkLabel: "Lire les conseils de sécurité",
  },
  {
    category: "Conseils vendeurs",
    title: "Bien publier son annonce",
    excerpt:
      "Photos réelles, titre clair, prix réaliste et ville exacte : les étapes qui rendent une annonce facile à trouver et à comprendre.",
    to: "/how-to-publish",
    linkLabel: "Suivre les étapes",
  },
  {
    category: "Véhicules",
    title: "Acheter un véhicule d'occasion",
    excerpt:
      "Comparez les annonces de véhicules, posez vos questions au vendeur et inspectez le véhicule avant tout paiement.",
    to: "/category/vehicules",
    linkLabel: "Voir les véhicules en vente",
  },
  {
    category: "Immobilier",
    title: "Chercher un logement",
    excerpt:
      "Parcourez les annonces immobilières par ville et contactez directement les annonceurs pour organiser une visite.",
    to: "/category/immobilier",
    linkLabel: "Voir les annonces immobilières",
  },
  {
    category: "Téléphones",
    title: "Choisir un téléphone d'occasion",
    excerpt:
      "Vérifiez l'état, la batterie et les accessoires inclus, et demandez une photo réelle de l'appareil avant de vous déplacer.",
    to: "/category/telephones",
    linkLabel: "Voir les téléphones en vente",
  },
  {
    category: "Aide",
    title: "Compte, mot de passe et signalements",
    excerpt:
      "Créer un compte, récupérer son mot de passe, modifier une annonce ou signaler un contenu suspect : les réponses pas à pas.",
    to: "/help-support",
    linkLabel: "Ouvrir l'aide",
  },
];

const Blog = () => (
  <StaticPage
    title="Conseils FasoMarket"
    intro="Des repères pratiques pour acheter et vendre sur la plateforme. Chaque sujet renvoie à la page qui y répond directement."
    width="wide"
  >
    <StaticSection title="Sujets de conseils">
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {TOPICS.map((topic) => (
          <li key={topic.title}>
            <Link
              to={topic.to}
              className="group block px-4 py-4 transition-colors hover:bg-muted/60 md:px-5"
            >
              <p className="text-caption font-semibold uppercase tracking-wide text-primary">
                {topic.category}
              </p>
              <h3 className="mt-1 text-body font-semibold text-foreground">
                {topic.title}
              </h3>
              <p className="mt-1 max-w-2xl text-body text-muted-foreground">
                {topic.excerpt}
              </p>
              <span className="mt-2 inline-flex items-center gap-1.5 text-ui font-semibold text-primary">
                {topic.linkLabel}
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  strokeWidth={1.75}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-meta text-muted-foreground">
        Les articles de fond arriveront plus tard ; en attendant, l'aide et le
        guide de publication couvrent l'essentiel.
      </p>
    </StaticSection>
  </StaticPage>
);

export default Blog;
