import { useEffect, useRef, useState } from "react";
import { Download, QrCode, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  downloadQrPoster,
  generateQrPoster,
  shareQrPoster,
  type PosterListing,
} from "@/lib/qrPoster";

/**
 * Bouton « Affiche QR » du détail d'annonce (V5) : génère l'affiche PNG
 * (photo, titre, prix, ville, QR vers l'annonce), l'affiche en aperçu,
 * puis téléchargement ou partage du fichier.
 */
// API imposée par le coordinateur : listing libre (forme Listing complète).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function QrPosterButton({ listing }: { listing: any }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const blobRef = useRef<Blob | null>(null);

  const posterListing: PosterListing = {
    id: String(listing?.id ?? ""),
    title: String(listing?.title ?? "Annonce"),
    price: Number(listing?.price ?? 0),
    location: listing?.location ?? null,
    images: Array.isArray(listing?.images) ? listing.images : [],
  };

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const openPoster = async () => {
    if (!posterListing.id || generating) return;
    setGenerating(true);
    try {
      const blob = await generateQrPoster(posterListing);
      blobRef.current = blob;
      setPreviewUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return URL.createObjectURL(blob);
      });
      setOpen(true);
    } catch {
      toast({
        title: "Affiche impossible",
        description:
          "L'affiche n'a pas pu être créée sur cet appareil. Réessayez dans un instant.",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!blobRef.current) return;
    downloadQrPoster(blobRef.current, posterListing);
    toast({
      title: "Affiche téléchargée",
      description: "Vous pouvez l'imprimer ou l'envoyer depuis vos fichiers.",
    });
  };

  const handleShare = async () => {
    if (!blobRef.current || sharing) return;
    setSharing(true);
    try {
      const result = await shareQrPoster(blobRef.current, posterListing);
      if (result === "downloaded") {
        toast({
          title: "Affiche téléchargée",
          description:
            "Le partage de fichier n'est pas disponible ici : l'affiche a été téléchargée.",
        });
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={openPoster}
        disabled={generating || !posterListing.id}
        className="min-h-11 font-semibold"
      >
        <QrCode className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        {generating ? "Création de l'affiche…" : "Affiche QR"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-section font-semibold">
              Affiche de l'annonce
            </DialogTitle>
            <DialogDescription className="text-meta text-muted-foreground">
              Qui scanne le code arrive directement sur cette annonce.
              Téléchargez l'affiche pour l'imprimer ou l'envoyer.
            </DialogDescription>
          </DialogHeader>

          {previewUrl && (
            <img
              src={previewUrl}
              alt={`Affiche QR de l'annonce ${posterListing.title}`}
              className="mx-auto w-full max-w-sm rounded-lg border border-border"
            />
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleShare}
              disabled={sharing}
              className="min-h-11 flex-1 font-semibold"
            >
              <Share2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              {sharing ? "Partage…" : "Partager"}
            </Button>
            <Button
              type="button"
              onClick={handleDownload}
              className="min-h-11 flex-1 font-semibold"
            >
              <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Télécharger
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
