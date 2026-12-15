import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, Eye, Loader2, MapPin, Phone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import ListingPreview from "@/components/ListingPreview";
import PhotoManager from "./PhotoManager";
import LivePreviewCard from "./LivePreviewCard";
import PriceHint from "./PriceHint";
import QualityScore from "./QualityScore"; // V5 zone 4 : score qualité en direct
import {
  BURKINA_CITIES, CATEGORIES, DESCRIPTION_MAX, STEP_FIELDS, STEP_LABELS, TITLE_MAX,
  firstInvalidStep, stepIsValid, validateForm,
  type ListingField, type ListingFormData, type PhotoItem,
} from "./publishForm";

export interface ListingFormWizardProps {
  mode: "publish" | "edit";
  formData: ListingFormData;
  onFieldChange: (field: ListingField, value: string) => void;
  photos: PhotoItem[];
  onPhotosChange: (photos: PhotoItem[]) => void;
  /** Appelé uniquement quand tout le formulaire est valide. */
  onSubmit: () => void | Promise<void>;
  submitting: boolean;
  /** Libellé pendant l'envoi, ex. « Publication en cours… ». */
  submittingLabel: string;
  /** Blocage supplémentaire de l'envoi (ex. aucune modification en édition). */
  submitDisabled?: boolean;
  submitDisabledReason?: string;
  sellerName?: string;
  excludeListingId?: string;
  /** Bandeau au-dessus du parcours (brouillon, modifications non sauvegardées…). */
  banner?: ReactNode;
}

const STEP_INTROS = [
  "La première photo sert de couverture dans les listes.",
  "Titre, description, catégorie et état de l'article.",
  "Prix, ville et numéro où les acheteurs vous joignent.",
  "Vérifiez votre annonce avant de la publier.",
];

/**
 * Parcours en 4 étapes partagé par Publier et Éditer :
 * 1 Photos, 2 Détails, 3 Prix et lieu, 4 Aperçu.
 * Validation par étape, aperçu en direct (colonne desktop, bascule mobile),
 * actions au pouce sur mobile.
 */
const ListingFormWizard = ({
  mode, formData, onFieldChange, photos, onPhotosChange,
  onSubmit, submitting, submittingLabel, submitDisabled = false,
  submitDisabledReason, sellerName, excludeListingId, banner,
}: ListingFormWizardProps) => {
  const [step, setStep] = useState(0);
  const [maxVisited, setMaxVisited] = useState(0);
  const [touched, setTouched] = useState<Partial<Record<ListingField, boolean>>>({});
  const [attempted, setAttempted] = useState<boolean[]>([false, false, false, false]);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showFullPreview, setShowFullPreview] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const errors = useMemo(
    () => validateForm(formData, photos.length),
    [formData, photos.length],
  );

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [step]);

  const errorFor = (field: ListingField | "photos"): string | undefined => {
    if (!errors[field]) return undefined;
    if (field === "photos") return attempted[0] ? errors.photos : undefined;
    const fieldStep = STEP_FIELDS.findIndex((fields) => fields.includes(field));
    return touched[field] || attempted[fieldStep] ? errors[field] : undefined;
  };

  const markTouched = (field: ListingField) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const goToStep = (target: number) => {
    setStep(target);
    setMaxVisited((prev) => Math.max(prev, target));
  };

  const canClickStep = (index: number) =>
    index <= maxVisited ||
    STEP_FIELDS.slice(0, index).every((_, i) => stepIsValid(errors, i));

  const focusFirstError = (stepIndex: number) => {
    const field = STEP_FIELDS[stepIndex].find((f) => errors[f]);
    if (field && field !== "photos") {
      window.setTimeout(() => document.getElementById(`field-${field}`)?.focus(), 50);
    }
  };

  const handleContinue = () => {
    if (!stepIsValid(errors, step)) {
      setAttempted((prev) => prev.map((v, i) => (i === step ? true : v)));
      focusFirstError(step);
      return;
    }
    goToStep(Math.min(step + 1, 3));
  };

  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (step < 3) {
      handleContinue(); // Entrée dans un champ = avancer, jamais publier trop tôt
      return;
    }
    const invalid = firstInvalidStep(errors);
    if (invalid < 3) {
      setAttempted([true, true, true, true]);
      goToStep(invalid);
      focusFirstError(invalid);
      return;
    }
    void onSubmit();
  };

  const price = Number(formData.price);
  const formattedPrice =
    formData.price.trim() && Number.isFinite(price) && price > 0
      ? `${price.toLocaleString("fr-FR").replace(/,/g, " ")} F CFA`
      : null;

  const inputClass = (field: ListingField) =>
    cn(
      "h-11 text-base md:text-body",
      errorFor(field) && "border-destructive focus-visible:ring-destructive",
    );

  const fieldError = (field: ListingField) =>
    errorFor(field) ? (
      <p role="alert" className="mt-1.5 text-meta font-medium text-destructive">
        {errorFor(field)}
      </p>
    ) : null;

  const counter = (value: string, max: number) => (
    <span
      className={cn(
        "tnum text-meta",
        value.length >= max ? "font-semibold text-destructive" : "text-muted-foreground",
      )}
    >
      {value.length}/{max}
    </span>
  );

  return (
    <div ref={topRef} className="scroll-mt-24">
      {banner}

      {/* Progression */}
      <ol className="mb-2 flex items-start" aria-label="Étapes du formulaire">
        {STEP_LABELS.map((label, index) => {
          const done =
            index < step ||
            (index < 3 && index <= maxVisited && stepIsValid(errors, index) && index !== step);
          const current = index === step;
          const clickable = canClickStep(index) && !current;
          return (
            <li key={label} className={cn("flex items-start", index < 3 && "flex-1")}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => goToStep(index)}
                aria-current={current ? "step" : undefined}
                className={cn(
                  "flex min-h-11 flex-col items-center gap-1 px-1 text-center",
                  clickable ? "cursor-pointer" : "cursor-default",
                )}
              >
                <span
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border text-ui font-semibold transition-colors",
                    current && "border-primary bg-primary text-primary-foreground",
                    !current && done && "border-primary bg-primary/10 text-primary",
                    !current && !done && "border-border bg-card text-muted-foreground",
                  )}
                >
                  {done ? <Check className="h-4 w-4" strokeWidth={2.25} /> : index + 1}
                </span>
                <span
                  className={cn(
                    "text-caption leading-tight sm:text-meta",
                    current ? "font-semibold text-foreground" : "text-muted-foreground",
                  )}
                >
                  {label}
                </span>
              </button>
              {index < 3 && (
                <span
                  aria-hidden
                  className={cn(
                    "mx-1 mt-4 h-0.5 flex-1 rounded",
                    index < step ? "bg-primary" : "bg-border",
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
      <div
        className="mb-5 h-1 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={4}
        aria-valuenow={step + 1}
        aria-label={`Étape ${step + 1} sur 4 : ${STEP_LABELS[step]}`}
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${((step + 1) / 4) * 100}%` }}
        />
      </div>

      {/* Aperçu mobile : bascule */}
      <div className="mb-4 lg:hidden">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-between text-button font-semibold"
          onClick={() => setShowMobilePreview((v) => !v)}
          aria-expanded={showMobilePreview}
        >
          <span className="flex items-center gap-2">
            <Eye className="h-4 w-4" strokeWidth={1.75} />
            Aperçu en direct
          </span>
          <ChevronDown
            className={cn("h-4 w-4 transition-transform", showMobilePreview && "rotate-180")}
            strokeWidth={1.75}
          />
        </Button>
        {showMobilePreview && (
          <div className="mx-auto mt-3 max-w-sm">
            <LivePreviewCard formData={formData} photos={photos} sellerName={sellerName} />
          </div>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <form onSubmit={handleFinalSubmit} noValidate>
          <section className="rounded-lg border border-border bg-card p-4 shadow-sm sm:p-6">
            <h2 className="section-rule text-section font-semibold text-foreground">
              {STEP_LABELS[step]}
            </h2>
            <p className="mb-5 mt-2 text-meta text-muted-foreground">
              {mode === "edit" && step === 3
                ? "Vérifiez vos modifications avant de les sauvegarder."
                : STEP_INTROS[step]}
            </p>

            {step === 0 && (
              <PhotoManager
                photos={photos}
                onChange={onPhotosChange}
                disabled={submitting}
                error={errorFor("photos")}
              />
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <Label htmlFor="field-title" className="text-ui font-medium">
                      Titre de l'annonce *
                    </Label>
                    {counter(formData.title, TITLE_MAX)}
                  </div>
                  <Input
                    id="field-title"
                    value={formData.title}
                    maxLength={TITLE_MAX}
                    placeholder="Ex : iPhone 13, 128 Go, très bon état"
                    onChange={(e) => onFieldChange("title", e.target.value)}
                    onBlur={() => markTouched("title")}
                    aria-invalid={Boolean(errorFor("title"))}
                    className={inputClass("title")}
                  />
                  {fieldError("title") ?? (
                    <p className="mt-1.5 text-meta text-muted-foreground">
                      Précis et concret : marque, modèle, taille ou capacité.
                    </p>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <Label htmlFor="field-description" className="text-ui font-medium">
                      Description *
                    </Label>
                    {counter(formData.description, DESCRIPTION_MAX)}
                  </div>
                  <Textarea
                    id="field-description"
                    value={formData.description}
                    maxLength={DESCRIPTION_MAX}
                    rows={6}
                    placeholder="État, caractéristiques, accessoires inclus, raison de la vente…"
                    onChange={(e) => onFieldChange("description", e.target.value)}
                    onBlur={() => markTouched("description")}
                    aria-invalid={Boolean(errorFor("description"))}
                    className={cn(
                      "resize-y text-base md:text-body",
                      errorFor("description") && "border-destructive focus-visible:ring-destructive",
                    )}
                  />
                  {fieldError("description")}
                </div>

                <div>
                  <Label htmlFor="field-category" className="mb-1.5 block text-ui font-medium">
                    Catégorie *
                  </Label>
                  <Select
                    value={formData.category || undefined}
                    onValueChange={(value) => {
                      onFieldChange("category", value);
                      markTouched("category");
                    }}
                  >
                    <SelectTrigger
                      id="field-category"
                      aria-invalid={Boolean(errorFor("category"))}
                      className={cn(
                        "h-11 text-base md:text-body",
                        errorFor("category") && "border-destructive",
                      )}
                    >
                      <SelectValue placeholder="Choisir une catégorie" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((category) => (
                        <SelectItem key={category.id} value={category.name}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldError("category")}
                </div>

                <div>
                  <span className="mb-1.5 block text-ui font-medium">État de l'article</span>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="État de l'article">
                    {(
                      [
                        { value: "new", label: "Neuf", hint: "Jamais utilisé" },
                        { value: "used", label: "Occasion", hint: "Déjà utilisé" },
                      ] as const
                    ).map((option) => {
                      const selected = formData.condition === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => onFieldChange("condition", option.value)}
                          className={cn(
                            "min-h-11 rounded-lg border px-3 py-2.5 text-left transition-colors",
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border bg-card hover:border-primary/50",
                          )}
                        >
                          <span className="flex items-center justify-between text-body font-semibold text-foreground">
                            {option.label}
                            {selected && <Check className="h-4 w-4 text-primary" strokeWidth={2.25} />}
                          </span>
                          <span className="text-meta text-muted-foreground">{option.hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <Label htmlFor="field-price" className="mb-1.5 block text-ui font-medium">
                    Prix (F CFA) *
                  </Label>
                  <Input
                    id="field-price"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={formData.price}
                    placeholder="Ex : 450000"
                    onChange={(e) =>
                      onFieldChange("price", e.target.value.replace(/[^\d]/g, ""))
                    }
                    onBlur={() => markTouched("price")}
                    aria-invalid={Boolean(errorFor("price"))}
                    className={cn(inputClass("price"), "tnum")}
                  />
                  {fieldError("price") ??
                    (formattedPrice && (
                      <p className="tnum mt-1.5 text-meta text-muted-foreground">
                        Soit {formattedPrice}
                      </p>
                    ))}
                  <PriceHint categoryName={formData.category} excludeListingId={excludeListingId} />
                </div>

                <div>
                  <Label htmlFor="field-location" className="mb-1.5 block text-ui font-medium">
                    Ville / quartier *
                  </Label>
                  <div className="relative">
                    <MapPin
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                    <Input
                      id="field-location"
                      value={formData.location}
                      placeholder="Ex : Koudougou, secteur 10"
                      onChange={(e) => onFieldChange("location", e.target.value)}
                      onBlur={() => markTouched("location")}
                      aria-invalid={Boolean(errorFor("location"))}
                      className={cn(inputClass("location"), "pl-9")}
                    />
                  </div>
                  {fieldError("location") ?? (
                    <p className="mt-1.5 text-meta text-muted-foreground">
                      Précisez le quartier pour faciliter la rencontre avec l'acheteur.
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {BURKINA_CITIES.slice(0, 8).map((city) => (
                      <button
                        key={city}
                        type="button"
                        onClick={() => {
                          onFieldChange("location", city);
                          markTouched("location");
                        }}
                        className={cn(
                          "min-h-9 rounded-full border px-3 text-meta font-medium transition-colors",
                          formData.location === city
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-foreground hover:border-primary/50",
                        )}
                      >
                        {city}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="field-phone" className="mb-1.5 block text-ui font-medium">
                    Numéro de téléphone *
                  </Label>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                    <Input
                      id="field-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={formData.phone}
                      placeholder="+226 70 12 34 56"
                      onChange={(e) => onFieldChange("phone", e.target.value)}
                      onBlur={() => markTouched("phone")}
                      aria-invalid={Boolean(errorFor("phone"))}
                      className={cn(inputClass("phone"), "pl-9")}
                    />
                  </div>
                  {fieldError("phone") ?? (
                    <p className="mt-1.5 text-meta text-muted-foreground">
                      Visible par les acheteurs pour vous contacter.
                    </p>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                <div className="mx-auto max-w-sm lg:hidden">
                  <LivePreviewCard formData={formData} photos={photos} sellerName={sellerName} />
                </div>

                <dl className="divide-y divide-border rounded-lg border border-border">
                  {(
                    [
                      { label: "Photos", value: `${photos.length} photo${photos.length > 1 ? "s" : ""}`, step: 0 },
                      { label: "Titre", value: formData.title.trim() || "Non renseigné", step: 1 },
                      { label: "Catégorie", value: formData.category || "Non choisie", step: 1 },
                      {
                        label: "État",
                        value: formData.condition === "new" ? "Neuf" : "Occasion",
                        step: 1,
                      },
                      { label: "Prix", value: formattedPrice ?? "Non renseigné", step: 2 },
                      { label: "Lieu", value: formData.location.trim() || "Non renseigné", step: 2 },
                      { label: "Téléphone", value: formData.phone.trim() || "Non renseigné", step: 2 },
                    ] as const
                  ).map((row) => (
                    <div key={row.label} className="flex items-center gap-3 px-3.5 py-2.5">
                      <dt className="w-24 shrink-0 text-meta text-muted-foreground">{row.label}</dt>
                      <dd className="min-w-0 flex-1 truncate text-body text-foreground">{row.value}</dd>
                      <button
                        type="button"
                        onClick={() => goToStep(row.step)}
                        className="shrink-0 text-meta font-semibold text-primary hover:underline"
                      >
                        Modifier
                      </button>
                    </div>
                  ))}
                </dl>

                <div>
                  <h3 className="mb-1 text-ui font-semibold text-foreground">Description</h3>
                  <p className="whitespace-pre-wrap text-body text-muted-foreground">
                    {formData.description.trim() || "Non renseignée"}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full text-button font-semibold sm:w-auto"
                  onClick={() => setShowFullPreview(true)}
                >
                  <Eye className="mr-2 h-4 w-4" strokeWidth={1.75} />
                  Voir l'annonce complète
                </Button>

                {mode === "publish" && (
                  <p className="text-meta text-muted-foreground">
                    En publiant, vous acceptez les conditions d'utilisation de FasoMarket.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* V5 zone 4 : score qualité en direct, sans blocage */}
          <div className="mt-5">
            <QualityScore
              variant="panel"
              categoryName={formData.category}
              excludeListingId={excludeListingId}
              input={{
                photoCount: photos.length,
                title: formData.title,
                description: formData.description,
                price: formData.price.trim() ? Number(formData.price) : null,
                phone: formData.phone,
                location: formData.location,
                category: formData.category,
                condition: formData.condition,
              }}
            />
          </div>

          {/* Actions : au pouce sur mobile, sous le formulaire sur desktop */}
          <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur-sm lg:static lg:mt-5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="mx-auto flex max-w-3xl gap-3 lg:mx-0 lg:max-w-none">
              {step > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => goToStep(step - 1)}
                  className="h-12 flex-1 text-button font-semibold lg:flex-none lg:px-6"
                >
                  <ChevronLeft className="mr-1 h-4 w-4" strokeWidth={2} />
                  Précédent
                </Button>
              )}
              {step < 3 ? (
                <Button
                  type="button"
                  onClick={handleContinue}
                  className="h-12 flex-1 text-button font-semibold lg:flex-none lg:px-8"
                >
                  Continuer
                  <ChevronRight className="ml-1 h-4 w-4" strokeWidth={2} />
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant={mode === "publish" ? "amber" : "default"}
                  disabled={submitting || submitDisabled}
                  className="h-12 flex-1 text-button font-semibold lg:flex-none lg:px-8"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" strokeWidth={2} />
                      {submittingLabel}
                    </>
                  ) : mode === "publish" ? (
                    "Publier l'annonce"
                  ) : (
                    "Sauvegarder les modifications"
                  )}
                </Button>
              )}
            </div>
            {step === 3 && submitDisabled && submitDisabledReason && !submitting && (
              <p className="mt-2 text-center text-meta text-muted-foreground lg:text-left">
                {submitDisabledReason}
              </p>
            )}
          </div>
          <div className="h-24 lg:hidden" aria-hidden />
        </form>

        {/* Aperçu en direct desktop */}
        <aside className="sticky top-24 hidden lg:block" aria-label="Aperçu en direct">
          <h2 className="section-rule mb-3 text-section font-semibold text-foreground">
            Aperçu en direct
          </h2>
          <LivePreviewCard formData={formData} photos={photos} sellerName={sellerName} />
          <p className="mt-2.5 text-meta text-muted-foreground">
            Voici votre annonce telle qu'elle apparaîtra dans les listes. Elle se met à
            jour pendant que vous écrivez.
          </p>
        </aside>
      </div>

      <ListingPreview
        formData={{
          title: formData.title,
          description: formData.description,
          price: formData.price,
          category: formData.category,
          location: formData.location,
          condition: formData.condition,
          phone: formData.phone,
          imageUrls: photos.map((p) => p.previewUrl),
        }}
        isOpen={showFullPreview}
        onClose={() => setShowFullPreview(false)}
        userFullName={sellerName}
      />
    </div>
  );
};

export default ListingFormWizard;
