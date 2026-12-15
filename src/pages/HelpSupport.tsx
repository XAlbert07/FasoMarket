import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  StaticContactLines,
  StaticList,
  StaticPage,
  StaticSection,
} from "@/components/account/StaticPage";

/**
 * Aide et support (V4). FAQ et conseils de sécurité repris de
 * l'existant, avec la recherche conservée. Retirés : les délais de
 * réponse annoncés (24-48 h, 4-8 h) qui n'étaient pas mesurés, et
 * l'option « premium » qui n'existe pas sur la plateforme.
 */
const FAQ_CATEGORIES: {
  id: string;
  title: string;
  questions: { question: string; answer: string; keywords: string[] }[];
}[] = [
  {
    id: "account",
    title: "Compte et connexion",
    questions: [
      {
        question: "Comment créer un compte sur FasoMarket ?",
        answer:
          "Cliquez sur « Se connecter », puis sur l'onglet « Créer un compte ». Remplissez le formulaire avec votre nom, votre email et un mot de passe, puis confirmez votre adresse email depuis le message reçu.",
        keywords: ["compte", "inscription", "créer", "email"],
      },
      {
        question: "Comment récupérer mon mot de passe ?",
        answer:
          "Sur la page de connexion, cliquez sur « Mot de passe oublié », indiquez votre adresse email et suivez le lien reçu par email pour choisir un nouveau mot de passe.",
        keywords: ["mot de passe", "oublié", "récupérer", "réinitialiser"],
      },
    ],
  },
  {
    id: "listing",
    title: "Annonces et vente",
    questions: [
      {
        question: "Comment publier une annonce ?",
        answer:
          "Une fois connecté, cliquez sur « Publier », choisissez la catégorie, ajoutez des photos réelles de l'article, rédigez un titre et une description honnêtes, indiquez votre prix et votre ville, puis validez.",
        keywords: ["publier", "annonce", "vendre", "photos"],
      },
      {
        question: "Comment modifier ou supprimer mon annonce ?",
        answer:
          "Connectez-vous, ouvrez « Mes annonces », puis utilisez les actions « Modifier » ou « Supprimer » sur l'annonce concernée.",
        keywords: ["modifier", "supprimer", "annonce", "mes annonces"],
      },
      {
        question: "Est-ce que FasoMarket est gratuit ?",
        answer:
          "Oui : la publication d'annonces et la consultation du site sont gratuites.",
        keywords: ["gratuit", "prix", "payant"],
      },
    ],
  },
  {
    id: "buying",
    title: "Achat et contact",
    questions: [
      {
        question: "Comment contacter un vendeur ?",
        answer:
          "Sur chaque annonce et sur le profil du vendeur, vous pouvez envoyer un message sur FasoMarket, et appeler ou écrire sur WhatsApp si le vendeur a publié son numéro.",
        keywords: ["contacter", "vendeur", "message", "téléphone", "whatsapp"],
      },
      {
        question: "Comment signaler une annonce suspecte ?",
        answer:
          "Chaque annonce et chaque profil vendeur disposent d'un bouton « Signaler ». Indiquez la raison : l'équipe examine les signalements et peut retirer l'annonce ou suspendre le compte.",
        keywords: ["signaler", "suspect", "arnaque", "problème"],
      },
    ],
  },
  {
    id: "security",
    title: "Sécurité et fraude",
    questions: [
      {
        question: "Que faire si je suis victime d'une arnaque ?",
        answer:
          "Contactez le support à support@fasomarket.bf en décrivant les faits, signalez le compte depuis l'annonce ou le profil, et déposez plainte auprès des autorités locales si vous avez perdu de l'argent.",
        keywords: ["arnaque", "victime", "fraude", "signaler"],
      },
    ],
  },
];

const HelpSupport = () => {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return FAQ_CATEGORIES;
    return FAQ_CATEGORIES.map((category) => ({
      ...category,
      questions: category.questions.filter(
        (q) =>
          q.question.toLowerCase().includes(query) ||
          q.answer.toLowerCase().includes(query) ||
          q.keywords.some((keyword) => keyword.toLowerCase().includes(query))
      ),
    })).filter((category) => category.questions.length > 0);
  }, [searchQuery]);

  const resultCount = filteredCategories.reduce(
    (sum, category) => sum + category.questions.length,
    0
  );

  return (
    <StaticPage
      title="Aide et support"
      intro="Réponses aux questions fréquentes, conseils de sécurité et moyens de nous joindre."
      width="wide"
    >
      <div role="search">
        <label htmlFor="help-search" className="text-ui font-medium text-foreground">
          Rechercher dans l'aide
        </label>
        <div className="relative mt-1.5">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
          />
          <input
            id="help-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ex. mot de passe, publier, arnaque…"
            className="h-11 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-body"
          />
        </div>
        {searchQuery.trim() && (
          <p className="tnum mt-2 text-meta text-muted-foreground" aria-live="polite">
            {resultCount} réponse{resultCount !== 1 ? "s" : ""} pour « {searchQuery.trim()} »
          </p>
        )}
      </div>

      <StaticSection title="Questions fréquentes">
        {filteredCategories.length === 0 ? (
          <div className="rounded-lg border border-border bg-card p-5 text-center">
            <p className="font-semibold text-foreground">Aucune réponse trouvée</p>
            <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
              Essayez un autre mot, ou contactez le support ci-dessous.
            </p>
            <Button
              variant="outline"
              className="mt-4 min-h-11"
              onClick={() => setSearchQuery("")}
            >
              Voir toutes les questions
            </Button>
          </div>
        ) : (
          filteredCategories.map((category) => (
            <div key={category.id} className="mt-6 first:mt-0">
              <h3 className="text-ui font-semibold text-foreground">{category.title}</h3>
              <Accordion type="single" collapsible className="mt-1">
                {category.questions.map((item) => (
                  <AccordionItem key={item.question} value={item.question}>
                    <AccordionTrigger className="min-h-11 text-left text-body font-medium text-foreground hover:no-underline">
                      {item.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-body text-muted-foreground">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))
        )}
      </StaticSection>

      <StaticSection title="Conseils de sécurité">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-ui font-semibold text-foreground">Si vous achetez</h3>
            <div className="mt-2">
              <StaticList
                items={[
                  "Rencontrez le vendeur dans un lieu public et fréquenté",
                  "Vérifiez l'état de l'article avant de payer",
                  "Méfiez-vous des prix anormalement bas",
                  "Ne payez jamais à l'avance sans avoir vu l'article",
                  "Signalez tout comportement suspect depuis l'annonce",
                ]}
              />
            </div>
          </div>
          <div>
            <h3 className="text-ui font-semibold text-foreground">Si vous vendez</h3>
            <div className="mt-2">
              <StaticList
                items={[
                  "Publiez des photos réelles et récentes de vos articles",
                  "Décrivez honnêtement l'état et les défauts",
                  "Rencontrez les acheteurs dans des lieux publics",
                  "Ne communiquez jamais d'informations bancaires",
                  "Méfiez-vous des demandes de paiement inhabituelles",
                ]}
              />
            </div>
          </div>
        </div>
        <p className="rounded-lg border border-border bg-card p-4">
          <strong>En cas de doute, arrêtez l'échange.</strong> FasoMarket ne
          demande jamais de payer pour débloquer une annonce ou un compte, et
          ne vous demandera jamais votre mot de passe par message.
        </p>
      </StaticSection>

      <StaticSection title="Contacter le support">
        <p>
          Pour un problème de compte, une annonce ou un signalement, écrivez-nous
          en décrivant les faits et, si possible, le lien de l'annonce concernée.
        </p>
        <StaticContactLines
          lines={[
            {
              label: "Support",
              value: "support@fasomarket.bf",
              href: "mailto:support@fasomarket.bf",
            },
            {
              label: "Téléphone",
              value: "+226 60 19 45 55",
              href: "tel:+22660194555",
            },
            { label: "Adresse", value: "Koudougou, Burkina Faso" },
          ]}
        />
        <div className="flex flex-wrap gap-2 pt-1">
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/how-to-publish">Comment bien publier</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <Link to="/listings">Voir les annonces</Link>
          </Button>
        </div>
      </StaticSection>
    </StaticPage>
  );
};

export default HelpSupport;
