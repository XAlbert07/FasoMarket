import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthTextField } from "@/components/auth/AuthPasswordField";
import { supabase } from "@/lib/supabase";

/**
 * Mot de passe oublié (V4). Envoi réel via Supabase
 * (resetPasswordForEmail, redirection vers /reset-password).
 * Confirmation claire et prudente : on ne révèle pas si l'adresse
 * correspond à un compte.
 */
const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const sendResetEmail = async () => {
    const redirectUrl = `${window.location.origin}/reset-password`;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl,
    });
    if (!resetError) return true;
    if (resetError.message.includes("Email not confirmed")) {
      setError(
        "Votre email n'a pas encore été confirmé. Vérifiez votre boîte mail pour le lien de confirmation."
      );
    } else if (
      resetError.message.includes("not found") ||
      resetError.message.includes("user_not_found")
    ) {
      // Sécurité : même confirmation que si le compte existait.
      return true;
    } else if (resetError.message.includes("rate limit")) {
      setError("Trop de demandes envoyées. Patientez quelques minutes avant de réessayer.");
    } else if (resetError.message.includes("Invalid email")) {
      setFieldError("Cette adresse email n'est pas valide.");
    } else {
      setError("L'envoi a échoué. Vérifiez votre connexion et réessayez.");
    }
    return false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setFieldError("L'adresse email est requise.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setFieldError("Format d'email invalide. Exemple : nom@exemple.bf");
      return;
    }
    setEmail(trimmed);
    setFieldError("");
    setError("");
    setIsLoading(true);
    try {
      if (await sendResetEmail()) setSuccess(true);
    } catch {
      setError("Une erreur technique est survenue. Réessayez dans quelques instants.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setIsLoading(true);
    try {
      await sendResetEmail();
    } catch {
      setError("Une erreur technique est survenue. Réessayez dans quelques instants.");
    } finally {
      setIsLoading(false);
    }
  };

  if (success) {
    return (
      <AuthShell title="Email envoyé">
        <div className="text-center">
          <CheckCircle2
            className="mx-auto h-10 w-10 text-primary"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="mt-4 text-body text-muted-foreground">
            Si l'adresse <strong className="font-semibold text-foreground">{email}</strong>{" "}
            correspond à un compte FasoMarket, vous recevrez un email avec un lien
            pour choisir un nouveau mot de passe.
          </p>
          <p className="mt-3 text-ui text-muted-foreground">
            Pensez à vérifier le dossier spam. Le lien n'est valable que pour une
            durée limitée : utilisez-le dès réception.
          </p>
          {error && (
            <Alert variant="destructive" className="mt-4 text-left">
              <AlertDescription className="text-body">{error}</AlertDescription>
            </Alert>
          )}
          <div className="mt-6 space-y-2">
            <Button asChild className="min-h-11 w-full">
              <Link to="/login">Retour à la connexion</Link>
            </Button>
            <Button
              variant="outline"
              className="min-h-11 w-full"
              onClick={handleResend}
              disabled={isLoading}
            >
              {isLoading ? "Envoi en cours…" : "Renvoyer l'email"}
            </Button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      intro="Indiquez l'adresse email de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthTextField
          id="forgot-email"
          label="Adresse email"
          type="email"
          value={email}
          onChange={(value) => {
            setEmail(value);
            setFieldError("");
          }}
          placeholder="nom@exemple.bf"
          autoComplete="email"
          inputMode="email"
          error={fieldError}
          disabled={isLoading}
        />
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="text-body">{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={isLoading} className="min-h-11 w-full">
          {isLoading ? "Envoi en cours…" : "Envoyer le lien de réinitialisation"}
        </Button>
      </form>
      <p className="mt-5 text-center text-ui text-muted-foreground">
        Vous vous souvenez de votre mot de passe ?{" "}
        <Link
          to="/login"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
};

export default ForgotPassword;
