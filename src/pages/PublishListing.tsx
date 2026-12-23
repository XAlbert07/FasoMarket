import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Copy, FileClock, ImageOff, Trash2 } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useCreateListing } from "@/hooks/useListings";
import { useOptimizedImageUpload } from "@/hooks/useOptimizedImageUpload";
import { useAuthContext } from "@/contexts/AuthContext";
import ListingFormWizard from "@/components/publish/ListingFormWizard";
// V5 zone 4 : avertissement doublon probable (lecture seule)
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/lib/supabase";
import { findProbableDuplicates, type ProbableDuplicate } from "@/lib/listingQuality";
import {
  categoryIdByName, categoryNameById, clearDraft, DRAFT_KEY, draftHasContent,
  newPhotoId, readDraft, writeDraft,
  type ListingField, type ListingFormData, type PhotoItem, type StoredPublishDraft,
} from "@/components/publish/publishForm";
import {
  clearDraftPhotos, countDraftPhotos, loadRestoredDraftPhotos,
  mergeDraftPhotoItems, saveLocalDraftPhotos,
} from "@/components/account/publish-draft";

const EMPTY_FORM: ListingFormData = {
  title: "",
  description: "",
  price: "",
  category: "",
  location: "",
  condition: "new",
  phone: "",
};

const formatDraftDate = (iso: string): string =>
  new Date(iso).toLocaleString("fr-FR", {
    day: "numeric", month: "long", hour: "2-digit", minute: "2-digit",
  });

/** Formulaire d'un brouillon, catégorie résolue par id si le nom ne correspond pas. */
const formFromDraft = (draft: StoredPublishDraft): ListingFormData => ({
  ...draft.form,
  category: categoryIdByName(draft.form.category)
    ? draft.form.category
    : categoryNameById(draft.category_id),
});

/** Photos déjà hébergées reprises comme photos existantes (pas de ré-upload). */
const photosFromDraft = (draft: StoredPublishDraft): PhotoItem[] =>
  (draft.images ?? []).slice(0, 8).map((url) => ({
    id: newPhotoId(),
    previewUrl: url,
    remoteUrl: url,
  }));

/** Brouillon texte brut, même sans texte saisi (photos seules). */
const readRawDraft = (): StoredPublishDraft | null => {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPublishDraft>;
    if (parsed?.version !== 1 || !parsed.form) return null;
    const text = (value: unknown) => (typeof value === "string" ? value : "");
    return {
      version: 1,
      source: "draft",
      savedAt: text(parsed.savedAt) || new Date().toISOString(),
      form: {
        title: text(parsed.form.title),
        description: text(parsed.form.description),
        price: text(parsed.form.price),
        category: text(parsed.form.category),
        location: text(parsed.form.location),
        condition: parsed.form.condition === "new" ? "new" : "used",
        phone: text(parsed.form.phone),
      },
      category_id: parsed.category_id ?? null,
      images: Array.isArray(parsed.images)
        ? parsed.images.filter((u): u is string => typeof u === "string" && u.length > 0)
        : [],
    };
  } catch {
    return null;
  }
};

interface InitialState {
  formData: ListingFormData;
  photos: PhotoItem[];
  pendingDraft: StoredPublishDraft | null;
  duplicate: StoredPublishDraft | null;
}

/**
 * Au montage : une duplication (zone D) pré-remplit directement le formulaire ;
 * un brouillon automatique est proposé (Reprendre / Tout effacer), jamais
 * appliqué en silence.
 */
const initialState = (): InitialState => {
  const draft = readDraft();
  if (draft?.source === "duplicate") {
    return {
      formData: formFromDraft(draft),
      photos: photosFromDraft(draft),
      pendingDraft: null,
      duplicate: draft,
    };
  }
  return { formData: EMPTY_FORM, photos: [], pendingDraft: draft, duplicate: null };
};

const PublishListing = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { createListing, loading: creatingListing } = useCreateListing();
  const { uploadOptimizedImages, uploading } = useOptimizedImageUpload();

  const [initial] = useState<InitialState>(initialState);
  const [formData, setFormData] = useState<ListingFormData>(initial.formData);
  const [photos, setPhotos] = useState<PhotoItem[]>(initial.photos);
  const [pendingDraft, setPendingDraft] = useState<StoredPublishDraft | null>(initial.pendingDraft);
  const [duplicate, setDuplicate] = useState<StoredPublishDraft | null>(initial.duplicate);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [resumedWithoutPhotos, setResumedWithoutPhotos] = useState(false);
  // Photos locales du brouillon en IndexedDB (V5).
  const [pendingLocalPhotos, setPendingLocalPhotos] = useState<number | null>(null);
  const [draftPhotosNotice, setDraftPhotosNotice] = useState<string | null>(null);
  const [draftCheckDone, setDraftCheckDone] = useState(
    Boolean(initial.pendingDraft || initial.duplicate),
  );
  const savedPhotoSignatureRef = useRef<string | null>(null);
  const publishedRef = useRef(false);
  // V5 zone 4 : doublon probable en attente de choix explicite du vendeur
  const [duplicateWarning, setDuplicateWarning] = useState<ProbableDuplicate[] | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const duplicateAcknowledgedFor = useRef<string | null>(null);

  // Au montage : compter les photos locales gardées (IndexedDB). Sans
  // brouillon texte reprenable mais avec des photos, proposer quand même
  // la reprise. L'autosave attend cette vérification pour ne rien écraser.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const count = await countDraftPhotos();
      if (cancelled) return;
      setPendingLocalPhotos(count);
      if (count > 0 && !initial.pendingDraft && !initial.duplicate) {
        setPendingDraft(
          readRawDraft() ?? {
            version: 1,
            source: "draft",
            savedAt: new Date().toISOString(),
            form: EMPTY_FORM,
            category_id: null,
            images: [],
          },
        );
      }
      setDraftCheckDone(true);
    })();
    return () => {
      cancelled = true;
    };
    // Une seule fois au montage, sur l'état initial.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFieldChange = (field: ListingField, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  // Sauvegarde automatique (même clé/format que la duplication, source "draft"),
  // débouncée. Suspendue tant que le brouillon retrouvé n'a pas été tranché.
  // Photos hébergées : URLs dans le brouillon texte. Photos locales :
  // IndexedDB (effet suivant).
  useEffect(() => {
    if (!draftCheckDone || pendingDraft || publishedRef.current) return;
    if (!draftHasContent(formData) && photos.length === 0) {
      clearDraft();
      setDraftSavedAt(null);
      return;
    }
    const hostedImages = photos
      .map((p) => p.remoteUrl)
      .filter((url): url is string => Boolean(url));
    const timer = window.setTimeout(() => {
      setDraftSavedAt(writeDraft(formData, hostedImages));
    }, 600);
    return () => window.clearTimeout(timer);
  }, [formData, photos, pendingDraft, draftCheckDone]);

  // Autosave des photos locales en IndexedDB, seulement quand la sélection
  // change (signature id+taille+rang). Erreur/quota : message clair, le
  // brouillon texte reste enregistré et la publication n'est pas bloquée.
  useEffect(() => {
    if (!draftCheckDone || pendingDraft || publishedRef.current) return;
    const signature = photos
      .map((photo, index) =>
        photo.file ? `${index}:${photo.id}:${photo.file.size}` : `${index}:remote`,
      )
      .join("|");
    if (signature === savedPhotoSignatureRef.current) return;
    const timer = window.setTimeout(() => {
      void saveLocalDraftPhotos(photos).then((result) => {
        if (result.ok) {
          savedPhotoSignatureRef.current = signature;
          setDraftPhotosNotice(null);
        } else {
          setDraftPhotosNotice(
            "message" in result ? result.message : null,
          );
        }
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [photos, pendingDraft, draftCheckDone]);

  const resumeDraft = async () => {
    if (!pendingDraft) return;
    if (
      (draftHasContent(formData) || photos.length > 0) &&
      !window.confirm("Reprendre le brouillon remplacera ce que vous venez de saisir. Continuer ?")
    ) {
      return;
    }
    const restored = await loadRestoredDraftPhotos();
    const merged = mergeDraftPhotoItems(pendingDraft.images ?? [], restored);
    setFormData(formFromDraft(pendingDraft));
    setPhotos(merged);
    // Ne pas réécrire en IndexedDB ce qui vient d'en être restauré.
    savedPhotoSignatureRef.current = merged
      .map((photo, index) =>
        photo.file ? `${index}:${photo.id}:${photo.file.size}` : `${index}:remote`,
      )
      .join("|");
    setResumedWithoutPhotos(merged.length === 0);
    if ((pendingLocalPhotos ?? 0) > restored.length) {
      setDraftPhotosNotice(
        "Certaines photos du brouillon n'ont pas pu être restaurées sur cet appareil. Rajoutez-les à l'étape 1.",
      );
    }
    setDraftSavedAt(pendingDraft.savedAt);
    setPendingDraft(null);
    setPendingLocalPhotos(null);
  };

  const discardDraft = () => {
    clearDraft();
    void clearDraftPhotos();
    savedPhotoSignatureRef.current = "";
    setPendingDraft(null);
    setPendingLocalPhotos(null);
    setDraftSavedAt(null);
  };

  /** Tout effacer depuis le bandeau duplication : repartir d'un formulaire vide. */
  const discardDuplicate = () => {
    clearDraft();
    void clearDraftPhotos();
    savedPhotoSignatureRef.current = "";
    setDuplicate(null);
    setFormData(EMPTY_FORM);
    setPhotos([]);
    setDraftSavedAt(null);
  };

  const publishListing = async () => {
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Vous devez être connecté pour publier une annonce",
        variant: "destructive",
      });
      return;
    }

    const categoryId = categoryIdByName(formData.category);
    if (!categoryId) {
      toast({ title: "Erreur", description: "Catégorie non valide", variant: "destructive" });
      return;
    }

    try {
      // Téléverser uniquement les nouvelles photos (variants thumbnail/medium/
      // large/original) ; les photos déjà hébergées (duplication) sont reprises
      // telles quelles, dans l'ordre affiché (première = couverture).
      const newPhotos = photos.filter((p) => p.file);
      const uploadedById = new Map<string, string>();
      if (newPhotos.length > 0) {
        const imageSets = await uploadOptimizedImages(
          newPhotos.map((p) => p.file as File),
          {
            generateThumbnail: true,
            generateMedium: true,
            generateLarge: true,
            keepOriginal: true,
            quality: 0.92,
          },
        );
        newPhotos.forEach((photo, i) => {
          const set = imageSets[i];
          uploadedById.set(photo.id, set?.large || set?.medium || set?.thumbnail || "");
        });
      }
      const imageUrls = photos
        .map((photo) => photo.remoteUrl ?? uploadedById.get(photo.id) ?? "")
        .filter(Boolean);

      const newListing = await createListing({
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        category_id: categoryId,
        category_name: formData.category,
        location: formData.location,
        condition: formData.condition,
        phone: formData.phone,
        images: imageUrls,
        currency: "XOF",
      });

      if (newListing) {
        publishedRef.current = true;
        clearDraft();
        void clearDraftPhotos();
        navigate("/merchant-dashboard");
      }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Erreur lors de la création de l'annonce",
        variant: "destructive",
      });
      console.error("Erreur de publication:", error);
    }
  };

  // V5 zone 4 : avant publication, comparer aux annonces actives du vendeur
  // (lecture seule). Doublon probable = avertissement, jamais un blocage :
  // « Publier quand même » mémorise l'empreinte titre/prix/catégorie acceptée.
  const duplicateFingerprint = () =>
    `${formData.title.trim().toLowerCase()}|${formData.price}|${formData.category}`;

  const handleSubmit = async () => {
    if (!user || duplicateAcknowledgedFor.current === duplicateFingerprint()) {
      await publishListing();
      return;
    }
    setCheckingDuplicate(true);
    try {
      const { data, error } = await supabase
        .from("listings")
        .select("id, title, description, price, category_id, location, created_at")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(100);
      const matches = error || !data
        ? []
        : findProbableDuplicates(
            {
              title: formData.title,
              description: formData.description,
              price: formData.price.trim() ? Number(formData.price) : null,
              categoryId: categoryIdByName(formData.category),
            },
            data,
          );
      if (matches.length > 0) {
        setDuplicateWarning(matches);
        return;
      }
    } catch {
      /* vérification impossible : on ne bloque pas la publication */
    } finally {
      setCheckingDuplicate(false);
    }
    await publishListing();
  };

  const sellerName =
    user?.user_metadata?.full_name || user?.email?.split("@")[0] || undefined;

  const duplicatePhotoCount = duplicate?.images?.length ?? 0;

  const banner = (
    <>
      {duplicate && (
        <div className="mb-5 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
          <Copy className="h-6 w-6 shrink-0 text-primary" strokeWidth={1.75} />
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-foreground">
              Annonce dupliquée : vérifiez les informations avant de publier
            </p>
            <p className="text-meta text-muted-foreground">
              {duplicatePhotoCount > 0
                ? `${duplicatePhotoCount} photo${duplicatePhotoCount > 1 ? "s" : ""} de l'annonce d'origine reprise${duplicatePhotoCount > 1 ? "s" : ""} — vous pouvez les retirer ou en ajouter à l'étape 1.`
                : "L'annonce d'origine n'avait pas de photo : ajoutez-en à l'étape 1."}
              {duplicate.originalCondition &&
              duplicate.originalCondition !== "new" &&
              duplicate.originalCondition !== "used"
                ? " L'état d'origine n'existe pas dans ce formulaire : l'article est classé « Occasion », vérifiez à l'étape 2."
                : ""}
              {!formData.category
                ? " Choisissez aussi une catégorie à l'étape 2."
                : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={discardDuplicate}
            className="h-11 shrink-0 font-semibold"
          >
            <Trash2 className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
            Tout effacer
          </Button>
        </div>
      )}

      {pendingDraft && (
        <div className="mb-5 flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center">
          <FileClock className="h-6 w-6 shrink-0 text-primary" strokeWidth={1.75} />
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold text-foreground">
              Vous avez un brouillon du {formatDraftDate(pendingDraft.savedAt)}
            </p>
            <p className="truncate text-meta text-muted-foreground">
              {pendingDraft.form.title.trim() || "Annonce sans titre"}
              {(() => {
                const hosted = (pendingDraft.images ?? []).length;
                const local = pendingLocalPhotos ?? 0;
                const total = hosted + local;
                if (total === 0) return " — sans photo pour le moment.";
                return ` — ${total} photo${total > 1 ? "s" : ""} gardée${total > 1 ? "s" : ""} sur cet appareil, reprise${total > 1 ? "s" : ""} avec le texte.`;
              })()}
            </p>
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={() => void resumeDraft()} className="h-11 flex-1 font-semibold sm:flex-none">
              Reprendre
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={discardDraft}
              className="h-11 flex-1 font-semibold sm:flex-none"
            >
              <Trash2 className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
              Tout effacer
            </Button>
          </div>
        </div>
      )}

      {draftPhotosNotice && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-lg border border-border bg-card p-3.5 text-meta text-muted-foreground shadow-sm"
        >
          <ImageOff className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
          <p>{draftPhotosNotice}</p>
        </div>
      )}

      {resumedWithoutPhotos && photos.length === 0 && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-border bg-card p-3.5 text-meta text-muted-foreground shadow-sm">
          <ImageOff className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
          <p>
            Brouillon repris sans photo : rajoutez-en à l'étape 1 avant de publier.
          </p>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-6xl px-4 py-5 md:py-8">
        <Button
          type="button"
          variant="ghost"
          onClick={() => navigate(-1)}
          className="-ml-2 mb-2 h-11 font-semibold"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
          Retour
        </Button>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-page font-bold text-foreground md:text-page-lg">
              Publier une annonce
            </h1>
            <p className="mt-1 text-body text-muted-foreground">
              Quatre étapes : photos, détails, prix et lieu, puis aperçu.
            </p>
          </div>
          {draftSavedAt && !pendingDraft && (
            <p className="tnum text-meta text-muted-foreground" aria-live="polite">
              Brouillon enregistré à{" "}
              {new Date(draftSavedAt).toLocaleTimeString("fr-FR", {
                hour: "2-digit", minute: "2-digit",
              })}
            </p>
          )}
        </div>

        <ListingFormWizard
          mode="publish"
          formData={formData}
          onFieldChange={handleFieldChange}
          photos={photos}
          onPhotosChange={setPhotos}
          onSubmit={handleSubmit}
          submitting={creatingListing || uploading || checkingDuplicate}
          submittingLabel={checkingDuplicate ? "Vérification…" : uploading ? "Envoi des photos…" : "Publication en cours…"}
          submitDisabled={!user}
          submitDisabledReason={!user ? "Connectez-vous pour publier votre annonce." : undefined}
          sellerName={sellerName}
          banner={banner}
        />

        {/* V5 zone 4 : avertissement doublon probable, choix explicite */}
        <AlertDialog
          open={duplicateWarning !== null}
          onOpenChange={(open) => { if (!open) setDuplicateWarning(null); }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {duplicateWarning?.some((m) => m.listing.id === duplicate?.sourceListingId)
                  ? "C'est l'annonce que vous avez dupliquée"
                  : "Une annonce similaire est déjà active"}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {duplicateWarning?.some((m) => m.listing.id === duplicate?.sourceListingId)
                  ? "Vous êtes parti d'une duplication volontaire : l'annonce d'origine ci-dessous est toujours active. Publier créera une deuxième annonce très proche. Vous pouvez publier quand même, ou retourner modifier le titre, le prix ou la description pour la différencier."
                  : "Une de vos annonces actives ressemble beaucoup à celle-ci. Publier créera une deuxième annonce très proche. Vous pouvez publier quand même, ou retourner modifier le titre, le prix ou la description."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ul className="space-y-2">
              {(duplicateWarning ?? []).map((match) => (
                <li key={match.listing.id} className="rounded-lg border border-border bg-card px-3.5 py-2.5">
                  <a
                    href={`/listing/${match.listing.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-body font-semibold text-primary hover:underline"
                  >
                    {match.listing.title}
                  </a>
                  <p className="tnum mt-0.5 text-meta text-muted-foreground">
                    {typeof match.listing.price === "number"
                      ? `${match.listing.price.toLocaleString("fr-FR").replace(/,/g, " ")} F CFA`
                      : "Prix non renseigné"}
                    {match.listing.location ? ` · ${match.listing.location}` : ""}
                    {match.listing.created_at
                      ? ` · publiée le ${new Date(match.listing.created_at).toLocaleDateString("fr-FR")}`
                      : ""}
                  </p>
                  <p className="mt-0.5 text-meta text-muted-foreground">
                    {match.reasons.join(" · ")}
                    {match.listing.id === duplicate?.sourceListingId
                      ? " · annonce d'origine de la duplication"
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
            <AlertDialogFooter>
              <AlertDialogCancel>Retourner modifier</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  duplicateAcknowledgedFor.current = duplicateFingerprint();
                  setDuplicateWarning(null);
                  void publishListing();
                }}
              >
                Publier quand même
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
      <div className="pb-24 lg:pb-0">
        <Footer />
      </div>
    </div>
  );
};

export default PublishListing;
