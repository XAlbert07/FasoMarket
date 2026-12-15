/**
 * Compression des photos avant envoi (V5, terrain Burkina).
 *
 * Objectif : ne pas téléverser une photo de téléphone de 4 Mo sur une
 * connexion mobile lente. Avant l'envoi existant (variants Storage),
 * chaque photo locale est réduite dans le navigateur :
 * - grand côté limité à 1600 px, jamais d'agrandissement ;
 * - réencodage WebP qualité 0,82, repli JPEG si WebP n'est pas
 *   supporté par le navigateur (Safari anciens) ;
 * - si la compression échoue ou produit un fichier plus lourd que
 *   l'original, l'original est conservé tel quel.
 *
 * Aucun envoi réseau ici : canvas + createImageBitmap/Image seulement.
 */

export const COMPRESS_MAX_SIDE = 1600;
export const COMPRESS_QUALITY = 0.82;

export interface CompressedPhoto {
  /** Fichier à téléverser (compressé, ou original en repli). */
  file: File;
  originalSize: number;
  finalSize: number;
  /** true si le fichier final est réellement plus léger que l'original. */
  compressed: boolean;
  width: number | null;
  height: number | null;
}

const supportsWebp = (() => {
  let cached: boolean | null = null;
  return (): boolean => {
    if (cached !== null) return cached;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      cached = canvas.toDataURL("image/webp").startsWith("data:image/webp");
    } catch {
      cached = false;
    }
    return cached;
  };
})();

const loadBitmap = async (
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> => {
  // createImageBitmap respecte l'orientation EXIF des photos de téléphone.
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      } as ImageBitmapOptions);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      /* repli sur <img> ci-dessous */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image illisible"));
      image.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
};

const canvasToBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const renamedFile = (file: File, blob: Blob, extension: string): File => {
  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.${extension}`, {
    type: blob.type,
    lastModified: file.lastModified,
  });
};

/**
 * Compresse une photo. Ne lève jamais : en cas d'échec, retourne
 * l'original avec `compressed: false`.
 */
export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  const fallback: CompressedPhoto = {
    file,
    originalSize: file.size,
    finalSize: file.size,
    compressed: false,
    width: null,
    height: null,
  };
  // Les GIF animés et formats non photographiques perdraient leur nature
  // au réencodage : on ne touche qu'aux photos fixes courantes.
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)) return fallback;

  let bitmap: Awaited<ReturnType<typeof loadBitmap>> | null = null;
  try {
    bitmap = await loadBitmap(file);
    const { width, height } = bitmap;
    if (!width || !height) return fallback;

    const scale = Math.min(1, COMPRESS_MAX_SIDE / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return fallback;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    // Fond papier : évite les zones transparentes noires en JPEG.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap.source, 0, 0, targetWidth, targetHeight);

    const useWebp = supportsWebp();
    let blob = await canvasToBlob(
      canvas,
      useWebp ? "image/webp" : "image/jpeg",
      COMPRESS_QUALITY,
    );
    // Certains navigateurs acceptent la demande WebP mais rendent un PNG.
    if (blob && useWebp && blob.type !== "image/webp") {
      blob = await canvasToBlob(canvas, "image/jpeg", COMPRESS_QUALITY);
    }
    if (!blob || blob.size >= file.size) {
      return { ...fallback, width, height };
    }

    const extension = blob.type === "image/webp" ? "webp" : "jpg";
    const compressedFile = renamedFile(file, blob, extension);
    return {
      file: compressedFile,
      originalSize: file.size,
      finalSize: compressedFile.size,
      compressed: true,
      width: targetWidth,
      height: targetHeight,
    };
  } catch {
    return fallback;
  } finally {
    bitmap?.close();
  }
}

/** Taille lisible en français : « 380 Ko », « 2,4 Mo ». */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024).toLocaleString("fr-FR")} Ko`;
  }
  const mo = bytes / (1024 * 1024);
  return `${mo.toFixed(mo >= 10 ? 0 : 1).replace(".", ",")} Mo`;
}
