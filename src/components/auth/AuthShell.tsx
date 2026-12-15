import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Logo } from "@/components/Logo";

/**
 * Zone E (V4) — coquille des pages d'authentification : page centrée
 * sobre, logo, retour accueil. Le formulaire reste dans chaque page
 * (logique Supabase existante conservée).
 */
interface AuthShellProps {
  title: string;
  intro?: string;
  children: ReactNode;
}

export const AuthShell = ({ title, intro, children }: AuthShellProps) => (
  <div className="flex min-h-screen flex-col bg-background">
    <Header />
    <main className="container mx-auto flex flex-1 px-4 py-6 md:py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="mb-5 inline-flex min-h-11 items-center gap-1.5 text-ui font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Retour à l'accueil
        </Link>

        <div className="rounded-lg border border-border bg-card p-5 shadow-sm md:p-6">
          <div className="flex justify-center">
            <Logo />
          </div>
          <h1 className="mt-5 text-center text-page font-bold text-foreground">
            {title}
          </h1>
          {intro && (
            <p className="mt-1.5 text-center text-body text-muted-foreground">
              {intro}
            </p>
          )}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </main>
    <Footer />
  </div>
);
