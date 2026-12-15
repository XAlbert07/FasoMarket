import { useState, useEffect, useMemo, memo, useCallback } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  User,
  LogOut,
  Settings,
  Plus,
  PlusCircle,
  ListIcon,
  Heart,
  MessageCircle,
  Home,
  Compass,
  Menu,
  Store,
} from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import PublishButton from "@/components/PublishButton";
import { Logo } from "@/components/Logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSearchTracking } from "@/hooks/usePopularSearches";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useCategories } from "@/hooks/useCategories";
import { cn } from "@/lib/utils";
import { SearchCombobox } from "@/components/search/SearchCombobox";
import { supabase } from "@/lib/supabase";
import { addRecentSearch } from "@/lib/searchStore";
import { syncAppBadge } from "@/lib/pwa";

/**
 * Pages sans barre de navigation basse mobile : authentification, admin,
 * formulaires plein écran et écrans qui ont déjà leur propre barre d'action
 * fixe en bas (détail annonce, profil vendeur, messagerie).
 */
const NO_BOTTOM_NAV_PREFIXES = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth",
  "/admin",
  "/publish",
  "/edit-listing",
  "/messages",
  "/listing/",
  "/seller-profile/",
];

export const Header = memo(() => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { categories } = useCategories();

  const { user, profile, signOut, loading } = useAuthContext();
  const [unreadCount, setUnreadCount] = useState(0);

  /*
   * Badge messages non lus : un simple count head sur `messages`
   * (receiver_id + read=false), rafraîchi au changement de page et au
   * retour sur l'onglet. useConversations est volontairement évité ici :
   * il charge 100 messages avec jointures, trop lourd pour le header.
   */
  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    const fetchUnread = async () => {
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", user.id)
        .eq("read", false)
        .eq("message_type", "user");
      if (!cancelled && !error) setUnreadCount(count ?? 0);
    };
    fetchUnread();
    window.addEventListener("focus", fetchUnread);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", fetchUnread);
    };
  }, [user?.id, location.pathname]);

  /*
   * Badge d'icône de l'application installée (V5) : même compteur que
   * le badge messages ci-dessus, même cadence (navigation/focus),
   * aucune requête en plus. Effacé à zéro et à la déconnexion
   * (unreadCount repasse à 0), silencieux si l'API est absente.
   */
  useEffect(() => {
    syncAppBadge(unreadCount);
  }, [unreadCount]);
  const { trackSearch } = useSearchTracking();
  const avatarUrl = useMemo(() => profile?.avatar_url || "", [profile?.avatar_url]);

  const showBottomNav = !NO_BOTTOM_NAV_PREFIXES.some((prefix) =>
    location.pathname.startsWith(prefix)
  );

  /*
   * Une seule recherche par écran : sur l'accueil, la recherche principale
   * (quoi + ville) est celle de la page ; sur /listings et /category/*,
   * c'est celle de la page annonces. Le header ne la duplique pas.
   * Partout ailleurs, la recherche du header reste disponible.
   */
  const showHeaderSearch =
    location.pathname !== "/" &&
    !location.pathname.startsWith("/listings") &&
    !location.pathname.startsWith("/category/");

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname, location.search]);

  /* Réserve la place de la barre basse pour ne jamais masquer le contenu */
  useEffect(() => {
    document.documentElement.classList.toggle("has-bottom-nav", showBottomNav);
    return () => document.documentElement.classList.remove("has-bottom-nav");
  }, [showBottomNav]);

  const launchSearch = useCallback(
    (rawQuery: string) => {
      const trimmedQuery = rawQuery.trim();
      if (!trimmedQuery) return;

      addRecentSearch(trimmedQuery);
      trackSearch({
        search_query: trimmedQuery,
        user_id: user?.id,
        source_page: "header",
        category_filter: undefined,
      }).catch((err) => {
        console.warn("Erreur tracking header (ignorée):", err);
      });

      navigate(`/listings?q=${encodeURIComponent(trimmedQuery)}`);
      setSearchQuery("");
    },
    [navigate, trackSearch, user?.id]
  );

  const handleSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      launchSearch(searchQuery);
    },
    [launchSearch, searchQuery]
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOut();
      navigate("/");
      setIsMenuOpen(false);
    } catch (error) {
      console.error("Erreur lors de la déconnexion:", error);
    }
  }, [signOut, navigate]);

  const handlePublish = useCallback(() => {
    if (!user) {
      navigate("/login", { state: { from: "/publish" } });
    } else {
      navigate("/publish");
    }
  }, [navigate, user]);

  const getUserInitials = useCallback(() => {
    if (profile?.full_name) {
      return profile.full_name
        .split(" ")
        .map((name) => name.charAt(0))
        .join("")
        .toUpperCase()
        .slice(0, 2);
    }
    return user?.email?.charAt(0).toUpperCase() || "U";
  }, [profile?.full_name, user?.email]);

  const isActive = (path: string) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  const bottomNavItems = [
    { label: "Accueil", icon: Home, to: "/", active: isActive("/") },
    { label: "Explorer", icon: Compass, to: "/listings", active: isActive("/listings") || isActive("/category") },
    { label: "Favoris", icon: Heart, to: "/favorites", active: isActive("/favorites") },
    {
      label: "Compte",
      icon: User,
      to: user ? "/my-profile" : "/login",
      active: isActive("/my-profile") || isActive("/my-listings"),
    },
  ];

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-pine text-pine-foreground shadow-sm">

        <div className="container mx-auto px-4">
          <div className="flex h-14 items-center gap-3 md:h-16 md:gap-6">
            <Link to="/" className="shrink-0" aria-label="FasoMarket — accueil">
              <Logo tone="light" markClassName="h-9 w-9" />
            </Link>

            {/* Recherche (desktop), sauf pages qui ont déjà la leur */}
            {showHeaderSearch && (
              <form onSubmit={handleSearch} className="hidden min-w-0 flex-1 md:block" role="search">
                <SearchCombobox
                  value={searchQuery}
                  onValueChange={setSearchQuery}
                  onSearch={launchSearch}
                  onSelectCategory={(cat) => {
                    setSearchQuery("");
                    navigate(cat.slug ? `/category/${cat.slug}` : `/listings?q=${encodeURIComponent(cat.name)}`);
                  }}
                  categories={categories}
                  className="max-w-xl"
                  inputClassName="h-11 rounded-lg border-transparent bg-white pr-[7.5rem] text-foreground placeholder:text-muted-foreground focus-visible:ring-amber"
                  rightSlot={
                    <Button
                      type="submit"
                      className="absolute right-1 top-1/2 h-9 -translate-y-1/2 px-4 text-ui"
                    >
                      Rechercher
                    </Button>
                  }
                />
              </form>
            )}

            {/* Liens de navigation quand la recherche est dans la page */}
            {!showHeaderSearch && (
              <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation">
                <Link
                  to="/listings"
                  className={cn(
                    "rounded-md px-3 py-2 text-nav font-medium text-pine-foreground/85 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground",
                    location.pathname.startsWith("/listings") &&
                      "font-semibold text-pine-foreground underline decoration-amber decoration-2 underline-offset-8"
                  )}
                >
                  Toutes les annonces
                </Link>
                <Link
                  to="/help-support"
                  className="rounded-md px-3 py-2 text-nav font-medium text-pine-foreground/85 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground"
                >
                  Aide
                </Link>
              </nav>
            )}

            <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-1.5">
              {/* Favoris / Messages (desktop) */}
              <Link
                to="/favorites"
                className="hidden min-h-11 flex-col items-center justify-center gap-0.5 rounded-md px-2.5 text-caption font-medium text-pine-foreground/85 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground lg:flex"
              >
                <Heart className="h-5 w-5" strokeWidth={1.75} />
                Favoris
              </Link>
              {user && (
                <Link
                  to="/messages"
                  aria-label={unreadCount > 0 ? `Messages, ${unreadCount} non lu${unreadCount > 1 ? "s" : ""}` : "Messages"}
                  className="relative hidden min-h-11 flex-col items-center justify-center gap-0.5 rounded-md px-2.5 text-caption font-medium text-pine-foreground/85 transition-colors hover:bg-pine-foreground/10 hover:text-pine-foreground lg:flex"
                >
                  <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
                  Messages
                  {unreadCount > 0 && (
                    <span className="tnum absolute right-0.5 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber px-1 text-caption font-bold leading-none text-amber-foreground">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Link>
              )}

              {/* Publier */}
              <div className="hidden md:block">
                <PublishButton variant="amber" size="default" className="h-11 px-4">
                  Publier
                  <span className="hidden xl:inline">une annonce</span>
                </PublishButton>
              </div>

              {loading ? (
                <div className="hidden h-9 w-9 animate-pulse rounded-full bg-pine-foreground/20 md:block" />
              ) : user && profile ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="hidden h-11 w-11 text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground md:inline-flex" aria-label="Mon compte">
                      <Avatar className="h-9 w-9 border border-pine-foreground/30">
                        <AvatarImage src={avatarUrl} alt={profile?.full_name || "Utilisateur"} loading="lazy" crossOrigin="anonymous" />
                        <AvatarFallback className="bg-pine-foreground text-meta font-semibold text-pine">
                          {getUserInitials()}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>

                  <DropdownMenuContent className="w-60 rounded-lg border border-border bg-card p-1 shadow-md" align="end">
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-ui font-semibold leading-5">{profile.full_name || "Utilisateur"}</p>
                        <p className="text-meta leading-[18px] text-muted-foreground">{user.email}</p>
                      </div>
                    </DropdownMenuLabel>

                    <DropdownMenuSeparator />

                    <DropdownMenuItem asChild>
                      <Link to="/my-profile" className="flex cursor-pointer items-center rounded-md">
                        <User className="mr-2 h-4 w-4" />
                        Mon profil
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/favorites" className="flex cursor-pointer items-center rounded-md">
                        <Heart className="mr-2 h-4 w-4" />
                        Mes favoris
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/messages" className="flex cursor-pointer items-center rounded-md">
                        <MessageCircle className="mr-2 h-4 w-4" />
                        Mes messages
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/my-listings" className="flex cursor-pointer items-center rounded-md">
                        <ListIcon className="mr-2 h-4 w-4" />
                        Mes annonces
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/publish" className="flex cursor-pointer items-center rounded-md">
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Créer une annonce
                      </Link>
                    </DropdownMenuItem>

                    {profile.role === "merchant" && (
                      <DropdownMenuItem asChild>
                        <Link to="/merchant-dashboard" className="flex cursor-pointer items-center rounded-md">
                          <Settings className="mr-2 h-4 w-4" />
                          Tableau de bord
                        </Link>
                      </DropdownMenuItem>
                    )}

                    {profile.role === "admin" && (
                      <DropdownMenuItem asChild>
                        <Link to="/admin-dashboard" className="flex cursor-pointer items-center rounded-md">
                          <Settings className="mr-2 h-4 w-4" />
                          Administration
                        </Link>
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuSeparator />

                    <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer rounded-md text-destructive focus:text-destructive">
                      <LogOut className="mr-2 h-4 w-4" />
                      Se déconnecter
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button variant="outline" className="hidden h-11 border-pine-foreground/40 bg-transparent px-4 text-pine-foreground hover:border-pine-foreground/70 hover:bg-pine-foreground/10 hover:text-pine-foreground md:inline-flex" asChild>
                  <Link to="/login">
                    <User className="h-[18px] w-[18px]" strokeWidth={1.75} />
                    Connexion
                  </Link>
                </Button>
              )}

              {/* Mobile : messages (si connecté) + menu */}
              <div className="flex items-center gap-0.5 md:hidden">
                {user && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="relative h-11 w-11 text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground"
                    asChild
                    aria-label={unreadCount > 0 ? `Mes messages, ${unreadCount} non lu${unreadCount > 1 ? "s" : ""}` : "Mes messages"}
                  >
                    <Link to="/messages">
                      <MessageCircle className="h-[22px] w-[22px]" strokeWidth={1.75} />
                      {unreadCount > 0 && (
                        <span className="tnum absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber px-1 text-caption font-bold leading-none text-amber-foreground">
                          {unreadCount > 99 ? "99+" : unreadCount}
                        </span>
                      )}
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground"
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  aria-label="Ouvrir le menu"
                >
                  <Menu className="h-[22px] w-[22px]" strokeWidth={1.75} />
                </Button>
              </div>
            </div>
          </div>

          {/* Recherche mobile, sauf pages qui ont déjà la leur */}
          {showHeaderSearch && (
            <form onSubmit={handleSearch} className="pb-3 md:hidden" role="search">
              <SearchCombobox
                value={searchQuery}
                onValueChange={setSearchQuery}
                onSearch={launchSearch}
                onSelectCategory={(cat) => {
                  setSearchQuery("");
                  navigate(cat.slug ? `/category/${cat.slug}` : `/listings?q=${encodeURIComponent(cat.name)}`);
                }}
                categories={categories}
                inputClassName="h-12 rounded-lg border-transparent bg-white pr-4 text-foreground placeholder:text-muted-foreground focus-visible:ring-amber"
              />
            </form>
          )}
        </div>

      </header>

      {/* Barre de navigation basse mobile */}
      {showBottomNav && (
        <nav
          className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card md:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          aria-label="Navigation principale"
        >
          <div className="grid h-16 grid-cols-5 items-stretch px-1">
            {bottomNavItems.slice(0, 2).map((item) => (
              <BottomNavLink key={item.label} {...item} />
            ))}

            <button
              type="button"
              onClick={handlePublish}
              className="flex min-h-12 flex-col items-center justify-center gap-0.5"
              aria-label="Publier une annonce"
            >
              <span className="flex h-7 w-12 items-center justify-center rounded-lg bg-amber text-amber-foreground">
                <Plus className="h-5 w-5" strokeWidth={2} />
              </span>
              <span className="text-caption font-semibold leading-4 text-foreground">Publier</span>
            </button>

            {bottomNavItems.slice(2).map((item) => (
              <BottomNavLink key={item.label} {...item} />
            ))}
          </div>
        </nav>
      )}

      <Sheet open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <SheetContent
          side="bottom"
          className="z-[55] h-[84vh] rounded-t-xl border-t border-border bg-card px-0 pb-0 pt-8 md:hidden"
        >
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
          <SheetTitle className="sr-only">Menu mobile</SheetTitle>

          <div className="flex h-full flex-col">
            <div className="border-b border-border px-4 pb-4">
              {user && profile ? (
                <div className="flex items-center gap-3">
                  <Avatar className="h-11 w-11 border border-border">
                    <AvatarImage src={avatarUrl} alt={profile?.full_name || "Utilisateur"} loading="lazy" crossOrigin="anonymous" />
                    <AvatarFallback className="bg-primary text-meta font-semibold text-primary-foreground">
                      {getUserInitials()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="text-body font-semibold">{profile.full_name || "Utilisateur"}</p>
                    <p className="truncate text-meta text-muted-foreground">{user.email}</p>
                  </div>
                  <Button variant="amber" size="sm" className="ml-auto shrink-0" asChild>
                    <Link to="/publish" onClick={() => setIsMenuOpen(false)}>
                      Publier
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-body font-semibold">Votre compte</p>
                  <p className="text-ui text-muted-foreground">
                    Connectez-vous pour publier une annonce et contacter les vendeurs.
                  </p>
                  <Button asChild className="h-11 w-full">
                    <Link to="/login" onClick={() => setIsMenuOpen(false)}>
                      Se connecter
                    </Link>
                  </Button>
                </div>
              )}
            </div>

            <nav className="flex-1 space-y-6 overflow-y-auto px-4 py-4 text-body">
              {categories.length > 0 && (
                <div>
                  <p className="mb-2 px-1 text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Catégories
                  </p>
                  <div className="space-y-0.5">
                    {categories.slice(0, 8).map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        onClick={() => setIsMenuOpen(false)}
                        className="flex h-12 items-center justify-between rounded-lg px-3 font-medium hover:bg-muted"
                      >
                        <span>{cat.name}</span>
                        <span className="tnum text-meta text-muted-foreground">
                          {cat.count}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 px-1 text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Explorer
                </p>
                <div className="space-y-1">
                  <Link to="/" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                    <Home className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                    Accueil
                  </Link>
                  <Link to="/listings" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                    <Compass className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                    Toutes les annonces
                  </Link>
                  <Link to="/publish" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium text-foreground hover:bg-muted">
                    <PlusCircle className="mr-3 h-5 w-5" strokeWidth={1.75} />
                    Publier une annonce
                  </Link>
                </div>
              </div>

              {user && profile ? (
                <div>
                  <p className="mb-2 px-1 text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    Mon compte
                  </p>
                  <div className="space-y-1">
                    <Link to="/my-profile" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                      <User className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                      Mon profil
                    </Link>
                    <Link to="/my-listings" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                      <ListIcon className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                      Mes annonces
                    </Link>
                    <Link to="/favorites" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                      <Heart className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                      Mes favoris
                    </Link>
                    <Link to="/messages" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                      <MessageCircle className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                      Messages
                    </Link>
                    {profile.role === "merchant" && (
                      <Link to="/merchant-dashboard" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                        <Store className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                        Tableau de bord vendeur
                      </Link>
                    )}
                    {profile.role === "admin" && (
                      <Link to="/admin-dashboard" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                        <Settings className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                        Administration
                      </Link>
                    )}
                  </div>
                </div>
              ) : null}

              <div>
                <p className="mb-2 px-1 text-caption font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Support
                </p>
                <div className="space-y-1">
                  <Link to="/help-support" onClick={() => setIsMenuOpen(false)} className="flex h-12 items-center rounded-lg px-3 font-medium hover:bg-muted">
                    <Settings className="mr-3 h-5 w-5 text-muted-foreground" strokeWidth={1.75} />
                    Aide et support
                  </Link>
                </div>
              </div>
            </nav>

            {user && profile ? (
              <div className="border-t border-border bg-card p-4">
                <Button
                  variant="ghost"
                  className="h-12 w-full justify-start font-medium text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={handleSignOut}
                >
                  <LogOut className="mr-3 h-5 w-5" strokeWidth={1.75} />
                  Se déconnecter
                </Button>
              </div>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
});

Header.displayName = "Header";

function BottomNavLink({
  label,
  icon: Icon,
  to,
  active,
}: {
  label: string;
  icon: typeof Home;
  to: string;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-12 flex-col items-center justify-center gap-0.5 transition-colors",
        active ? "text-primary" : "text-muted-foreground active:text-primary"
      )}
    >
      <span className="flex h-7 items-center justify-center">
        <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2 : 1.75} />
      </span>
      <span className={cn("text-caption leading-4", active ? "font-semibold" : "font-medium")}>
        {label}
      </span>
    </Link>
  );
}
