import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { cn } from "@/lib/utils";

/**
 * Zone E (V4) — coquille des pages secondaires (à propos, aide, légal…) :
 * titre de page sur l'échelle V4, corps 15/22 en largeur contenue,
 * sections structurées par filet. Textes factuels uniquement.
 */

interface StaticPageProps {
  title: string;
  intro?: string;
  /** Mention plain sous le titre (ex. date de mise à jour réelle du texte). */
  meta?: string;
  children: ReactNode;
  /** Largeur du corps : "text" pour le légal, "wide" pour aide/étapes. */
  width?: "text" | "wide";
}

export const StaticPage = ({
  title,
  intro,
  meta,
  children,
  width = "text",
}: StaticPageProps) => (
  <div className="flex min-h-screen flex-col bg-background">
    <Header />
    <main className="container mx-auto flex-1 px-4 py-6 md:py-10">
      <div className={cn("mx-auto", width === "text" ? "max-w-3xl" : "max-w-4xl")}>
        <Link
          to="/"
          className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-ui font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Accueil
        </Link>
        <h1 className="text-page font-bold text-foreground md:text-page-lg">
          {title}
        </h1>
        {intro && (
          <p className="mt-2 max-w-2xl text-body text-muted-foreground">{intro}</p>
        )}
        {meta && <p className="mt-2 text-meta text-muted-foreground">{meta}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </main>
    <Footer />
  </div>
);

interface StaticSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
}

/** Section de page secondaire : titre 20/600 + filet, corps 15/22. */
export const StaticSection = ({ title, children, className }: StaticSectionProps) => (
  <section className={cn("mt-10 first:mt-0", className)}>
    <h2 className="section-rule text-section font-semibold text-foreground">
      {title}
    </h2>
    <div className="mt-4 space-y-3 text-body text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
      {children}
    </div>
  </section>
);

/** Liste plain à puces vertes, corps 15/22. */
export const StaticList = ({ items }: { items: string[] }) => (
  <ul className="space-y-2">
    {items.map((item) => (
      <li key={item} className="flex items-start gap-2.5">
        <span
          className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
          aria-hidden="true"
        />
        <span>{item}</span>
      </li>
    ))}
  </ul>
);

/** Coordonnées de contact réelles, en lignes lisibles (pas de carte décorative). */
export const StaticContactLines = ({
  lines,
}: {
  lines: { label: string; value: string; href?: string }[];
}) => (
  <dl className="divide-y divide-border rounded-lg border border-border bg-card">
    {lines.map((line) => (
      <div
        key={line.label}
        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3"
      >
        <dt className="text-meta font-medium text-muted-foreground">{line.label}</dt>
        <dd className="text-ui font-medium text-foreground">
          {line.href ? (
            <a
              href={line.href}
              className="text-primary underline-offset-4 hover:underline"
            >
              {line.value}
            </a>
          ) : (
            line.value
          )}
        </dd>
      </div>
    ))}
  </dl>
);
