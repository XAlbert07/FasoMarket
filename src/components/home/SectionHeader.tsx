import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  /** Conservé pour compatibilité ; plus aucun libellé décoratif affiché. */
  eyebrow?: string;
  title: string;
  href?: string;
  linkLabel?: string;
  /** Filet structurant sous le titre (identité V4), actif par défaut. */
  rule?: boolean;
  className?: string;
}

export const SectionHeader = ({
  title,
  href,
  linkLabel = "Voir tout",
  rule = true,
  className,
}: SectionHeaderProps) => (
  <div
    className={cn(
      "mb-4 flex items-baseline justify-between gap-4",
      rule && "section-rule",
      className
    )}
  >
    <h2 className="text-section font-semibold text-foreground">
      {title}
    </h2>
    {href && (
      <Link
        to={href}
        className="shrink-0 text-ui font-medium text-foreground underline-offset-4 hover:underline"
      >
        {linkLabel}
      </Link>
    )}
  </div>
);
