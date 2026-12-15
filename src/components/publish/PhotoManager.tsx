import { useRef, useState } from "react";
import { Camera, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { MAX_PHOTOS, newPhotoId, type PhotoItem } from "./publishForm";
import { compressPhoto, formatFileSize } from "@/lib/imageCompress";

interface PhotoManagerProps {
  photos: PhotoItem[];
  onChange: (photos: PhotoItem[]) => void;
  disabled?: boolean;
  error?: string;
}

/**
 * Gestion des photos : aperçu, suppression, réordonnancement par flèches
 * et par glisser-déposer (desktop). La première photo est la couverture.
 */
const PhotoManager = ({ photos, onChange, disabled = false, error }: PhotoManagerProps) => {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  // Compression avant envoi (V5) : état d'attente + gains réellement mesurés.
  const [compressing, setCompressing] = useState(false);
  const [gains, setGains] = useState<
    Record<string, { originalSize: number; finalSize: number }>
  >({});
  const busy = disabled || compressing;

  const addFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const incoming = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (incoming.length < fileList.length) {
      toast({
        title: "Fichier ignoré",
        description: "Seules les images peuvent être ajoutées.",
        variant: "destructive",
      });
    }
    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) return;
    if (incoming.length > room) {
      toast({
        title: "Limite atteinte",
        description: `${MAX_PHOTOS} photos maximum : seules les ${room} premières ont été ajoutées.`,
        variant: "destructive",
      });
    }
    // Alléger chaque photo avant l'envoi (max 1600 px, WebP 0,82, repli
    // original si échec ou plus lourd) — séquentiel pour ménager la mémoire
    // des téléphones modestes. L'ordre choisi est conservé.
    const selected = incoming.slice(0, room);
    if (selected.length === 0) return;
    setCompressing(true);
    try {
      const added: PhotoItem[] = [];
      const measured: Record<string, { originalSize: number; finalSize: number }> = {};
      for (const file of selected) {
        const result = await compressPhoto(file);
        const id = newPhotoId();
        added.push({
          id,
          previewUrl: URL.createObjectURL(result.file),
          file: result.file,
        });
        if (result.compressed) {
          measured[id] = {
            originalSize: result.originalSize,
            finalSize: result.finalSize,
          };
        }
      }
      if (Object.keys(measured).length > 0) {
        setGains((previous) => ({ ...previous, ...measured }));
      }
      onChange([...photos, ...added]);
    } finally {
      setCompressing(false);
    }
  };

  const removePhoto = (index: number) => {
    const photo = photos[index];
    if (photo.file) URL.revokeObjectURL(photo.previewUrl);
    setGains((previous) => {
      if (!(photo.id in previous)) return previous;
      const next = { ...previous };
      delete next[photo.id];
      return next;
    });
    onChange(photos.filter((_, i) => i !== index));
  };

  const movePhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const dropPhoto = (target: number) => {
    if (dragIndex === null || dragIndex === target) return;
    const next = [...photos];
    const [moved] = next.splice(dragIndex, 1);
    next.splice(target, 0, moved);
    onChange(next);
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
        {photos.map((photo, index) => (
          <div
            key={photo.id}
            draggable={!busy}
            onDragStart={() => setDragIndex(index)}
            onDragEnd={() => { setDragIndex(null); setOverIndex(null); }}
            onDragOver={(e) => { e.preventDefault(); setOverIndex(index); }}
            onDrop={(e) => { e.preventDefault(); dropPhoto(index); }}
            className={cn(
              "group relative aspect-square overflow-hidden rounded-lg border bg-muted",
              index === 0 ? "border-primary ring-1 ring-primary" : "border-border",
              overIndex === index && dragIndex !== index && "ring-2 ring-primary/60",
              dragIndex === index && "opacity-50",
            )}
          >
            <img
              src={photo.previewUrl}
              alt={index === 0 ? "Photo de couverture" : `Photo ${index + 1}`}
              className="h-full w-full object-cover"
              draggable={false}
            />
            {index === 0 && (
              <span className="absolute left-1.5 top-1.5 rounded bg-pine px-1.5 py-0.5 text-caption font-semibold text-pine-foreground">
                Couverture
              </span>
            )}
            <button
              type="button"
              onClick={() => removePhoto(index)}
              disabled={busy}
              aria-label={`Retirer la photo ${index + 1}`}
              className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm transition-colors hover:text-destructive disabled:opacity-50"
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>
            {photos.length > 1 && (
              <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
                <button
                  type="button"
                  onClick={() => movePhoto(index, -1)}
                  disabled={busy || index === 0}
                  aria-label={`Déplacer la photo ${index + 1} vers la gauche`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => movePhoto(index, 1)}
                  disabled={busy || index === photos.length - 1}
                  aria-label={`Déplacer la photo ${index + 1} vers la droite`}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm disabled:opacity-35"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            )}
          </div>
        ))}

        {photos.length < MAX_PHOTOS && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className={cn(
              "flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed bg-card px-2 text-center transition-colors disabled:opacity-50",
              error ? "border-destructive" : "border-border hover:border-primary hover:bg-primary/5",
            )}
          >
            <Camera className="h-6 w-6 text-primary" strokeWidth={1.75} />
            <span className="text-meta font-medium text-foreground">
              {compressing
                ? "Préparation…"
                : photos.length === 0
                  ? "Ajouter des photos"
                  : "Ajouter"}
            </span>
            <span className="text-caption text-muted-foreground">
              {compressing ? "Photos allégées avant envoi" : "JPG, PNG, WebP"}
            </span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          void addFiles(e.target.files);
          e.target.value = ""; // permet de re-choisir le même fichier après suppression
        }}
      />

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-meta text-muted-foreground">
          La première photo est la couverture. Déplacez les photos avec les flèches
          {photos.length > 1 ? " ou en les glissant" : ""}.
        </p>
        <p className="tnum text-meta font-medium text-foreground">
          {photos.length}/{MAX_PHOTOS} photos
        </p>
      </div>
      {(() => {
        const measured = photos
          .map((photo) => gains[photo.id])
          .filter(Boolean);
        if (measured.length === 0) return null;
        const original = measured.reduce((sum, gain) => sum + gain.originalSize, 0);
        const final = measured.reduce((sum, gain) => sum + gain.finalSize, 0);
        return (
          <p className="tnum mt-1.5 text-meta text-muted-foreground" aria-live="polite">
            Photos allégées avant envoi : {formatFileSize(original)} →{" "}
            {formatFileSize(final)}
            {measured.length > 1 ? ` (${measured.length} photos)` : ""}. Moins de
            données à envoyer, même photo à l'écran.
          </p>
        );
      })()}
      {error && (
        <p role="alert" className="mt-1.5 text-meta font-medium text-destructive">{error}</p>
      )}
    </div>
  );
};

export default PhotoManager;
