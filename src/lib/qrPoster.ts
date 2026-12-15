/**
 * Affiche QR d'annonce (V5, terrain Burkina).
 *
 * Génère dans le navigateur une image PNG portrait 1080×1350 (format
 * partageable WhatsApp / réseaux) : photo de couverture, titre, prix,
 * ville et QR code vers la page publique de l'annonce. Le vendeur peut
 * l'imprimer, l'afficher à la boutique ou l'envoyer : qui scanne arrive
 * directement sur l'annonce.
 *
 * Choix QR : paquet `qrcode` (1.5.4), importé dynamiquement au clic —
 * il n'alourdit donc pas le chargement initial des pages. Aucun paquet
 * QR n'existait dans le projet avant la V5.
 *
 * Photo : chargée en CORS anonyme (le Storage public Supabase l'autorise).
 * En cas d'échec (hors-ligne, CORS refusé, pas de photo), l'affiche est
 * dessinée avec un panneau pine uni et le F ambre : jamais d'affiche
 * cassée ni de canvas « tainted » impossible à exporter.
 */

export interface PosterListing {
  id: string;
  title: string;
  price: number;
  location?: string | null;
  images?: string[] | null;
}

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1350;

/* Identité V4 : papier chaud, pine, vert profond, ambre discipliné. */
const COLORS = {
  paper: "#F9F7F1",
  ink: "#14201C",
  muted: "#4E5F58",
  pine: "#093929",
  pineForeground: "#FAF7EF",
  primary: "#0B5D3B",
  amber: "#F0960F",
  border: "#E3DED2",
  white: "#FFFFFF",
} as const;

const FONT = "Inter, system-ui, -apple-system, sans-serif";

export const listingPublicUrl = (listingId: string): string =>
  `${window.location.origin}/listing/${listingId}`;

export const posterFileName = (listing: PosterListing): string => {
  const slug = listing.title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `fasomarket-${slug || "annonce"}.png`;
};

const formatPrice = (price: number): string =>
  `${Math.round(price).toLocaleString("fr-FR").replace(/,/g, " ")} F CFA`;

const roundRect = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) => {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
};

/** Découpe un texte en lignes tenant dans maxWidth, ellipse sur la dernière. */
const wrapLines = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && current) lines.push(current);
  if (lines.length === maxLines) {
    const joined = lines.join(" ");
    if (joined.length < text.trim().length) {
      let last = lines[maxLines - 1];
      while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1).trimEnd();
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
};

const loadImage = (src: string, timeoutMs = 9000): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const timer = window.setTimeout(() => reject(new Error("Délai dépassé")), timeoutMs);
    img.crossOrigin = "anonymous";
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error("Photo illisible"));
    };
    img.src = src;
  });

const drawCoverPhoto = async (
  ctx: CanvasRenderingContext2D,
  listing: PosterListing,
  x: number,
  y: number,
  width: number,
  height: number,
): Promise<void> => {
  const cover = listing.images?.find((url) => Boolean(url));
  let drawn = false;
  if (cover) {
    try {
      const img = await loadImage(cover);
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const drawWidth = img.naturalWidth * scale;
      const drawHeight = img.naturalHeight * scale;
      ctx.save();
      roundRect(ctx, x, y, width, height, 24);
      ctx.clip();
      ctx.drawImage(
        img,
        x + (width - drawWidth) / 2,
        y + (height - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      ctx.restore();
      drawn = true;
    } catch {
      drawn = false; // repli panneau uni ci-dessous
    }
  }
  if (!drawn) {
    ctx.save();
    roundRect(ctx, x, y, width, height, 24);
    ctx.fillStyle = COLORS.pine;
    ctx.fill();
    // F ambre centré, même marque que le bandeau.
    const size = 180;
    const markX = x + (width - size) / 2;
    const markY = y + (height - size) / 2;
    roundRect(ctx, markX, markY, size, size, 36);
    ctx.fillStyle = COLORS.amber;
    ctx.fill();
    ctx.fillStyle = COLORS.pine;
    ctx.font = `700 128px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("F", markX + size / 2, markY + size / 2 + 6);
    ctx.restore();
  }
  ctx.save();
  roundRect(ctx, x, y, width, height, 24);
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
};

/** Dessine l'affiche et retourne le PNG en Blob. */
export async function generateQrPoster(listing: PosterListing): Promise<Blob> {
  const url = listingPublicUrl(listing.id);

  // QR chargé à la demande seulement (voir en-tête du fichier).
  const QRCode = (await import("qrcode")).default;
  const qrDataUrl = await QRCode.toDataURL(url, {
    width: 640,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: COLORS.pine, light: COLORS.white },
  });
  const qrImage = await loadImage(qrDataUrl);

  try {
    await document.fonts?.ready;
  } catch {
    /* police système en repli */
  }

  const canvas = document.createElement("canvas");
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible sur ce navigateur.");

  const margin = 64;
  const contentWidth = POSTER_WIDTH - margin * 2;

  // Fond papier chaud.
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  // Bandeau pine + marque (F ambre sur pine, identité V4).
  ctx.fillStyle = COLORS.pine;
  ctx.fillRect(0, 0, POSTER_WIDTH, 132);
  roundRect(ctx, margin, 30, 72, 72, 16);
  ctx.fillStyle = COLORS.amber;
  ctx.fill();
  ctx.fillStyle = COLORS.pine;
  ctx.font = `700 50px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("F", margin + 36, 68);
  ctx.textAlign = "left";
  ctx.fillStyle = COLORS.pineForeground;
  ctx.font = `700 54px ${FONT}`;
  ctx.fillText("FasoMarket", margin + 92, 70);

  // Photo de couverture.
  await drawCoverPhoto(ctx, listing, margin, 180, contentWidth, 540);

  // Filet ambre discipliné, puis titre (2 lignes maximum).
  ctx.fillStyle = COLORS.amber;
  ctx.fillRect(margin, 756, 72, 8);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 56px ${FONT}`;
  ctx.textBaseline = "alphabetic";
  const titleLines = wrapLines(ctx, listing.title || "Annonce", contentWidth, 2);
  titleLines.forEach((line, index) => {
    ctx.fillText(line, margin, 836 + index * 66);
  });

  // Prix et ville.
  ctx.fillStyle = COLORS.primary;
  ctx.font = `700 64px ${FONT}`;
  ctx.fillText(formatPrice(listing.price), margin, 1012);
  if (listing.location?.trim()) {
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 38px ${FONT}`;
    const location = wrapLines(ctx, listing.location.trim(), 600, 1)[0] ?? "";
    ctx.fillText(location, margin, 1072);
  }

  // QR dans une carte blanche bordée, bas droit.
  const qrCardSize = 296;
  const qrX = POSTER_WIDTH - margin - qrCardSize;
  const qrY = POSTER_HEIGHT - margin - qrCardSize;
  roundRect(ctx, qrX, qrY, qrCardSize, qrCardSize, 20);
  ctx.fillStyle = COLORS.white;
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.drawImage(qrImage, qrX + 18, qrY + 18, qrCardSize - 36, qrCardSize - 36);

  // Consigne de scan + adresse, bas gauche.
  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 38px ${FONT}`;
  wrapLines(ctx, "Scannez le code pour voir l'annonce", 600, 2).forEach(
    (line, index) => ctx.fillText(line, margin, 1172 + index * 48),
  );
  ctx.fillStyle = COLORS.muted;
  ctx.font = `400 28px ${FONT}`;
  const shortUrl = url.replace(/^https?:\/\//, "");
  const urlLine = wrapLines(ctx, shortUrl, 600, 1)[0] ?? shortUrl;
  ctx.fillText(urlLine, margin, 1286);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Export de l'affiche impossible.")),
      "image/png",
    );
  });
}

export function downloadQrPoster(blob: Blob, listing: PosterListing): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = posterFileName(listing);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}

export type PosterShareResult = "shared" | "downloaded" | "cancelled";

/**
 * Partage le fichier PNG via Web Share quand le navigateur le permet
 * (navigator.canShare({ files })), sinon télécharge l'affiche.
 */
export async function shareQrPoster(
  blob: Blob,
  listing: PosterListing,
): Promise<PosterShareResult> {
  const file = new File([blob], posterFileName(listing), { type: "image/png" });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: {
      files?: File[];
      title?: string;
      text?: string;
      url?: string;
    }) => Promise<void>;
  };
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: listing.title,
        text: `${listing.title} — ${formatPrice(listing.price)}`,
        url: listingPublicUrl(listing.id),
      });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
      // Autre échec de partage : repli téléchargement.
    }
  }
  downloadQrPoster(blob, listing);
  return "downloaded";
}
