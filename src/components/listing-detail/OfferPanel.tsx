import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarPlus, Check, HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { formatPrice } from "@/lib/utils";
import {
  buildOfferMessage,
  formatAmountFcfa,
  parseAmountInput,
  sendListingMessage,
} from "@/lib/offers";
import MeetingDialog from "./MeetingDialog";

interface OfferPanelProps {
  listing: any;
  user: any;
  sellerName?: string | null;
}

/**
 * Faire une offre de prix depuis le détail, et proposer un rendez-vous.
 * Jamais sur sa propre annonce. L'envoi passe par la messagerie
 * existante (même insertion que ChatModal) après confirmation
 * explicite ; un visiteur non connecté est dirigé vers la connexion,
 * comme pour les autres actions qui exigent un compte.
 */
const OfferPanel = ({ listing, user, sellerName }: OfferPanelProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [confirmingAmount, setConfirmingAmount] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const [sentAmount, setSentAmount] = useState<number | null>(null);
  const [meetingOpen, setMeetingOpen] = useState(false);

  const isOwnListing = Boolean(user && listing.user_id === user.id);
  if (isOwnListing) return null;

  const askingPrice = Number(listing.price ?? 0) || 0;
  const conversationHref = `/messages?${new URLSearchParams({
    sellerId: String(listing.user_id ?? ""),
    sellerName: sellerName || listing.profiles?.full_name || "Vendeur",
    direct: "true",
    listingId: String(listing.id),
  }).toString()}`;

  const goToLogin = () => {
    navigate("/login", { state: { from: `/listing/${listing.id}` } });
  };

  const fillSuggestion = (ratio: number) => {
    if (askingPrice <= 0) return;
    const value = Math.max(100, Math.round((askingPrice * ratio) / 100) * 100);
    setAmountText(formatAmountFcfa(value));
    setError(null);
    setConfirmingAmount(null);
  };

  const requestConfirmation = (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      goToLogin();
      return;
    }
    const amount = parseAmountInput(amountText);
    if (amount === null) {
      setError("Indiquez un montant entier supérieur à 0, en F CFA.");
      setConfirmingAmount(null);
      return;
    }
    setError(null);
    setConfirmingAmount(amount);
  };

  const confirmSend = async () => {
    if (!user || confirmingAmount === null || sending) return;
    setSending(true);
    setError(null);
    const ok = await sendListingMessage({
      senderId: user.id,
      receiverId: listing.user_id,
      listingId: listing.id,
      content: buildOfferMessage({
        kind: "offer",
        amount: confirmingAmount,
        listingTitle: listing.title,
        listingId: listing.id,
      }),
    });
    setSending(false);
    if (!ok) {
      setError("L'offre n'a pas pu être envoyée. Réessayez.");
      return;
    }
    setSentAmount(confirmingAmount);
    setConfirmingAmount(null);
    toast({
      title: "Offre envoyée",
      description: `Votre offre de ${formatAmountFcfa(confirmingAmount)} F CFA est dans la conversation avec le vendeur.`,
    });
  };

  const sendMeeting = async (text: string): Promise<boolean> => {
    if (!user) {
      goToLogin();
      return false;
    }
    return sendListingMessage({
      senderId: user.id,
      receiverId: listing.user_id,
      listingId: listing.id,
      content: text,
    });
  };

  return (
    <section
      aria-labelledby="listing-offer-title"
      className="rounded-[10px] border border-border bg-card p-4 shadow-sm sm:p-5"
    >
      <h2
        id="listing-offer-title"
        className="flex items-center gap-2 text-ui font-semibold text-foreground"
      >
        <HandCoins className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden />
        Faire une offre
      </h2>
      <p className="tnum mt-1.5 text-ui text-muted-foreground">
        Prix demandé :{" "}
        <span className="font-semibold text-foreground">
          {formatPrice(askingPrice, listing.currency || "XOF")}
        </span>
        . Le vendeur pourra accepter, refuser ou contre-proposer dans la
        conversation.
      </p>

      {sentAmount !== null ? (
        <div className="mt-4">
          <p
            className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3.5 py-3 text-ui text-foreground"
            role="status"
          >
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2.25} aria-hidden />
            <span className="tnum">
              Offre de {formatAmountFcfa(sentAmount)} F CFA envoyée au vendeur.
            </span>
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button asChild className="h-11 flex-1">
              <Link to={conversationHref}>Voir la conversation</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1"
              onClick={() => {
                setSentAmount(null);
                setAmountText("");
              }}
            >
              Faire une autre offre
            </Button>
          </div>
        </div>
      ) : !user ? (
        <div className="mt-4">
          <p className="text-ui text-muted-foreground">
            Connectez-vous pour envoyer une offre au vendeur et suivre sa réponse
            dans vos messages.
          </p>
          <Button type="button" className="mt-3 h-11 w-full" onClick={goToLogin}>
            Se connecter pour faire une offre
          </Button>
        </div>
      ) : (
        <form onSubmit={requestConfirmation} className="mt-4" noValidate>
          <label htmlFor="offer-amount" className="text-ui font-medium text-foreground">
            Votre offre
          </label>
          <div className="relative mt-1.5">
            <Input
              id="offer-amount"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={amountText}
              onChange={(event) => {
                setAmountText(event.target.value);
                setError(null);
                setConfirmingAmount(null);
              }}
              placeholder="Ex. : 70 000"
              aria-describedby={error ? "offer-error" : undefined}
              aria-invalid={Boolean(error)}
              className="tnum h-12 pr-16 text-base md:text-body"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-meta font-medium text-muted-foreground"
            >
              F CFA
            </span>
          </div>

          {askingPrice > 0 && (
            <div className="mt-2 flex flex-wrap gap-2" aria-label="Montants suggérés">
              <button
                type="button"
                onClick={() => fillSuggestion(0.9)}
                className="tnum h-9 rounded-full border border-border bg-background px-3.5 text-ui font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                −10 % ({formatAmountFcfa(Math.max(100, Math.round((askingPrice * 0.9) / 100) * 100))} F CFA)
              </button>
              <button
                type="button"
                onClick={() => fillSuggestion(0.8)}
                className="tnum h-9 rounded-full border border-border bg-background px-3.5 text-ui font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                −20 % ({formatAmountFcfa(Math.max(100, Math.round((askingPrice * 0.8) / 100) * 100))} F CFA)
              </button>
            </div>
          )}

          {error && (
            <p id="offer-error" className="mt-2 text-ui font-medium text-destructive" role="alert">
              {error}
            </p>
          )}

          {confirmingAmount !== null ? (
            <div className="mt-4 rounded-lg border border-border bg-muted/40 px-3.5 py-3">
              <p className="tnum text-ui text-foreground" role="status">
                Envoyer une offre de{" "}
                <span className="font-semibold">
                  {formatAmountFcfa(confirmingAmount)} F CFA
                </span>{" "}
                au vendeur ?
              </p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button
                  type="button"
                  className="h-11 flex-1"
                  onClick={confirmSend}
                  disabled={sending}
                >
                  {sending ? "Envoi en cours…" : "Confirmer l'envoi"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={() => setConfirmingAmount(null)}
                  disabled={sending}
                >
                  Modifier le montant
                </Button>
              </div>
            </div>
          ) : (
            <Button type="submit" className="mt-4 h-12 w-full">
              Envoyer l&apos;offre
            </Button>
          )}
        </form>
      )}

      <Button
        type="button"
        variant="outline"
        className="mt-3 h-11 w-full"
        onClick={() => (user ? setMeetingOpen(true) : goToLogin())}
      >
        <CalendarPlus className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
        Proposer un rendez-vous
      </Button>

      <MeetingDialog
        open={meetingOpen}
        onOpenChange={setMeetingOpen}
        listingTitle={listing.title}
        listingId={listing.id}
        onSend={sendMeeting}
      />
    </section>
  );
};

export default OfferPanel;
