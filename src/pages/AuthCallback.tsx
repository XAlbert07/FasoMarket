import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AuthShell } from "@/components/auth/AuthShell";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";

/**
 * Retour de vérification email (V4). Lit les paramètres en query et en
 * fragment d'URL (les deux formes renvoyées par Supabase selon la
 * configuration), confirme la session, puis redirige. Aucun token
 * n'est journalisé ni affiché.
 */
const AuthCallback = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const type = query.get("type") || hash.get("type");
    const hasToken = Boolean(
      query.get("access_token") || hash.get("access_token") || query.get("code")
    );

    if (type === "recovery") {
      navigate("/reset-password", { replace: true });
      return;
    }

    if (!hasToken && type !== "signup") {
      navigate("/", { replace: true });
      return;
    }

    const verify = async () => {
      try {
        // Laisser le client Supabase établir la session depuis l'URL.
        await new Promise((resolve) => setTimeout(resolve, 400));
        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session) {
          toast({
            title: "Vérification impossible",
            description:
              "Le lien a peut-être expiré. Connectez-vous, ou demandez un nouvel email de confirmation.",
            variant: "destructive",
          });
          navigate("/login", { replace: true });
          return;
        }
        sessionStorage.removeItem("signup_pending_verification");
        toast({
          title: "Email vérifié",
          description: "Votre compte est actif. Bienvenue sur FasoMarket.",
        });
        setTimeout(() => navigate("/", { replace: true }), 1200);
      } catch {
        navigate("/login", { replace: true });
      }
    };

    verify();
  }, [navigate, toast]);

  return (
    <AuthShell title="Vérification de votre email">
      <div className="py-4 text-center" aria-busy="true">
        <div className="skeleton-pulse mx-auto h-11 w-full max-w-xs rounded-lg bg-muted" />
        <p className="mt-4 text-body text-muted-foreground">
          Un instant, nous confirmons votre compte…
        </p>
      </div>
    </AuthShell>
  );
};

export default AuthCallback;
