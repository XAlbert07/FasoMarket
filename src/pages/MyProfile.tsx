import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  Check,
  ChevronRight,
  Eye,
  Heart,
  Leaf,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Monitor,
  Package,
  Phone,
  Plus,
  Smartphone,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ChangePasswordModal } from "@/components/security/ChangePasswordModal";
import { TwoFactorAuthModal } from "@/components/security/TwoFactorAuthModal";
import { ActiveSessionsModal } from "@/components/security/ActiveSessionsModal";
import { AvatarUploadModal } from "@/components/AvatarUploadModal";
import {
  ProfileSkeleton,
  ProfileStars,
  profileMemberSince,
} from "@/components/account/ProfileShared";
import { cn } from "@/lib/utils";
import { useAuthContext } from "@/contexts/AuthContext";
import { useListings } from "@/hooks/useListings";
import { useReviews } from "@/hooks/useReviews";
import {
  getEcoPreference,
  isEcoModeActive,
  setEcoPreference,
  subscribeEcoMode,
  type EcoPreference,
} from "@/lib/ecoMode";

interface ProfileFormData {
  full_name: string;
  phone: string;
  bio: string;
  location: string;
}

/**
 * Réglage mode éco-données (V5) : préférence locale auto/activé/désactivé.
 * En auto, le mode suit la connexion signalée par le navigateur
 * (économie de données ou 2G). État effectif affiché tel quel.
 */
const EcoModeSetting = () => {
  const [preference, setPreference] = useState<EcoPreference>(() =>
    getEcoPreference(),
  );
  const [active, setActive] = useState<boolean>(() => isEcoModeActive());

  useEffect(() => {
    const refresh = () => {
      setPreference(getEcoPreference());
      setActive(isEcoModeActive());
    };
    refresh();
    return subscribeEcoMode(refresh);
  }, []);

  const options: Array<{ value: EcoPreference; label: string }> = [
    { value: "auto", label: "Auto" },
    { value: "on", label: "Activé" },
    { value: "off", label: "Désactivé" },
  ];

  return (
    <section className="mt-10" aria-labelledby="profile-eco-title">
      <h2
        id="profile-eco-title"
        className="section-rule text-section font-semibold text-foreground"
      >
        Données mobiles
      </h2>
      <div className="mt-4 rounded-lg border border-border bg-card p-4 md:p-5">
        <div className="flex items-start gap-3">
          <Leaf className="mt-0.5 h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
          <div className="min-w-0 flex-1">
            <p className="text-ui font-semibold text-foreground">
              Mode éco-données{" "}
              <span className="font-medium text-muted-foreground">
                — {active ? "actif actuellement" : "inactif actuellement"}
              </span>
            </p>
            <p className="mt-0.5 text-meta text-muted-foreground">
              Images plus légères et chargement différé, pour les connexions
              lentes. En Auto, le mode s'active quand le navigateur signale
              une connexion 2G ou l'économie de données.
            </p>
          </div>
        </div>
        <div
          className="mt-4 grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/60 p-1"
          role="group"
          aria-label="Mode éco-données"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={preference === option.value}
              onClick={() => setEcoPreference(option.value)}
              className={cn(
                "min-h-11 rounded-md px-2 text-ui font-semibold transition-colors",
                preference === option.value
                  ? "bg-primary text-primary-foreground"
                  : "text-foreground hover:bg-card",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

/**
 * Mon profil (V4). Complétude calculée sur les champs réels du profil
 * (photo, nom, téléphone, ville, description). Statistiques issues des
 * annonces et avis réels uniquement : les anciens compteurs « favoris
 * reçus » et « messages reçus » affichés à 0 en dur ont été retirés.
 */
const MyProfile = () => {
  const { user, profile, updateProfile } = useAuthContext();
  const { listings, loading: listingsLoading, fetchUserListings } = useListings();
  const { reviews } = useReviews();

  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<ProfileFormData>>({});

  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [showSessionsModal, setShowSessionsModal] = useState(false);

  const [formData, setFormData] = useState<ProfileFormData>({
    full_name: "",
    phone: "",
    bio: "",
    location: "",
  });

  useEffect(() => {
    if (user?.id) fetchUserListings(user.id);
  }, [user?.id, fetchUserListings]);

  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || "",
        phone: profile.phone || "",
        bio: profile.bio || "",
        location: profile.location || "",
      });
    }
  }, [profile]);

  if (!user || !profile) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="container mx-auto flex-1 px-4 py-6">
          <div className="mx-auto max-w-4xl">
            <ProfileSkeleton />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const userReviews = reviews.filter(
    (review: { seller_id: string }) => review.seller_id === user.id
  );
  const averageRating =
    userReviews.length > 0
      ? userReviews.reduce(
          (sum: number, review: { rating: number }) => sum + review.rating,
          0
        ) / userReviews.length
      : 0;
  const activeListings = listings.filter((l) => l.status === "active").length;
  const totalViews = listings.reduce((sum, l) => sum + (l.views_count || 0), 0);
  const memberSince = profileMemberSince(profile.created_at);

  // Complétude : uniquement les champs réels, dans l'ordre d'utilité acheteur.
  const completeness = [
    { label: "Photo de profil", done: Boolean(profile.avatar_url), hint: "Ajoutez une photo pour être reconnu" },
    { label: "Nom complet", done: Boolean(profile.full_name?.trim()), hint: "Indiquez le nom affiché aux acheteurs" },
    { label: "Numéro de téléphone", done: Boolean(profile.phone?.trim()), hint: "Permet aux acheteurs de vous appeler" },
    { label: "Ville", done: Boolean(profile.location?.trim()), hint: "Aide les acheteurs proches de vous" },
    { label: "Description", done: Boolean(profile.bio?.trim()), hint: "Présentez votre activité en quelques lignes" },
  ];
  const doneCount = completeness.filter((item) => item.done).length;
  const completenessPercent = Math.round((doneCount / completeness.length) * 100);
  const missing = completeness.filter((item) => !item.done);

  const isDirty =
    formData.full_name !== (profile.full_name || "") ||
    formData.phone !== (profile.phone || "") ||
    formData.bio !== (profile.bio || "") ||
    formData.location !== (profile.location || "");

  const handleInputChange = (field: keyof ProfileFormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors: Partial<ProfileFormData> = {};
    if (!formData.full_name.trim()) {
      errors.full_name = "Le nom complet est requis.";
    } else if (formData.full_name.trim().length < 2) {
      errors.full_name = "Le nom doit contenir au moins 2 caractères.";
    }
    if (formData.phone.trim()) {
      const clean = formData.phone.replace(/[\s\-.]/g, "");
      if (!/^(\+226\d{8}|0\d{8})$/.test(clean)) {
        errors.phone = "Format invalide. Exemple : +226 70 12 34 56";
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSaving(true);
    setError("");
    setSuccess("");
    try {
      await updateProfile({
        full_name: formData.full_name.trim(),
        phone: formData.phone.trim(),
        bio: formData.bio.trim(),
        location: formData.location.trim(),
      });
      setSuccess("Profil enregistré.");
    } catch {
      setError("L'enregistrement a échoué. Vérifiez votre connexion et réessayez.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSecuritySuccess = () => {
    setError("");
    setSuccess("Opération réalisée avec succès.");
  };
  const handleSecurityError = (message: string) => {
    setSuccess("");
    setError(message);
  };

  const shortcuts = [
    { to: "/my-listings", icon: Package, label: "Mes annonces", detail: `${listings.length} publiée${listings.length !== 1 ? "s" : ""}, ${activeListings} active${activeListings !== 1 ? "s" : ""}` },
    { to: "/messages", icon: MessageCircle, label: "Messages", detail: "Conversations avec les acheteurs et vendeurs" },
    { to: "/favorites", icon: Heart, label: "Favoris", detail: "Annonces que vous avez enregistrées" },
    { to: `/seller-profile/${user.id}`, icon: Eye, label: "Voir mon profil public", detail: "Ce que les acheteurs voient" },
  ];

  const securityRows = [
    {
      icon: Lock,
      label: "Changer le mot de passe",
      detail: "Mot de passe actuel requis",
      onClick: () => setShowPasswordModal(true),
    },
    {
      icon: Smartphone,
      label: "Authentification à deux facteurs",
      detail: "Code supplémentaire à la connexion",
      onClick: () => setShow2FAModal(true),
    },
    {
      icon: Monitor,
      label: "Sessions actives",
      detail: "Appareils connectés à votre compte",
      onClick: () => setShowSessionsModal(true),
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="container mx-auto flex-1 px-4 py-6 md:py-8">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-page font-bold text-foreground md:text-page-lg">
              Mon profil
            </h1>
            <Button asChild variant="amber" className="min-h-11">
              <Link to="/publish">
                <Plus className="h-4 w-4" strokeWidth={2} />
                Publier une annonce
              </Link>
            </Button>
          </div>

          {success && (
            <Alert className="mt-4 border-primary/30 bg-primary/5">
              <Check className="h-4 w-4 text-primary" strokeWidth={2} />
              <AlertDescription className="text-body text-foreground">
                {success}
              </AlertDescription>
            </Alert>
          )}
          {error && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription className="text-body">{error}</AlertDescription>
            </Alert>
          )}

          {/* Identité + réponses réelles */}
          <section className="mt-6 rounded-lg border border-border bg-card p-4 md:p-5">
            <div className="flex flex-wrap items-start gap-4">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAvatarModal(true)}
                  aria-label="Changer ma photo de profil"
                  className="block rounded-full"
                >
                  <Avatar className="h-16 w-16 border border-border md:h-20 md:w-20">
                    <AvatarImage src={profile.avatar_url || undefined} alt="" />
                    <AvatarFallback className="bg-primary text-section font-bold text-primary-foreground">
                      {(profile.full_name || user.email || "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </button>
                <span
                  className="pointer-events-none absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm"
                  aria-hidden="true"
                >
                  <Camera className="h-3.5 w-3.5" strokeWidth={1.75} />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <h2 className="break-words text-section font-semibold text-foreground">
                  {profile.full_name || "Nom non renseigné"}
                </h2>
                {userReviews.length > 0 ? (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-ui text-muted-foreground">
                    <ProfileStars rating={averageRating} />
                    <span className="tnum font-semibold text-foreground">
                      {averageRating.toFixed(1).replace(".", ",")}
                    </span>
                    <span>
                      ({userReviews.length} avis)
                    </span>
                  </p>
                ) : (
                  <p className="mt-1 text-ui text-muted-foreground">
                    Aucun avis reçu pour le moment
                  </p>
                )}
                <div className="mt-2 space-y-1 text-ui text-muted-foreground">
                  <p className="flex items-center gap-2">
                    <Mail className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span className="break-all">{user.email}</span>
                  </p>
                  {profile.phone && (
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      <span className="tnum">{profile.phone}</span>
                    </p>
                  )}
                  {profile.location && (
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                      {profile.location}
                    </p>
                  )}
                  {memberSince && <p className="text-meta">{memberSince}</p>}
                </div>
              </div>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-4">
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Annonces actives</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {listingsLoading ? "…" : activeListings}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Annonces publiées</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {listingsLoading ? "…" : listings.length}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Vues de mes annonces</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {listingsLoading ? "…" : totalViews.toLocaleString("fr-FR")}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Note moyenne</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {userReviews.length > 0
                    ? `${averageRating.toFixed(1).replace(".", ",")} / 5`
                    : "—"}
                </dd>
              </div>
            </dl>
          </section>

          {/* Complétude réelle */}
          <section className="mt-8" aria-labelledby="profile-completeness-title">
            <div className="section-rule flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="profile-completeness-title"
                className="text-section font-semibold text-foreground"
              >
                Profil complété
              </h2>
              <span className="tnum text-meta font-medium text-muted-foreground">
                {doneCount} sur {completeness.length} · {completenessPercent} %
              </span>
            </div>
            <div
              className="mt-4 h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={completenessPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Complétude du profil"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300"
                style={{ width: `${completenessPercent}%` }}
              />
            </div>
            {missing.length === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-body text-foreground">
                <Check className="h-4 w-4 text-primary" strokeWidth={2} />
                Votre profil est complet : photo, nom, téléphone, ville et
                description sont renseignés.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
                {missing.map((item) => (
                  <li
                    key={item.label}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3"
                  >
                    <span className="text-ui font-medium text-foreground">
                      Il manque : {item.label.toLowerCase()}
                    </span>
                    <span className="text-meta text-muted-foreground">{item.hint}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Raccourcis tâches */}
          <section className="mt-10" aria-labelledby="profile-shortcuts-title">
            <h2
              id="profile-shortcuts-title"
              className="section-rule text-section font-semibold text-foreground"
            >
              Mes activités
            </h2>
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
              {shortcuts.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="flex min-h-11 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
                  >
                    <item.icon
                      className="h-5 w-5 shrink-0 text-primary"
                      strokeWidth={1.75}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui font-semibold text-foreground">
                        {item.label}
                      </span>
                      <span className="block truncate text-meta text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* Formulaire d'édition, visible sans modale */}
          <section className="mt-10" aria-labelledby="profile-edit-title">
            <h2
              id="profile-edit-title"
              className="section-rule text-section font-semibold text-foreground"
            >
              Informations du profil
            </h2>
            <form
              onSubmit={handleSaveProfile}
              className="mt-4 rounded-lg border border-border bg-card p-4 md:p-5"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name" className="text-ui font-medium">
                    Nom complet
                  </Label>
                  <Input
                    id="profile-name"
                    value={formData.full_name}
                    onChange={(e) => handleInputChange("full_name", e.target.value)}
                    placeholder="Votre nom complet"
                    autoComplete="name"
                    aria-invalid={Boolean(fieldErrors.full_name)}
                    className={cn(
                      "h-11 bg-card",
                      fieldErrors.full_name &&
                        "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                  {fieldErrors.full_name && (
                    <p role="alert" className="text-meta font-medium text-destructive">
                      {fieldErrors.full_name}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-phone" className="text-ui font-medium">
                    Téléphone
                  </Label>
                  <Input
                    id="profile-phone"
                    type="tel"
                    inputMode="tel"
                    value={formData.phone}
                    onChange={(e) => handleInputChange("phone", e.target.value)}
                    placeholder="+226 70 12 34 56"
                    autoComplete="tel"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={cn(
                      "h-11 bg-card",
                      fieldErrors.phone &&
                        "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                  {fieldErrors.phone ? (
                    <p role="alert" className="text-meta font-medium text-destructive">
                      {fieldErrors.phone}
                    </p>
                  ) : (
                    <p className="text-meta text-muted-foreground">
                      Visible par les acheteurs sur votre profil vendeur.
                    </p>
                  )}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="profile-location" className="text-ui font-medium">
                    Ville
                  </Label>
                  <Input
                    id="profile-location"
                    value={formData.location}
                    onChange={(e) => handleInputChange("location", e.target.value)}
                    placeholder="Ex. Koudougou, Ouagadougou, Bobo-Dioulasso"
                    autoComplete="address-level2"
                    className="h-11 bg-card"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="profile-bio" className="text-ui font-medium">
                    Description
                  </Label>
                  <Textarea
                    id="profile-bio"
                    value={formData.bio}
                    onChange={(e) => handleInputChange("bio", e.target.value)}
                    placeholder="Présentez votre activité : ce que vous vendez, vos quartiers de rencontre, vos horaires…"
                    rows={4}
                    className="resize-y bg-card text-base md:text-body"
                  />
                  <p className="tnum text-meta text-muted-foreground">
                    {formData.bio.length} caractère{formData.bio.length !== 1 ? "s" : ""}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={isSaving || !isDirty} className="min-h-11">
                  {isSaving ? "Enregistrement…" : "Enregistrer"}
                </Button>
                {isDirty && !isSaving && (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() =>
                      setFormData({
                        full_name: profile.full_name || "",
                        phone: profile.phone || "",
                        bio: profile.bio || "",
                        location: profile.location || "",
                      })
                    }
                  >
                    Annuler les modifications
                  </Button>
                )}
                {!isDirty && (
                  <span className="text-meta text-muted-foreground">
                    Aucune modification en attente.
                  </span>
                )}
              </div>
            </form>
          </section>

          <EcoModeSetting />

          {/* Sécurité : sections existantes conservées */}
          <section className="mt-10" aria-labelledby="profile-security-title">
            <h2
              id="profile-security-title"
              className="section-rule text-section font-semibold text-foreground"
            >
              Sécurité du compte
            </h2>
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
              {securityRows.map((row) => (
                <li key={row.label}>
                  <button
                    type="button"
                    onClick={row.onClick}
                    className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
                  >
                    <row.icon
                      className="h-5 w-5 shrink-0 text-primary"
                      strokeWidth={1.75}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui font-semibold text-foreground">
                        {row.label}
                      </span>
                      <span className="block text-meta text-muted-foreground">
                        {row.detail}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
      <Footer />

      <AvatarUploadModal
        isOpen={showAvatarModal}
        onClose={() => setShowAvatarModal(false)}
      />
      <ChangePasswordModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSuccess={handleSecuritySuccess}
        onError={handleSecurityError}
      />
      <TwoFactorAuthModal
        isOpen={show2FAModal}
        onClose={() => setShow2FAModal(false)}
        onSuccess={handleSecuritySuccess}
        onError={handleSecurityError}
      />
      <ActiveSessionsModal
        isOpen={showSessionsModal}
        onClose={() => setShowSessionsModal(false)}
        onSuccess={handleSecuritySuccess}
        onError={handleSecurityError}
      />
    </div>
  );
};

export default MyProfile;
