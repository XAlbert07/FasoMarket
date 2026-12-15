import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface GuestMessageData {
  name: string;
  email: string;
  phone: string;
  message: string;
}

interface ListingGuestMessageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: GuestMessageData;
  loading: boolean;
  onChange: (field: keyof GuestMessageData, value: string) => void;
  onSubmit: () => void;
}

/** Message au vendeur sans compte : le vendeur répond aux coordonnées laissées. */
export const ListingGuestMessageModal = ({
  open,
  onOpenChange,
  data,
  loading,
  onChange,
  onSubmit,
}: ListingGuestMessageModalProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-[10px] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-section font-semibold">Contacter le vendeur</DialogTitle>
          <DialogDescription className="text-ui text-muted-foreground">
            Sans compte, laissez vos coordonnées : le vendeur vous répondra directement.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="guest-name" className="text-ui font-medium">
              Nom complet *
            </Label>
            <Input
              id="guest-name"
              value={data.name}
              onChange={(e) => onChange("name", e.target.value)}
              placeholder="Votre nom complet"
              autoComplete="name"
              className="h-12 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-email" className="text-ui font-medium">
              Email *
            </Label>
            <Input
              id="guest-email"
              type="email"
              value={data.email}
              onChange={(e) => onChange("email", e.target.value)}
              placeholder="votre@email.com"
              autoComplete="email"
              className="h-12 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-phone" className="text-ui font-medium">
              Téléphone (facultatif)
            </Label>
            <Input
              id="guest-phone"
              type="tel"
              value={data.phone}
              onChange={(e) => onChange("phone", e.target.value)}
              placeholder="+226 70 00 00 00"
              autoComplete="tel"
              className="h-12 text-base"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="guest-message" className="text-ui font-medium">
              Message *
            </Label>
            <Textarea
              id="guest-message"
              value={data.message}
              onChange={(e) => onChange("message", e.target.value)}
              rows={4}
              className="resize-none text-base"
            />
          </div>

          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
              className="h-12 flex-1"
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={onSubmit}
              disabled={loading || !data.name.trim() || !data.email.trim() || !data.message.trim()}
              className="h-12 flex-1"
            >
              {loading ? (
                <>
                  <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={2} />
                  Envoi…
                </>
              ) : (
                <>
                  <Send className="h-[18px] w-[18px]" strokeWidth={2} />
                  Envoyer
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
