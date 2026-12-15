import { useState } from "react";
import { Check, HandCoins, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  buildOfferMessage,
  formatAmountFcfa,
  parseAmountInput,
  type ParsedOffer,
} from "@/lib/offers";

interface OfferReplyBarProps {
  /** Offre ou contre-proposition reçue de l'autre partie. */
  offer: ParsedOffer;
  listingTitle?: string | null;
  listingId?: string | null;
  disabled?: boolean;
  /**
   * Envoi via la messagerie existante de l'écran Messages.
   * Retourne true si le message structuré est parti.
   */
  onSend: (text: string) => Promise<boolean>;
}

/**
 * Réponse à une offre reçue dans la conversation : accepter, refuser
 * ou contre-proposer un montant. Chaque réponse est un message
 * structuré envoyé par la messagerie existante, après un clic
 * explicite (confirmation pour accepter/refuser). Le parent ne monte
 * cette barre que pour la dernière offre de l'autre partie restée
 * sans réponse — jamais sur ses propres offres.
 */
const OfferReplyBar = ({
  offer,
  listingTitle,
  listingId,
  disabled = false,
  onSend,
}: OfferReplyBarProps) => {
  const [confirming, setConfirming] = useState<"accepted" | "refused" | null>(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const [counterText, setCounterText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  if (done || (offer.kind !== "offer" && offer.kind !== "counter")) return null;

  const send = async (kind: "accepted" | "refused" | "counter", amount: number) => {
    if (sending || disabled) return;
    setSending(true);
    setError(null);
    try {
      const ok = await onSend(
        buildOfferMessage({
          kind,
          amount,
          listingTitle: listingTitle || offer.listingTitle,
          listingId,
        }),
      );
      if (!ok) {
        setError("La réponse n'a pas pu être envoyée. Réessayez.");
        return;
      }
      setDone(true);
    } catch {
      setError("La réponse n'a pas pu être envoyée. Réessayez.");
    } finally {
      setSending(false);
    }
  };

  const submitCounter = (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseAmountInput(counterText);
    if (amount === null) {
      setError("Indiquez un montant entier supérieur à 0, en F CFA.");
      return;
    }
    void send("counter", amount);
  };

  return (
    <section
      aria-label="Répondre à l'offre"
      className="rounded-[10px] border border-primary/30 bg-card p-3.5 shadow-sm"
    >
      <p className="tnum flex items-start gap-2 text-ui text-foreground">
        <HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden />
        <span>
          {offer.kind === "counter" ? "Contre-proposition reçue" : "Offre reçue"} :{" "}
          <span className="font-semibold">{formatAmountFcfa(offer.amount)} F CFA</span>
          {listingTitle ? <> pour « {listingTitle} »</> : null}. Que répondez-vous ?
        </span>
      </p>

      {error && (
        <p className="mt-2 text-ui font-medium text-destructive" role="alert">
          {error}
        </p>
      )}

      {confirming ? (
        <div className="mt-3">
          <p className="tnum text-ui text-foreground" role="status">
            {confirming === "accepted"
              ? `Accepter l'offre de ${formatAmountFcfa(offer.amount)} F CFA ?`
              : `Refuser l'offre de ${formatAmountFcfa(offer.amount)} F CFA ?`}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              type="button"
              className="h-11 flex-1 sm:flex-none sm:px-5"
              disabled={sending || disabled}
              onClick={() => void send(confirming, offer.amount)}
            >
              {sending
                ? "Envoi en cours…"
                : confirming === "accepted"
                  ? "Confirmer l'acceptation"
                  : "Confirmer le refus"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 sm:flex-none sm:px-5"
              disabled={sending}
              onClick={() => setConfirming(null)}
            >
              Retour
            </Button>
          </div>
        </div>
      ) : counterOpen ? (
        <form onSubmit={submitCounter} className="mt-3" noValidate>
          <label htmlFor="counter-amount" className="text-ui font-medium text-foreground">
            Votre contre-proposition
          </label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Input
                id="counter-amount"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={counterText}
                onChange={(event) => {
                  setCounterText(event.target.value);
                  setError(null);
                }}
                placeholder="Ex. : 75 000"
                aria-invalid={Boolean(error)}
                className="tnum h-11 pr-16 text-base md:text-body"
              />
              <span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-meta font-medium text-muted-foreground"
              >
                F CFA
              </span>
            </div>
            <Button type="submit" className="h-11 shrink-0" disabled={sending || disabled}>
              {sending ? "Envoi en cours…" : "Envoyer la contre-proposition"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 shrink-0"
              disabled={sending}
              onClick={() => {
                setCounterOpen(false);
                setError(null);
              }}
            >
              Retour
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-11 flex-1 sm:flex-none sm:px-5"
            disabled={disabled}
            onClick={() => setConfirming("accepted")}
          >
            <Check className="h-4 w-4" strokeWidth={2.25} aria-hidden />
            Accepter
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 sm:flex-none sm:px-5"
            disabled={disabled}
            onClick={() => setConfirming("refused")}
          >
            <X className="h-4 w-4" strokeWidth={2} aria-hidden />
            Refuser
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 border-primary/40 text-primary hover:bg-primary/5 hover:text-primary sm:flex-none sm:px-5"
            disabled={disabled}
            onClick={() => setCounterOpen(true)}
          >
            Contre-proposer
          </Button>
        </div>
      )}
    </section>
  );
};

export default OfferReplyBar;
