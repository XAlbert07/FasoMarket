import { useState } from "react";
import { Eye, EyeOff, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Zone E (V4) — champ mot de passe partagé (connexion, inscription,
 * réinitialisation) : afficher/masquer, erreur près du champ, et
 * indicateur de force calculé localement (longueur + variété),
 * libellés plain. Aucun envoi réseau ici.
 */

export interface AuthPasswordStrength {
  /** 0 à 4 */
  score: number;
  label: string;
  checks: { label: string; ok: boolean }[];
}

export function authPasswordStrength(password: string): AuthPasswordStrength {
  const checks = [
    { label: "Au moins 8 caractères", ok: password.length >= 8 },
    { label: "Une majuscule et une minuscule", ok: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: "Un chiffre", ok: /\d/.test(password) },
    { label: "Un caractère spécial (! ? # …)", ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const score = checks.filter((c) => c.ok).length;
  const label =
    password.length === 0
      ? ""
      : score <= 1
        ? "Faible"
        : score === 2
          ? "Moyen"
          : score === 3
            ? "Bon"
            : "Fort";
  return { score, label, checks };
}

interface AuthPasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
  /** Affiche l'indicateur de force (inscription, réinitialisation). */
  showStrength?: boolean;
}

export const AuthPasswordField = ({
  id,
  label,
  value,
  onChange,
  error,
  autoComplete = "current-password",
  placeholder,
  disabled,
  showStrength = false,
}: AuthPasswordFieldProps) => {
  const [visible, setVisible] = useState(false);
  const strength = authPasswordStrength(value);
  const errorId = `${id}-error`;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-ui font-medium">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            "h-11 bg-card pr-11",
            error && "border-destructive focus-visible:ring-destructive"
          )}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          aria-pressed={visible}
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
        >
          {visible ? (
            <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.75} />
          ) : (
            <Eye className="h-[18px] w-[18px]" strokeWidth={1.75} />
          )}
        </button>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-meta font-medium text-destructive">
          {error}
        </p>
      )}

      {showStrength && value.length > 0 && (
        <div className="pt-1">
          <div
            className="flex items-center gap-2"
            role="img"
            aria-label={`Force du mot de passe : ${strength.label}`}
          >
            <div className="flex flex-1 gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    i < strength.score ? "bg-primary" : "bg-muted"
                  )}
                />
              ))}
            </div>
            <span className="text-meta font-semibold text-foreground">
              {strength.label}
            </span>
          </div>
          <ul className="mt-2 space-y-1">
            {strength.checks.map((check) => (
              <li
                key={check.label}
                className={cn(
                  "flex items-center gap-1.5 text-meta",
                  check.ok ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Check
                  className={cn("h-3.5 w-3.5 shrink-0", !check.ok && "opacity-30")}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                {check.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** Champ texte/email/téléphone au même système, erreur près du champ. */
interface AuthTextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  error?: string;
  hint?: string;
  autoComplete?: string;
  placeholder?: string;
  disabled?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}

export const AuthTextField = ({
  id,
  label,
  value,
  onChange,
  type = "text",
  error,
  hint,
  autoComplete,
  placeholder,
  disabled,
  inputMode,
}: AuthTextFieldProps) => {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-ui font-medium">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        inputMode={inputMode}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn(
          "h-11 bg-card",
          error && "border-destructive focus-visible:ring-destructive"
        )}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-meta font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-meta text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
};
