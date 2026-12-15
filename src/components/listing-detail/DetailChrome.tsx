import { MessageCircle, MessageSquare, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DetailMobileBottomBarProps {
  listing: any;
  showPhoneNumber: boolean;
  phoneLoading: boolean;
  onShowPhoneNumber: () => void;
  onSendMessage: () => void;
  onHidePhoneNumber: () => void;
  onCallPhone: () => void;
  onOpenWhatsApp: () => void;
  formatPhoneNumber: (phone: string) => string;
}

/**
 * Barre d'action mobile fixe : Appeler / WhatsApp / Message selon les
 * coordonnées réellement renseignées. Masquée sur desktop, où les mêmes
 * actions vivent dans la carte vendeur.
 */
export const DetailMobileBottomBar = ({
  listing,
  showPhoneNumber,
  phoneLoading,
  onShowPhoneNumber,
  onSendMessage,
  onHidePhoneNumber,
  onCallPhone,
  onOpenWhatsApp,
  formatPhoneNumber,
}: DetailMobileBottomBarProps) => {
  const phone = listing.contact_phone || listing.profiles?.phone || null;
  const hasWhatsApp = Boolean(listing.contact_whatsapp || listing.contact_phone);
  const actionsCount = 1 + (phone ? 1 : 0) + (hasWhatsApp ? 1 : 0);
  const gridClass =
    actionsCount === 3 ? "grid-cols-3" : actionsCount === 2 ? "grid-cols-2" : "grid-cols-1";

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 shadow-[0_-4px_16px_-8px_hsl(160_20%_10%/0.25)] backdrop-blur-sm lg:hidden">
      <div className="mx-auto max-w-7xl px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        {phone && showPhoneNumber && (
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <p className="tnum text-price font-bold tracking-wide text-foreground">
              {formatPhoneNumber(phone)}
            </p>
            <button
              type="button"
              onClick={onHidePhoneNumber}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              aria-label="Masquer le numéro"
            >
              <X className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        )}

        <div className={`grid gap-2 ${gridClass}`}>
          {phone &&
            (showPhoneNumber ? (
              <Button type="button" onClick={onCallPhone} className="h-12 gap-1.5 px-1 text-ui">
                <Phone className="h-[18px] w-[18px]" strokeWidth={2} />
                Appeler
              </Button>
            ) : (
              <Button
                type="button"
                onClick={onShowPhoneNumber}
                disabled={phoneLoading}
                aria-label="Voir le numéro du vendeur"
                className="h-12 gap-1.5 px-1 text-ui"
              >
                <Phone className="h-[18px] w-[18px]" strokeWidth={2} />
                {phoneLoading ? "Un instant…" : "Numéro"}
              </Button>
            ))}

          {hasWhatsApp && (
            <Button
              type="button"
              variant="outline"
              onClick={onOpenWhatsApp}
              className="h-12 gap-1.5 border-primary/40 px-1 text-ui text-primary hover:bg-primary/5 hover:text-primary"
            >
              <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2} />
              WhatsApp
            </Button>
          )}

          <Button
            type="button"
            variant={phone || hasWhatsApp ? "outline" : "default"}
            onClick={onSendMessage}
            className="h-12 gap-1.5 px-1 text-ui"
          >
            <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2} />
            Message
          </Button>
        </div>
      </div>
    </div>
  );
};
