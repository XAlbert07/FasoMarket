import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BadgeCheck, MessageCircle, Send } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useRealtimeChat } from "@/hooks/useRealtimeChat";
import { cn } from "@/lib/utils";

interface ChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  listingId: string;
  receiverId: string;
  receiverName: string;
  receiverAvatar?: string;
  isVerified?: boolean;
}

const QUICK_REPLIES = [
  "Bonjour, l'article est-il toujours disponible ?",
  "Le prix est-il négociable ?",
  "Où peut-on se rencontrer ?",
];

/**
 * Discussion rapide depuis une annonce — même identité que la page Messages :
 * envoyé en vert profond, reçu en carte blanche bordée, réponses rapides
 * insérées dans le champ (jamais envoyées automatiquement).
 */
export const ChatModal: React.FC<ChatModalProps> = ({
  isOpen,
  onClose,
  listingId,
  receiverId,
  receiverName,
  receiverAvatar,
  isVerified = false,
}) => {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const navigate = useNavigate();

  const { messages, sendMessage, markAsRead, typing, onlineUsers, loading } = useRealtimeChat(
    listingId,
    receiverId
  );

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typing]);

  useEffect(() => {
    if (isOpen) markAsRead();
  }, [isOpen, markAsRead]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = message.trim();
    if (!text || sending) return;
    setSending(true);
    setMessage("");
    try {
      await sendMessage(text);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const insertQuickReply = (text: string) => {
    setMessage((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text));
    inputRef.current?.focus();
  };

  const handleNavigateToProfile = () => {
    onClose();
    navigate(`/seller-profile/${receiverId}`);
  };

  const isOnline = onlineUsers.includes(receiverId);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="flex h-[min(600px,92dvh)] flex-col gap-0 p-0 sm:max-w-md">
        <DialogHeader className="border-b border-border px-4 py-3">
          <div className="flex items-center gap-3 pr-8">
            <span className="relative shrink-0">
              <Avatar className="h-10 w-10 border border-border">
                <AvatarImage src={receiverAvatar} alt="" />
                <AvatarFallback className="bg-primary text-ui font-semibold text-primary-foreground">
                  {receiverName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              {isOnline && (
                <span className="absolute -bottom-0.5 -right-0.5 block h-3 w-3 rounded-full border-2 border-card bg-primary" />
              )}
            </span>
            <div className="min-w-0 flex-1 text-left">
              <button
                type="button"
                onClick={handleNavigateToProfile}
                className="flex max-w-full items-center gap-1.5 text-left hover:text-primary"
              >
                <DialogTitle className="truncate text-body font-semibold">
                  {receiverName}
                </DialogTitle>
                {isVerified && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-caption font-medium text-primary">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Vérifié
                  </span>
                )}
              </button>
              <p className="text-meta text-muted-foreground">
                {typing ? "En train d'écrire…" : isOnline ? "En ligne" : "Hors ligne"}
              </p>
            </div>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto bg-background px-4 py-4">
          {loading && messages.length === 0 ? (
            <div className="space-y-2" aria-label="Chargement des messages" aria-busy="true">
              <div className="skeleton-pulse h-10 w-3/5 rounded-lg bg-muted" />
              <div className="skeleton-pulse ml-auto h-10 w-1/2 rounded-lg bg-muted" />
              <div className="skeleton-pulse h-10 w-2/5 rounded-lg bg-muted" />
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-card text-muted-foreground">
                <MessageCircle className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <p className="mt-3 text-body font-semibold text-foreground">Début de la conversation</p>
              <p className="mt-1 max-w-[260px] text-ui text-muted-foreground">
                Posez votre question à {receiverName} au sujet de cette annonce.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {messages.map((msg) => {
                const mine = msg.sender_id !== receiverId;
                return (
                  <div key={msg.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                    <div
                      className={cn(
                        "max-w-[85%] rounded-lg px-3.5 py-2.5",
                        mine
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : "rounded-bl-sm border border-border bg-card text-foreground"
                      )}
                    >
                      <p className="whitespace-pre-wrap break-words text-body">{msg.content}</p>
                      <p
                        className={cn(
                          "tnum mt-1 text-right text-caption",
                          mine ? "text-primary-foreground/80" : "text-muted-foreground"
                        )}
                      >
                        {new Date(msg.created_at).toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}
              {typing && (
                <p className="pt-2 text-meta font-medium text-primary">
                  {receiverName} est en train d'écrire…
                </p>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        <div className="border-t border-border bg-card px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
          <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-2.5" aria-label="Réponses rapides">
            {QUICK_REPLIES.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => insertQuickReply(text)}
                className="h-9 shrink-0 rounded-full border border-border bg-background px-3.5 text-ui font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {text}
              </button>
            ))}
          </div>
          <form onSubmit={handleSendMessage} className="flex items-end gap-2">
            <label htmlFor="chat-modal-input" className="sr-only">
              Votre message
            </label>
            <textarea
              id="chat-modal-input"
              ref={inputRef}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={`Écrire à ${receiverName}…`}
              rows={1}
              disabled={loading}
              className="max-h-28 min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-60 md:text-body"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Envoyer le message"
              disabled={!message.trim() || loading || sending}
              className="h-11 w-11 shrink-0"
            >
              <Send className="h-5 w-5" strokeWidth={1.75} />
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
