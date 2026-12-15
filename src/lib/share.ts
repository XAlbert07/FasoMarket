/**
 * Partage d'annonce : Web Share API quand elle existe (mobile),
 * repli sur la copie du lien dans le presse-papiers.
 * Retourne le canal utilisé pour que l'interface confirme visiblement.
 */
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

export async function shareListing(title: string, url?: string): Promise<ShareResult> {
  const shareUrl = url ?? window.location.href;
  const nav = window.navigator as Navigator & {
    share?: (data: { title: string; text?: string; url: string }) => Promise<void>;
  };

  if (typeof nav.share === "function") {
    try {
      await nav.share({ title, text: title, url: shareUrl });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return "cancelled";
      // Sinon, on tente le repli copie ci-dessous.
    }
  }

  try {
    await window.navigator.clipboard.writeText(shareUrl);
    return "copied";
  } catch {
    return "failed";
  }
}
