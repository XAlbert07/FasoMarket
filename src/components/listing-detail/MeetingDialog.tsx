import { useMemo, useState } from "react";
import { CalendarPlus, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildMeetingMessage,
  downloadMeetingIcs,
  formatMeetingDate,
  parseMeetingMessage,
} from "@/lib/offers";

/** Suggestions de lieux publics génériques, en texte plain. */
const PUBLIC_PLACE_SUGGESTIONS = ["Marché", "Gare", "Mairie", "Commissariat"];

interface MeetingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listingTitle?: string | null;
  listingId?: string | null;
  /**
   * Envoi du message structuré via la messagerie existante de l'écran
   * appelant (détail ou Messages). Retourne true si le message est parti.
   */
  onSend: (text: string) => Promise<boolean>;
}

function todayInputValue(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Proposition de rendez-vous d'achat : date, heure et lieu en texte
 * libre, envoyée comme message structuré dans la conversation, avec
 * génération d'un fichier .ics téléchargeable (durée 1 heure).
 * Aucun envoi automatique : tout part sur le clic « Envoyer la proposition ».
 */
const MeetingDialog = ({
  open,
  onOpenChange,
  listingTitle,
  listingId,
  onSend,
}: MeetingDialogProps) => {
  const [dateValue, setDateValue] = useState("");
  const [timeValue, setTimeValue] = useState("");
  const [place, setPlace] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentMeeting, setSentMeeting] = useState<{ date: Date; place: string } | null>(null);

  const meetingDate = useMemo(() => {
    if (!dateValue || !timeValue) return null;
    const date = new Date(`${dateValue}T${timeValue}`);
    return Number.isNaN(date.getTime()) ? null : date;
  }, [dateValue, timeValue]);

  const reset = () => {
    setError(null);
    setSending(false);
    setSentMeeting(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    if (!meetingDate) {
      setError("Choisissez une date et une heure.");
      return;
    }
    if (meetingDate.getTime() <= Date.now()) {
      setError("Choisissez une date et une heure à venir.");
      return;
    }
    const cleanPlace = place.trim();
    if (!cleanPlace) {
      setError("Indiquez un lieu de rendez-vous, de préférence un lieu public.");
      return;
    }
    setError(null);
    setSending(true);
    try {
      const ok = await onSend(
        buildMeetingMessage({
          date: meetingDate,
          place: cleanPlace,
          listingTitle,
          listingId,
        }),
      );
      if (!ok) {
        setError("La proposition n'a pas pu être envoyée. Réessayez.");
        return;
      }
      setSentMeeting({ date: meetingDate, place: cleanPlace });
    } catch {
      setError("La proposition n'a pas pu être envoyée. Réessayez.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-md gap-3 overflow-y-auto p-4 sm:p-5">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="flex items-center gap-2 text-section font-semibold">
            <CalendarPlus className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden />
            Proposer un rendez-vous
          </DialogTitle>
          <DialogDescription className="text-meta text-muted-foreground">
            {listingTitle
              ? `Pour l'annonce « ${listingTitle} ». La proposition part dans la conversation.`
              : "La proposition part dans la conversation."}{" "}
            Choisissez un lieu public et fréquenté.
          </DialogDescription>
        </DialogHeader>

        {sentMeeting ? (
          <div>
            <p className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-ui text-foreground" role="status">
              Proposition envoyée : {formatMeetingDate(sentMeeting.date)},{" "}
              {sentMeeting.place}.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="h-11 flex-1"
                onClick={() =>
                  downloadMeetingIcs({
                    date: sentMeeting.date,
                    place: sentMeeting.place,
                    listingTitle,
                    listingId,
                  })
                }
              >
                <Download className="h-4 w-4" strokeWidth={2} aria-hidden />
                Ajouter à mon calendrier (.ics)
              </Button>
              <Button
                type="button"
                className="h-11 flex-1"
                onClick={() => handleOpenChange(false)}
              >
                Fermer
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="meeting-date" className="text-ui font-medium text-foreground">
                  Date
                </label>
                <Input
                  id="meeting-date"
                  type="date"
                  value={dateValue}
                  min={todayInputValue()}
                  onChange={(event) => setDateValue(event.target.value)}
                  className="mt-1.5 h-11"
                  required
                />
              </div>
              <div>
                <label htmlFor="meeting-time" className="text-ui font-medium text-foreground">
                  Heure
                </label>
                <Input
                  id="meeting-time"
                  type="time"
                  value={timeValue}
                  onChange={(event) => setTimeValue(event.target.value)}
                  className="mt-1.5 h-11"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="meeting-place" className="text-ui font-medium text-foreground">
                Lieu
              </label>
              <Input
                id="meeting-place"
                type="text"
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                placeholder="Ex. : devant le grand marché de Koudougou"
                className="mt-1.5 h-11"
                maxLength={140}
                required
              />
              <div className="mt-2 flex flex-wrap gap-2" aria-label="Lieux publics suggérés">
                {PUBLIC_PLACE_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setPlace(suggestion)}
                    aria-pressed={place === suggestion}
                    className={
                      place === suggestion
                        ? "h-9 rounded-full border border-primary bg-primary/10 px-3.5 text-ui font-semibold text-primary"
                        : "h-9 rounded-full border border-border bg-background px-3.5 text-ui font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
                    }
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-meta text-muted-foreground">
                Complétez le lieu si besoin, par exemple « Marché de Koudougou ».
              </p>
            </div>

            {meetingDate && place.trim() && (
              <p className="rounded-lg bg-muted/50 px-3.5 py-2.5 text-ui text-foreground" aria-live="polite">
                Rendez-vous le {formatMeetingDate(meetingDate)}, {place.trim()}.
              </p>
            )}

            {error && (
              <p className="text-ui font-medium text-destructive" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={() => handleOpenChange(false)}
                disabled={sending}
              >
                Annuler
              </Button>
              <Button type="submit" className="h-11" disabled={sending}>
                {sending ? "Envoi en cours…" : "Envoyer la proposition"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
};

/**
 * Action sous un message de rendez-vous reçu (ou envoyé) dans Messages :
 * téléchargement du .ics reconstruit depuis le texte structuré.
 * Un message ordinaire ne rend rien.
 */
export const MeetingMessageActions = ({
  content,
  listingTitle,
  listingId,
}: {
  content: string;
  listingTitle?: string | null;
  listingId?: string | null;
}) => {
  const meeting = parseMeetingMessage(content);
  if (!meeting) return null;
  return (
    <div className="mt-1.5 flex justify-start">
      <button
        type="button"
        onClick={() =>
          downloadMeetingIcs({
            date: meeting.date,
            place: meeting.place,
            listingTitle: listingTitle || meeting.listingTitle,
            listingId,
          })
        }
        className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-ui font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
      >
        <Download className="h-4 w-4" strokeWidth={2} aria-hidden />
        Ajouter à mon calendrier (.ics)
      </button>
    </div>
  );
};

export default MeetingDialog;
