/**
 * Négociation et rendez-vous d'achat — messages structurés en texte plain.
 *
 * Aucune table nouvelle : l'offre, son acceptation, son refus, la
 * contre-proposition et la proposition de rendez-vous voyagent dans la
 * messagerie existante (table `messages`, même insertion que ChatModal :
 * listing_id, sender_id, receiver_id, content, message_type "user",
 * priority "low", read false).
 *
 * Format lisible par un humain même sans interprétation par l'interface.
 * La première ligne porte le type et le montant, ce qui permet une
 * détection fiable et rétrocompatible : un message ordinaire ne
 * déclenche rien.
 *
 *   Offre de prix : 70 000 F CFA
 *   Annonce : <titre>
 *   Lien : <url de l'annonce>
 *
 *   Contre-proposition : 75 000 F CFA
 *   Annonce : <titre>
 *   Lien : <url de l'annonce>
 *
 *   Offre acceptée : 70 000 F CFA
 *   Annonce : <titre>
 *   Lien : <url de l'annonce>
 *
 *   Offre refusée : 70 000 F CFA
 *   Annonce : <titre>
 *   Lien : <url de l'annonce>
 *
 *   Rendez-vous d'achat : samedi 20 décembre 2026 à 10:00
 *   Lieu : <lieu>
 *   Annonce : <titre>
 *   Lien : <url de l'annonce>
 */
import { supabase } from "@/lib/supabase";

export type OfferKind = "offer" | "counter" | "accepted" | "refused";

export interface ParsedOffer {
  kind: OfferKind;
  /** Montant en F CFA, entier strictement positif. */
  amount: number;
  listingTitle: string | null;
  listingUrl: string | null;
}

export interface ParsedMeeting {
  /** Date et heure du rendez-vous, reconstruites depuis le message. */
  date: Date;
  place: string;
  listingTitle: string | null;
  listingUrl: string | null;
}

const OFFER_LABELS: Record<OfferKind, string> = {
  offer: "Offre de prix",
  counter: "Contre-proposition",
  accepted: "Offre acceptée",
  refused: "Offre refusée",
};

/** Montant formaté à la française : « 70 000 » (espaces fines normalisées). */
export function formatAmountFcfa(amount: number): string {
  return Math.round(amount)
    .toLocaleString("fr-FR")
    .replace(/[  ]/g, " ");
}

/**
 * Lit un montant saisi par l'utilisateur (« 70 000 », « 70000 », « 70.000 »).
 * Retourne null si le texte n'est pas un entier strictement positif.
 */
export function parseAmountInput(raw: string): number | null {
  const compact = raw.replace(/[\s\u202f\u00a0]/g, "").replace(/fcfa$/i, "");
  // Entier plain (« 70000 ») ou milliers séparés par des points (« 70.000 ») ;
  // un point décimal (« 70.5 ») est refusé, le F CFA n'a pas de centimes.
  if (!/^\d+$/.test(compact) && !/^\d{1,3}(\.\d{3})+$/.test(compact)) return null;
  const cleaned = compact.replace(/\./g, "");
  const value = Number(cleaned);
  if (!Number.isSafeInteger(value) || value <= 0) return null;
  return value;
}

function listingUrl(listingId?: string | null): string | null {
  if (!listingId) return null;
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/listing/${listingId}`;
  }
  return `/listing/${listingId}`;
}

function buildStructuredMessage(
  firstLine: string,
  listingTitle?: string | null,
  listingId?: string | null,
  extraLines: string[] = [],
): string {
  const lines = [firstLine, ...extraLines];
  if (listingTitle?.trim()) lines.push(`Annonce : ${listingTitle.trim()}`);
  const url = listingUrl(listingId);
  if (url) lines.push(`Lien : ${url}`);
  return lines.join("\n");
}

export function buildOfferMessage(params: {
  kind: OfferKind;
  amount: number;
  listingTitle?: string | null;
  listingId?: string | null;
}): string {
  return buildStructuredMessage(
    `${OFFER_LABELS[params.kind]} : ${formatAmountFcfa(params.amount)} F CFA`,
    params.listingTitle,
    params.listingId,
  );
}

/**
 * Détecte un message structuré d'offre. La première ligne doit
 * correspondre exactement au format émis par {@link buildOfferMessage}
 * (montant entier, séparateurs espace acceptés) : un message ordinaire
 * qui mentionne un prix ne déclenche rien.
 */
export function parseOfferMessage(text: string | null | undefined): ParsedOffer | null {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  const first = (lines[0] ?? "").trim();
  const match = first.match(
    /^(Offre de prix|Contre-proposition|Offre acceptée|Offre refusée)\s*:\s*([\d\s  ]+)\s*F\s*CFA$/,
  );
  if (!match) return null;
  const amount = Number(match[2].replace(/[\s  ]/g, ""));
  if (!Number.isSafeInteger(amount) || amount <= 0) return null;

  const kind = (Object.entries(OFFER_LABELS).find(
    ([, label]) => label === match[1],
  )?.[0] ?? "offer") as OfferKind;

  let title: string | null = null;
  let url: string | null = null;
  for (const line of lines.slice(1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("Annonce :")) title = trimmed.slice("Annonce :".length).trim() || null;
    if (trimmed.startsWith("Lien :")) url = trimmed.slice("Lien :".length).trim() || null;
  }
  return { kind, amount, listingTitle: title, listingUrl: url };
}

/** Date lisible en français : « samedi 20 décembre 2026 à 10:00 ». */
export function formatMeetingDate(date: Date): string {
  const day = date.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${day} à ${time}`;
}

export function buildMeetingMessage(params: {
  date: Date;
  place: string;
  listingTitle?: string | null;
  listingId?: string | null;
}): string {
  return buildStructuredMessage(
    `Rendez-vous d'achat : ${formatMeetingDate(params.date)}`,
    params.listingTitle,
    params.listingId,
    [`Lieu : ${params.place.trim()}`],
  );
}

const FRENCH_MONTHS: Record<string, number> = {
  janvier: 0,
  février: 1,
  mars: 2,
  avril: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  août: 7,
  septembre: 8,
  octobre: 9,
  novembre: 10,
  décembre: 11,
};

/**
 * Détecte un message structuré de rendez-vous émis par
 * {@link buildMeetingMessage} et reconstruit la date (heure locale).
 */
export function parseMeetingMessage(
  text: string | null | undefined,
): ParsedMeeting | null {
  if (!text) return null;
  const lines = text.split(/\r?\n/);
  const first = (lines[0] ?? "").trim();
  const match = first.match(
    /^Rendez-vous d'achat\s*:\s*\S+\s+(\d{1,2})\s+(\S+)\s+(\d{4})\s+à\s+(\d{1,2}):(\d{2})$/,
  );
  if (!match) return null;
  const month = FRENCH_MONTHS[match[2].toLowerCase()];
  if (month === undefined) return null;
  const date = new Date(
    Number(match[3]),
    month,
    Number(match[1]),
    Number(match[4]),
    Number(match[5]),
  );
  if (Number.isNaN(date.getTime())) return null;

  let place = "";
  let title: string | null = null;
  let url: string | null = null;
  for (const line of lines.slice(1)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("Lieu :")) place = trimmed.slice("Lieu :".length).trim();
    if (trimmed.startsWith("Annonce :")) title = trimmed.slice("Annonce :".length).trim() || null;
    if (trimmed.startsWith("Lien :")) url = trimmed.slice("Lien :".length).trim() || null;
  }
  if (!place) return null;
  return { date, place, listingTitle: title, listingUrl: url };
}

/** Échappement iCalendar (RFC 5545) pour les champs texte. */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Horodatage UTC au format iCalendar : 20261220T090000Z. */
function icsTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Contenu d'un fichier .ics pour le rendez-vous : début à l'heure
 * choisie, fin une heure plus tard, titre de l'annonce en résumé,
 * lieu en LOCATION. Généré côté navigateur, rien n'est envoyé.
 */
export function buildMeetingIcs(params: {
  date: Date;
  place: string;
  listingTitle?: string | null;
  listingId?: string | null;
}): string {
  const start = params.date;
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const summary = params.listingTitle?.trim()
    ? `Rendez-vous d'achat — ${params.listingTitle.trim()}`
    : "Rendez-vous d'achat FasoMarket";
  const url = listingUrl(params.listingId);
  const uid = `fasomarket-rdv-${params.listingId ?? "annonce"}-${start.getTime()}@fasomarket`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FasoMarket//Rendez-vous d'achat//FR",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsTimestamp(new Date())}`,
    `DTSTART:${icsTimestamp(start)}`,
    `DTEND:${icsTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(params.place.trim())}`,
    ...(url ? [`DESCRIPTION:${escapeIcsText(`Annonce FasoMarket : ${url}`)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

/** Déclenche le téléchargement du .ics dans le navigateur. */
export function downloadMeetingIcs(params: {
  date: Date;
  place: string;
  listingTitle?: string | null;
  listingId?: string | null;
}): void {
  const blob = new Blob([buildMeetingIcs(params)], {
    type: "text/calendar;charset=utf-8",
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = "rendez-vous-fasomarket.ics";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/**
 * Envoi via la messagerie existante, depuis le détail d'une annonce :
 * même insertion dans `messages` que ChatModal (useRealtimeChat).
 * Retourne true si le message est parti. Aucun envoi automatique :
 * l'appelant ne l'invoque que sur un clic explicite confirmé.
 */
export async function sendListingMessage(params: {
  senderId: string;
  receiverId: string;
  listingId: string;
  content: string;
}): Promise<boolean> {
  const content = params.content.trim();
  if (!content || !params.senderId || !params.receiverId || !params.listingId) {
    return false;
  }
  const { error } = await supabase.from("messages").insert({
    listing_id: params.listingId,
    sender_id: params.senderId,
    receiver_id: params.receiverId,
    content,
    message_type: "user",
    priority: "low",
    read: false,
  });
  if (error) {
    console.error("Erreur d'envoi du message structuré :", error);
    return false;
  }
  return true;
}
