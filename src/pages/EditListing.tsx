import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useListing, useCreateListing } from "@/hooks/useListings";
import { useOptimizedImageUpload } from "@/hooks/useOptimizedImageUpload";
import { useAuthContext } from "@/contexts/AuthContext";
import ListingFormWizard from "@/components/publish/ListingFormWizard";
import {
  categoryIdByName, categoryNameById, newPhotoId,
  type ListingField, type ListingFormData, type PhotoItem,
} from "@/components/publish/publishForm";

const EditListing = () => {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user } = useAuthContext();

  const { listing, loading: listingLoading, error: listingError } = useListing(id!);
  const { updateListing, loading: updatingListing } = useCreateListing();
  const { uploadOptimizedImages, uploading } = useOptimizedImageUpload();

  const [formData, setFormData] = useState<ListingFormData>({
    title: "",
    description: "",
    price: "",
    category: "",
    location: "",
    condition: "used",
    phone: "",
  });
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [showExitConfirmation, setShowExitConfirmation] = useState(false);
  const prefilledRef = useRef(false);
  const savedRef = useRef(false);

  // Pré-remplissage depuis le serveur, une seule fois : aucun brouillon local
  // ne vient écraser les données de l'annonce.
  useEffect(() => {
    if (!listing || prefilledRef.current) return;

    if (listing.user_id !== user?.id) {
      toast({
        title: "Accès refusé",
        description: "Vous ne pouvez modifier que vos propres annonces",
        variant: "destructive",
      });
      navigate("/merchant-dashboard");
      return;
    }

    prefilledRef.current = true;
    setFormData({
      title: listing.title || "",
      description: listing.description || "",
      price: listing.price?.toString() || "",
      category: categoryNameById(listing.category_id),
      location: listing.location || "",
      condition: listing.condition === "new" ? "new" : "used",
      phone: listing.contact_phone || "",
    });
    setPhotos(
      (listing.images || []).map((url: string) => ({
        id: newPhotoId(),
        previewUrl: url,
        remoteUrl: url,
      })),
    );
  }, [listing, user, navigate, toast]);

  const hasChanges = useMemo(() => {
    if (!listing || !prefilledRef.current) return false;
    const originalPhotos = listing.images || [];
    const photosChanged =
      photos.length !== originalPhotos.length ||
      photos.some((photo, i) => photo.remoteUrl !== originalPhotos[i]);
    return (
      formData.title !== (listing.title || "") ||
      formData.description !== (listing.description || "") ||
      formData.price !== (listing.price?.toString() || "") ||
      formData.category !== categoryNameById(listing.category_id) ||
      formData.location !== (listing.location || "") ||
      formData.condition !== (listing.condition === "new" ? "new" : "used") ||
      formData.phone !== (listing.contact_phone || "") ||
      photosChanged
    );
  }, [formData, photos, listing]);

  // Protection contre la fermeture du navigateur avec des modifications en cours
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasChanges && !savedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasChanges]);

  const handleFieldChange = (field: ListingField, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async () => {
    if (!user || !id) {
      toast({
        title: "Erreur",
        description: "Impossible de mettre à jour l'annonce",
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
      // Téléverser uniquement les nouvelles photos, puis reconstruire la liste
      // dans l'ordre affiché (couverture en premier), anciennes et nouvelles mêlées.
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
      const finalImageUrls = photos
        .map((photo) => photo.remoteUrl ?? uploadedById.get(photo.id) ?? "")
        .filter(Boolean);

      const result = await updateListing(id, {
        title: formData.title,
        description: formData.description,
        price: parseFloat(formData.price),
        category_id: categoryId,
        location: formData.location,
        condition: formData.condition,
        contact_phone: formData.phone,
        images: finalImageUrls,
        currency: "XOF",
      } as Parameters<typeof updateListing>[1]);

      if (result) {
        savedRef.current = true;
        navigate(`/listing/${id}`);
      }
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Erreur lors de la mise à jour de l'annonce",
        variant: "destructive",
      });
      console.error("Erreur de mise à jour:", error);
    }
  };

  const handleCancel = () => {
    if (hasChanges) setShowExitConfirmation(true);
    else navigate(`/listing/${id}`);
  };

  if (listingLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-6xl px-4 py-8" aria-busy="true">
          <div className="skeleton-pulse mb-3 h-8 w-64 rounded" />
          <div className="skeleton-pulse mb-8 h-5 w-96 max-w-full rounded" />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="skeleton-pulse h-96 rounded-lg" />
            <div className="skeleton-pulse hidden h-80 rounded-lg lg:block" />
          </div>
          <p className="mt-4 text-meta text-muted-foreground">Chargement de l'annonce…</p>
        </main>
        <Footer />
      </div>
    );
  }

  if (listingError || !listing) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto max-w-6xl px-4 py-12">
          <div className="mx-auto max-w-md rounded-lg border border-border bg-card p-8 text-center shadow-sm">
            <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-destructive" strokeWidth={1.75} />
            <h1 className="text-section font-semibold text-foreground">Annonce introuvable</h1>
            <p className="mb-5 mt-2 text-body text-muted-foreground">
              Cette annonce n'existe pas ou vous n'avez pas les droits pour la modifier.
            </p>
            <Button onClick={() => navigate("/merchant-dashboard")} className="h-11 font-semibold">
              Retour au tableau de bord
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const sellerName =
    user?.user_metadata?.full_name || user?.email?.split("@")[0] || undefined;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <Dialog open={showExitConfirmation} onOpenChange={setShowExitConfirmation}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Modifications non sauvegardées</DialogTitle>
            <DialogDescription>
              Vous avez des modifications non sauvegardées. Voulez-vous vraiment quitter
              sans sauvegarder ?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setShowExitConfirmation(false)}
              className="h-11 font-semibold"
            >
              Continuer la modification
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setShowExitConfirmation(false);
                navigate(`/listing/${id}`);
              }}
              className="h-11 font-semibold"
            >
              Quitter sans sauvegarder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <main className="container mx-auto max-w-6xl px-4 py-5 md:py-8">
        <Button
          type="button"
          variant="ghost"
          onClick={handleCancel}
          className="-ml-2 mb-2 h-11 font-semibold"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
          Retour à l'annonce
        </Button>
        <div className="mb-6">
          <h1 className="text-page font-bold text-foreground md:text-page-lg">
            Modifier votre annonce
          </h1>
          <p className="mt-1 truncate text-body text-muted-foreground">« {listing.title} »</p>
        </div>

        <ListingFormWizard
          mode="edit"
          formData={formData}
          onFieldChange={handleFieldChange}
          photos={photos}
          onPhotosChange={setPhotos}
          onSubmit={handleSubmit}
          submitting={updatingListing || uploading}
          submittingLabel={uploading ? "Envoi des photos…" : "Sauvegarde en cours…"}
          submitDisabled={!hasChanges}
          submitDisabledReason={
            !hasChanges ? "Aucune modification pour le moment." : undefined
          }
          sellerName={sellerName}
          excludeListingId={id}
          banner={
            hasChanges ? (
              <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-border bg-card p-3.5 text-meta font-medium text-foreground shadow-sm">
                <AlertTriangle className="h-4 w-4 shrink-0 text-primary" strokeWidth={1.75} />
                Modifications non sauvegardées — pensez à sauvegarder à la dernière étape.
              </div>
            ) : undefined
          }
        />
      </main>
      <div className="pb-24 lg:pb-0">
        <Footer />
      </div>
    </div>
  );
};

export default EditListing;
