import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthPasswordField } from "@/components/auth/AuthPasswordField";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useAuthContext } from "@/contexts/AuthContext";

/**
 * Réinitialisation du mot de passe (V4). Logique existante conservée :
 * session de récupération Supabase ou tokens dans l'URL, puis
 * supabase.auth.updateUser. Aucun token n'est journalisé.
 */
const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const { user, session } = useAuthContext();

  const [loading, setLoading] = useState(false);
  const [isValidToken, setIsValidToken] = useState<boolean | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const [initialCheckComplete, setInitialCheckComplete] = useState(false);
  const [formError, setFormError] = useState("");
  const [formData, setFormData] = useState({ password: "", confirmPassword: "" });
  const [validationErrors, setValidationErrors] = useState({
    password: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (initialCheckComplete) return;
    let cancelled = false;

    const checkTokenValidity = async () => {
      // Laisser Supabase traiter l'événement de récupération.
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (cancelled) return;

      if (session && user) {
        setIsValidToken(true);
        setInitialCheckComplete(true);
        return;
      }

      const accessToken = searchParams.get("access_token");
      const refreshToken = searchParams.get("refresh_token");
      if (accessToken && refreshToken) {
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (!cancelled) {
            setIsValidToken(!error && Boolean(data.session));
          }
        } catch {
          if (!cancelled) setIsValidToken(false);
        }
      } else if (!cancelled) {
        setIsValidToken(false);
      }
      if (!cancelled) setInitialCheckComplete(true);
    };

    checkTokenValidity();
    return () => {
      cancelled = true;
    };
  }, [searchParams, session, user, initialCheckComplete]);

  useEffect(() => {
    if (initialCheckComplete && session && user && isValidToken === null) {
      setIsValidToken(true);
    }
  }, [session, user, isValidToken, initialCheckComplete]);

  const validatePassword = (password: string): string => {
    if (!password) return "Le mot de passe est requis.";
    if (password.length < 6)
      return "Le mot de passe doit contenir au moins 6 caractères.";
    if (password.length > 128) return "Le mot de passe est trop long (128 caractères maximum).";
    if (!/[a-zA-Z]/.test(password))
      return "Le mot de passe doit contenir au moins une lettre.";
    return "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const passwordError = validatePassword(formData.password);
    const confirmError = !formData.confirmPassword
      ? "Confirmez votre nouveau mot de passe."
      : formData.password !== formData.confirmPassword
        ? "Les mots de passe ne correspondent pas."
        : "";
    setValidationErrors({ password: passwordError, confirmPassword: confirmError });
    if (passwordError || confirmError) return;

    setLoading(true);
    setFormError("");
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: formData.password,
      });
      if (updateError) throw updateError;
      setIsCompleted(true);
      toast({
        title: "Mot de passe modifié",
        description: "Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.",
      });
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.includes("session")) {
        setFormError("Votre session a expiré. Demandez un nouveau lien de réinitialisation.");
      } else if (message.includes("same_password")) {
        setFormError("Le nouveau mot de passe doit être différent de l'ancien.");
      } else if (message.includes("weak")) {
        setFormError("Ce mot de passe n'est pas assez solide. Ajoutez des caractères variés.");
      } else {
        setFormError("La mise à jour a échoué. Vérifiez votre connexion et réessayez.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (!initialCheckComplete || isValidToken === null) {
    return (
      <AuthShell title="Nouveau mot de passe">
        <div className="py-4 text-center" aria-busy="true">
          <div className="skeleton-pulse mx-auto h-11 w-full max-w-xs rounded-lg bg-muted" />
          <p className="mt-4 text-body text-muted-foreground">
            Vérification du lien de réinitialisation…
          </p>
        </div>
      </AuthShell>
    );
  }

  if (isCompleted) {
    return (
      <AuthShell title="Mot de passe modifié">
        <div className="text-center">
          <CheckCircle2
            className="mx-auto h-10 w-10 text-primary"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="mt-4 text-body text-muted-foreground">
            Votre mot de passe a été mis à jour. Vous allez être redirigé vers la
            page de connexion.
          </p>
          <Button asChild className="mt-6 min-h-11 w-full">
            <Link to="/login">Se connecter maintenant</Link>
          </Button>
        </div>
      </AuthShell>
    );
  }

  if (isValidToken === false) {
    return (
      <AuthShell title="Lien invalide ou expiré">
        <div className="text-center">
          <p className="text-body text-muted-foreground">
            Ce lien de réinitialisation ne fonctionne plus. Demandez un nouveau
            lien : il vous sera envoyé par email.
          </p>
          <div className="mt-6 space-y-2">
            <Button asChild className="min-h-11 w-full">
              <Link to="/forgot-password">Demander un nouveau lien</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 w-full">
              <Link to="/login">Retour à la connexion</Link>
            </Button>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Nouveau mot de passe"
      intro="Choisissez un mot de passe que vous n'utilisez pas sur un autre site."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <AuthPasswordField
          id="reset-password"
          label="Nouveau mot de passe"
          value={formData.password}
          onChange={(password) => setFormData((prev) => ({ ...prev, password }))}
          placeholder="Au moins 6 caractères"
          autoComplete="new-password"
          error={validationErrors.password}
          disabled={loading}
          showStrength
        />
        <AuthPasswordField
          id="reset-confirm"
          label="Confirmer le mot de passe"
          value={formData.confirmPassword}
          onChange={(confirmPassword) =>
            setFormData((prev) => ({ ...prev, confirmPassword }))
          }
          placeholder="Répétez le mot de passe"
          autoComplete="new-password"
          error={validationErrors.confirmPassword}
          disabled={loading}
        />
        {formError && (
          <Alert variant="destructive">
            <AlertDescription className="text-body">{formError}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={loading} className="min-h-11 w-full">
          {loading ? "Mise à jour en cours…" : "Enregistrer le nouveau mot de passe"}
        </Button>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;
