import { cn } from "@/lib/utils";

/**
 * Logo FasoMarket.
 * Fond clair : carré vert profond, F blanc, « Faso » vert.
 * Fond sombre (`tone="light"`, bandeau pine / footer) : carré ambre,
 * F vert très profond, wordmark clair — le F ambre est le point chaud
 * du bandeau, en écho au bouton Publier.
 */
export const LogoMark = ({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: "dark" | "light";
}) => (
  <svg viewBox="0 0 40 40" className={className} role="img" aria-label="FasoMarket">
    <rect
      width="40"
      height="40"
      rx="8"
      fill={tone === "light" ? "hsl(var(--amber))" : "hsl(var(--primary))"}
    />
    <path
      d="M14 29V11h13v4.2h-8.2v3.6h7v4h-7V29H14z"
      fill={tone === "light" ? "hsl(var(--pine))" : "#fff"}
    />
  </svg>
);

interface LogoProps {
  tone?: "dark" | "light";
  /** Conservé pour compatibilité des appels existants ; aucun slogan affiché. */
  withTagline?: boolean;
  className?: string;
  markClassName?: string;
}

export const Logo = ({
  tone = "dark",
  className,
  markClassName = "h-9 w-9",
}: LogoProps) => (
  <span className={cn("inline-flex items-center gap-2", className)}>
    <LogoMark tone={tone} className={cn("shrink-0", markClassName)} />
    <span
      className={cn(
        "text-section font-bold leading-none tracking-[-0.02em]",
        tone === "light" ? "text-pine-foreground" : "text-foreground"
      )}
    >
      <span className={tone === "light" ? "text-pine-foreground" : "text-primary"}>
        Faso
      </span>
      <span className={tone === "light" ? "text-pine-foreground/70" : undefined}>
        Market
      </span>
    </span>
  </span>
);

export default Logo;
