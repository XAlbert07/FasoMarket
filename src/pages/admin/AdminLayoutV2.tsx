import { Link, NavLink, Outlet } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Gavel,
  Package,
  Scale,
  Shield,
  Users,
} from "lucide-react";
import { Logo } from "@/components/Logo";
import { cn } from "@/lib/utils";
import { AdminDashboardProvider } from "@/pages/admin/AdminDashboardContext";

/**
 * Coquille admin (V4) : bandeau pine, navigation aux tokens, états
 * actifs verts. Seule la coquille est refondue ici ; les pages admin
 * internes ne sont pas touchées.
 */
const navItems = [
  { to: "/admin/moderation", label: "Modération", icon: Gavel },
  { to: "/admin/users", label: "Utilisateurs", icon: Users },
  { to: "/admin/listings", label: "Annonces", icon: Package },
  { to: "/admin/compliance", label: "Conformité", icon: Scale },
  { to: "/admin/insights", label: "Analyses", icon: BarChart3 },
];

const AdminLayoutV2 = () => (
  <AdminDashboardProvider>
    <div className="flex min-h-screen flex-col bg-background">
      <header className="bg-pine text-pine-foreground">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <Logo tone="light" markClassName="h-8 w-8" />
            <span
              className="hidden h-6 w-px bg-pine-foreground/25 sm:block"
              aria-hidden="true"
            />
            <p className="flex items-center gap-1.5 text-ui font-semibold">
              <Shield className="h-4 w-4" strokeWidth={1.75} />
              Console d'administration
            </p>
          </div>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-ui font-medium text-pine-foreground/85 transition-colors hover:text-pine-foreground"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            Retour au site
          </Link>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 px-4 py-5 md:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-6 lg:py-6">
        <aside className="self-start rounded-lg border border-border bg-card p-2 lg:sticky lg:top-6">
          <nav
            className="scrollbar-none flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible"
            aria-label="Sections d'administration"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3 text-ui font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )
                }
              >
                <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  </AdminDashboardProvider>
);

export default AdminLayoutV2;
