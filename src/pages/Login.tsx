import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthShell } from "@/components/auth/AuthShell";
import {
  AuthPasswordField,
  AuthTextField,
} from "@/components/auth/AuthPasswordField";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

type AuthMode = "login" | "register";

/**
 * Connexion / inscription (V4). Logique existante conservée (useAuth :
 * signIn, signUp, redirection vers la page d'origine, attente de
 * vérification email). Une seule mise en page : onglets clairs,
 * afficher/masquer le mot de passe, force à l'inscription, erreurs en
 * français près des champs. L'ancien double rendu mobile/desktop et
 * le lien cassé « /terms » ont été retirés.
 */
const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { signIn, signUp, loading, user } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [registerData, setRegisterData] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({
    login: { email: "", password: "" },
    register: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  // Redirection après connexion réussie, vers la page d'origine si connue.
  useEffect(() => {
    if (user && !loading) {
      const from = (location.state as { from?: string } | null)?.from;
      const timer = setTimeout(() => {
        navigate(from || "/", { replace: true });
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [user, loading, navigate, location.state]);

  // Rappel si une confirmation email est en attente (comportement existant).
  useEffect(() => {
    const pending = sessionStorage.getItem("signup_pending_verification");
    if (!pending) return;
    try {
      const data = JSON.parse(pending) as { email: string; timestamp: number };
      if (Date.now() - data.timestamp < 5 * 60 * 1000) {
        toast({
          title: "En attente de vérification",
          description: `Un email a été envoyé à ${data.email}. Cliquez sur le lien pour activer votre compte.`,
          duration: 8000,
        });
      } else {
        sessionStorage.removeItem("signup_pending_verification");
      }
    } catch {
      sessionStorage.removeItem("signup_pending_verification");
    }
  }, [toast]);

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const isValidBurkinaPhone = (phone: string) => {
    if (!phone) return true;
    const clean = phone.replace(/[\s\-.]/g, "");
    return /^(\+226\d{8}|0\d{8})$/.test(clean);
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setFormError("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = { email: "", password: "" };
    if (!loginData.email.trim()) next.email = "L'adresse email est requise.";
    else if (!isValidEmail(loginData.email.trim()))
      next.email = "Format d'email invalide. Exemple : nom@exemple.bf";
    if (!loginData.password) next.password = "Le mot de passe est requis.";
    setErrors((prev) => ({ ...prev, login: next }));
    if (next.email || next.password) return;

    setSubmitting(true);
    setFormError("");
    try {
      await signIn(loginData.email.trim(), loginData.password);
      // La redirection est gérée par l'effet ci-dessus.
    } catch {
      setFormError(
        "Connexion impossible. Vérifiez votre email et votre mot de passe, puis réessayez."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = { name: "", email: "", phone: "", password: "", confirmPassword: "" };
    if (!registerData.name.trim()) next.name = "Le nom complet est requis.";
    else if (registerData.name.trim().length < 2)
      next.name = "Le nom doit contenir au moins 2 caractères.";
    if (!registerData.email.trim()) next.email = "L'adresse email est requise.";
    else if (!isValidEmail(registerData.email.trim()))
      next.email = "Format d'email invalide. Exemple : nom@exemple.bf";
    if (registerData.phone && !isValidBurkinaPhone(registerData.phone))
      next.phone = "Format invalide. Exemple : +226 70 12 34 56";
    if (!registerData.password) next.password = "Le mot de passe est requis.";
    else if (registerData.password.length < 6)
      next.password = "Le mot de passe doit contenir au moins 6 caractères.";
    if (!registerData.confirmPassword)
      next.confirmPassword = "Confirmez votre mot de passe.";
    else if (registerData.password !== registerData.confirmPassword)
      next.confirmPassword = "Les mots de passe ne correspondent pas.";
    setErrors((prev) => ({ ...prev, register: next }));
    if (Object.values(next).some(Boolean)) return;

    setSubmitting(true);
    setFormError("");
    try {
      await signUp(
        registerData.email.trim(),
        registerData.password,
        registerData.name.trim(),
        registerData.phone.trim() || undefined
      );
    } catch {
      setFormError(
        "La création du compte a échoué. Vérifiez vos informations, ou connectez-vous si vous avez déjà un compte."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || loading;

  return (
    <AuthShell
      title={mode === "login" ? "Connexion" : "Créer un compte"}
      intro={
        mode === "login"
          ? "Retrouvez vos annonces, vos messages et vos favoris."
          : "Un compte pour publier des annonces et contacter les vendeurs."
      }
    >
      <div
        className="grid grid-cols-2 rounded-lg bg-muted p-1"
        role="tablist"
        aria-label="Connexion ou inscription"
      >
        {(
          [
            { value: "login", label: "Se connecter" },
            { value: "register", label: "Créer un compte" },
          ] as { value: AuthMode; label: string }[]
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={mode === tab.value}
            onClick={() => switchMode(tab.value)}
            className={cn(
              "min-h-11 rounded-md px-2 text-ui font-semibold transition-colors",
              mode === tab.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {formError && (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription className="text-body">{formError}</AlertDescription>
        </Alert>
      )}

      {mode === "login" ? (
        <form onSubmit={handleLogin} className="mt-5 space-y-4" noValidate>
          <AuthTextField
            id="login-email"
            label="Adresse email"
            type="email"
            value={loginData.email}
            onChange={(email) => setLoginData((prev) => ({ ...prev, email }))}
            placeholder="nom@exemple.bf"
            autoComplete="email"
            inputMode="email"
            error={errors.login.email}
            disabled={busy}
          />
          <AuthPasswordField
            id="login-password"
            label="Mot de passe"
            value={loginData.password}
            onChange={(password) => setLoginData((prev) => ({ ...prev, password }))}
            placeholder="Votre mot de passe"
            autoComplete="current-password"
            error={errors.login.password}
            disabled={busy}
          />
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-11 items-center text-ui font-medium text-primary underline-offset-4 hover:underline"
            >
              Mot de passe oublié ?
            </Link>
          </div>
          <Button type="submit" disabled={busy} className="min-h-11 w-full">
            {busy ? "Connexion en cours…" : "Se connecter"}
          </Button>
          <p className="text-center text-ui text-muted-foreground">
            Pas encore de compte ?{" "}
            <button
              type="button"
              onClick={() => switchMode("register")}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Créer un compte
            </button>
          </p>
        </form>
      ) : (
        <form onSubmit={handleRegister} className="mt-5 space-y-4" noValidate>
          <AuthTextField
            id="register-name"
            label="Nom complet"
            value={registerData.name}
            onChange={(name) => setRegisterData((prev) => ({ ...prev, name }))}
            placeholder="Votre nom complet"
            autoComplete="name"
            error={errors.register.name}
            disabled={busy}
          />
          <AuthTextField
            id="register-email"
            label="Adresse email"
            type="email"
            value={registerData.email}
            onChange={(email) => setRegisterData((prev) => ({ ...prev, email }))}
            placeholder="nom@exemple.bf"
            autoComplete="email"
            inputMode="email"
            error={errors.register.email}
            disabled={busy}
          />
          <AuthTextField
            id="register-phone"
            label="Téléphone (optionnel)"
            type="tel"
            value={registerData.phone}
            onChange={(phone) => setRegisterData((prev) => ({ ...prev, phone }))}
            placeholder="+226 70 12 34 56"
            autoComplete="tel"
            inputMode="tel"
            hint="Aide les acheteurs à vous joindre. Vous pourrez le modifier plus tard."
            error={errors.register.phone}
            disabled={busy}
          />
          <AuthPasswordField
            id="register-password"
            label="Mot de passe"
            value={registerData.password}
            onChange={(password) =>
              setRegisterData((prev) => ({ ...prev, password }))
            }
            placeholder="Au moins 6 caractères"
            autoComplete="new-password"
            error={errors.register.password}
            disabled={busy}
            showStrength
          />
          <AuthPasswordField
            id="register-confirm"
            label="Confirmer le mot de passe"
            value={registerData.confirmPassword}
            onChange={(confirmPassword) =>
              setRegisterData((prev) => ({ ...prev, confirmPassword }))
            }
            placeholder="Répétez le mot de passe"
            autoComplete="new-password"
            error={errors.register.confirmPassword}
            disabled={busy}
          />
          <Button type="submit" disabled={busy} className="min-h-11 w-full">
            {busy ? "Création du compte…" : "Créer mon compte"}
          </Button>
          <p className="text-center text-meta leading-relaxed text-muted-foreground">
            En créant un compte, vous acceptez les{" "}
            <Link
              to="/terms-of-service"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              conditions d'utilisation
            </Link>{" "}
            et la{" "}
            <Link
              to="/privacy-policy"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              politique de confidentialité
            </Link>
            .
          </p>
          <p className="text-center text-ui text-muted-foreground">
            Déjà un compte ?{" "}
            <button
              type="button"
              onClick={() => switchMode("login")}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Se connecter
            </button>
          </p>
        </form>
      )}
    </AuthShell>
  );
};

export default Login;
