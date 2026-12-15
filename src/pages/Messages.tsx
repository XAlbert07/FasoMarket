import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { format, isToday, isYesterday } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertCircle,
  ArrowDown,
  CalendarPlus,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  ImageIcon,
  Mail,
  MessageCircle,
  Phone,
  Send,
  WifiOff,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  FilterChip,
  LoginRequired,
  SearchField,
  formatRelativeTime,
  normalizeText,
} from "@/components/account/account-ui";
import { useConversations } from "@/hooks/useConversations";
import type { Conversation } from "@/hooks/useConversations";
import { useAuthContext } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { cn, formatPrice } from "@/lib/utils";
import { parseOfferMessage } from "@/lib/offers";
import OfferReplyBar from "@/components/listing-detail/OfferReplyBar";
import MeetingDialog, {
  MeetingMessageActions,
} from "@/components/listing-detail/MeetingDialog";

const QUICK_REPLIES = [
  "Bonjour, l'article est-il toujours disponible ?",
  "Le prix est-il négociable ?",
  "Où peut-on se rencontrer ?",
];

const formatDateSeparator = (date: Date): string => {
  if (isToday(date)) return "Aujourd'hui";
  if (isYesterday(date)) return "Hier";
  return format(date, "EEEE d MMMM", { locale: fr });
};

const createReturnToMessagesUrl = (conversationId?: string, participantId?: string): string => {
  const params = new URLSearchParams({ fromProfile: "true" });
  if (conversationId && conversationId !== "new-conversation") params.set("conversationId", conversationId);
  if (participantId) params.set("participantId", participantId);
  return `/messages?${params.toString()}`;
};

const PresenceDot = ({ status }: { status: "online" | "offline" | "away" }) => (
  <span
    aria-hidden="true"
    className={cn(
      "block h-3 w-3 rounded-full border-2 border-card",
      status === "online" ? "bg-primary" : status === "away" ? "bg-amber" : "bg-muted-foreground/50"
    )}
  />
);

const ConversationSkeleton = () => (
  <div className="space-y-1 p-2" aria-label="Chargement des conversations" aria-busy="true">
    {Array.from({ length: 6 }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 rounded-lg p-3">
        <div className="skeleton-pulse h-12 w-12 shrink-0 rounded-full bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="skeleton-pulse h-4 w-2/5 rounded bg-muted" />
          <div className="skeleton-pulse h-3.5 w-4/5 rounded bg-muted" />
        </div>
      </div>
    ))}
  </div>
);

const Messages = () => {
  const { user } = useAuthContext();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const {
    conversations,
    messages,
    loading,
    userPresence,
    isConnected,
    hasMoreMessages,
    loadingMore,
    fetchMessages,
    loadMoreMessages,
    sendMessage,
    markAsRead,
    sendTyping,
    fetchConversations,
    clearMessages,
  } = useConversations(true);

  const [selected, setSelected] = useState<Conversation | null>(null);
  const [currentView, setCurrentView] = useState<"list" | "chat">("list");
  const [draft, setDraft] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [listingImages, setListingImages] = useState<Record<string, string>>({});
  const [meetingOpen, setMeetingOpen] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const nearBottomRef = useRef(true);
  const handledParamsRef = useRef<string>("");
  const pendingSelectRef = useRef<{ participantId: string; listingId: string | null } | null>(null);

  /* La conversation affichée suit les mises à jour temps réel (non lus, frappe). */
  const selectedConversation = useMemo(() => {
    if (!selected) return null;
    return conversations.find((c) => c.id === selected.id) ?? selected;
  }, [conversations, selected]);

  /*
   * Négociation : on regarde le dernier message structuré d'offre.
   * Boutons de réponse seulement si c'est une offre ou une
   * contre-proposition de l'autre partie, restée sans réponse
   * structurée. Ses propres offres et les messages ordinaires
   * ne déclenchent rien.
   */
  const pendingOffer = useMemo(() => {
    if (!user) return null;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const parsed = parseOfferMessage(messages[i].content);
      if (!parsed) continue;
      if (
        (parsed.kind === "offer" || parsed.kind === "counter") &&
        messages[i].sender_id !== user.id
      ) {
        return { messageId: messages[i].id, offer: parsed };
      }
      return null;
    }
    return null;
  }, [messages, user]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, c) => sum + c.unread_count, 0),
    [conversations]
  );

  /* Miniatures des annonces liées : lecture réelle, le hook ne les expose pas. */
  useEffect(() => {
    const ids = [...new Set(conversations.map((c) => c.listing_id).filter(Boolean))] as string[];
    const missing = ids.filter((id) => !(id in listingImages));
    if (missing.length === 0) return;
    let cancelled = false;
    supabase
      .from("listings")
      .select("id, images")
      .in("id", missing)
      .then(({ data }) => {
        if (cancelled || !data) return;
        setListingImages((prev) => {
          const next = { ...prev };
          missing.forEach((id) => {
            next[id] = "";
          });
          data.forEach((row: { id: string; images: string[] | null }) => {
            next[row.id] = row.images?.[0] ?? "";
          });
          return next;
        });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations]);

  const handleSelectConversation = useCallback(
    async (conversation: Conversation) => {
      setSelected(conversation);
      setCurrentView("chat");
      setFailedMessage(null);
      nearBottomRef.current = true;
      if (conversation.id === "new-conversation") {
        clearMessages();
        return;
      }
      await fetchMessages(conversation.participant_id, conversation.listing_id);
      if (conversation.unread_count > 0) {
        markAsRead(conversation.participant_id, conversation.listing_id);
      }
    },
    [clearMessages, fetchMessages, markAsRead]
  );

  /* Retour depuis un profil vendeur, ou arrivée directe depuis une annonce. */
  useEffect(() => {
    const key = searchParams.toString();
    if (!key || handledParamsRef.current === key || conversations.length === 0) return;

    const fromProfile = searchParams.get("fromProfile") === "true";
    const sellerId = searchParams.get("sellerId");
    const sellerName = searchParams.get("sellerName");
    const isDirect = searchParams.get("direct") === "true";

    if (fromProfile) {
      handledParamsRef.current = key;
      const conversationId = searchParams.get("conversationId");
      const participantId = searchParams.get("participantId");
      const target = conversations.find(
        (c) => c.id === conversationId || c.participant_id === participantId
      );
      if (target) handleSelectConversation(target);
      navigate("/messages", { replace: true });
      return;
    }

    if (sellerId && sellerName && isDirect) {
      handledParamsRef.current = key;
      const listingId = searchParams.get("listingId");
      const existing = conversations.find(
        (c) => c.participant_id === sellerId && c.listing_id === listingId
      ) ?? conversations.find((c) => c.participant_id === sellerId);
      if (existing) {
        handleSelectConversation(existing);
      } else {
        sessionStorage.setItem(
          "pendingConversation",
          JSON.stringify({ sellerId, sellerName, listingId: listingId || "" })
        );
        handleSelectConversation({
          id: "new-conversation",
          listing_id: listingId || null,
          listing_title: undefined,
          participant_id: sellerId,
          participant_name: sellerName,
          participant_email: "",
          participant_avatar: searchParams.get("sellerAvatar") || undefined,
          is_participant_registered: true,
          last_message: "",
          last_message_at: new Date().toISOString(),
          unread_count: 0,
          participant_status: "offline",
          is_typing: false,
        });
      }
      navigate("/messages", { replace: true });
    }
  }, [searchParams, conversations, navigate, handleSelectConversation]);

  /* Après le premier envoi d'une nouvelle conversation, rouvrir la vraie. */
  useEffect(() => {
    const pending = pendingSelectRef.current;
    if (!pending) return;
    const found = conversations.find(
      (c) => c.participant_id === pending.participantId && c.listing_id === pending.listingId
    );
    if (found) {
      pendingSelectRef.current = null;
      setSelected(found);
      fetchMessages(found.participant_id, found.listing_id);
    }
  }, [conversations, fetchMessages]);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
  }, []);

  useEffect(() => {
    if (currentView !== "chat" || messages.length === 0) return;
    const last = messages[messages.length - 1];
    if (nearBottomRef.current || last.sender_id === user?.id) {
      const t = setTimeout(() => scrollToBottom(messages.length > 1), 60);
      return () => clearTimeout(t);
    }
  }, [messages, currentView, scrollToBottom, user?.id]);

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distance < 120;
    setShowScrollDown(distance > 320);
  };

  const getProfileLink = (participantId: string, conversationId?: string): string => {
    const returnUrl = createReturnToMessagesUrl(conversationId, participantId);
    return `/seller-profile/${participantId}?${new URLSearchParams({
      returnTo: "messages",
      returnUrl: encodeURIComponent(returnUrl),
    }).toString()}`;
  };

  const getStatus = (userId: string | null): "online" | "offline" | "away" =>
    userId ? userPresence[userId]?.status || "offline" : "offline";

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!selectedConversation || selectedConversation.id === "new-conversation") return;
    if (value.length > 0 && !isTypingRef.current) {
      isTypingRef.current = true;
      sendTyping(selectedConversation.id, true);
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current && selectedConversation) {
        isTypingRef.current = false;
        sendTyping(selectedConversation.id, false);
      }
    }, 2000);
  };

  const insertQuickReply = (text: string) => {
    setDraft((prev) => (prev.trim() ? `${prev.trimEnd()} ${text}` : text));
    inputRef.current?.focus();
  };

  const sendText = async (text: string): Promise<boolean> => {
    if (!selectedConversation || isSending) return false;
    setIsSending(true);
    try {
      if (isTypingRef.current) {
        isTypingRef.current = false;
        sendTyping(selectedConversation.id, false);
      }
      let targetUserId: string;
      let targetListingId: string | null;
      const wasNew = selectedConversation.id === "new-conversation";
      if (wasNew) {
        const pendingData = sessionStorage.getItem("pendingConversation");
        if (!pendingData) throw new Error("Données de conversation manquantes");
        const parsed = JSON.parse(pendingData);
        targetUserId = parsed.sellerId;
        targetListingId = parsed.listingId || null;
      } else {
        targetUserId = selectedConversation.participant_id;
        targetListingId = selectedConversation.listing_id;
      }
      const success = await sendMessage(targetUserId, text, targetListingId);
      if (success) {
        setFailedMessage(null);
        if (wasNew) {
          sessionStorage.removeItem("pendingConversation");
          pendingSelectRef.current = { participantId: targetUserId, listingId: targetListingId };
          fetchConversations();
        }
        inputRef.current?.focus();
      } else {
        setFailedMessage(text);
      }
      return success;
    } catch {
      setFailedMessage(text);
      return false;
    } finally {
      setIsSending(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || !isConnected) return;
    setDraft("");
    const ok = await sendText(text);
    if (!ok) setDraft((prev) => prev || text);
  };

  const filteredConversations = useMemo(() => {
    const query = normalizeText(searchTerm);
    return conversations.filter((conv) => {
      if (unreadOnly && conv.unread_count === 0) return false;
      if (!query) return true;
      return [conv.participant_name, conv.listing_title ?? "", conv.last_message]
        .some((field) => normalizeText(field).includes(query));
    });
  }, [conversations, searchTerm, unreadOnly]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10">
          <LoginRequired
            icon={<MessageCircle className="h-6 w-6" strokeWidth={1.75} />}
            title="Connexion requise"
            description="Connectez-vous pour voir vos conversations avec les acheteurs et les vendeurs."
          >
            <Button asChild className="w-full">
              <Link to="/login">Se connecter</Link>
            </Button>
          </LoginRequired>
        </main>
      </div>
    );
  }

  const listingThumb = (conv: Conversation) =>
    conv.listing_id ? listingImages[conv.listing_id] : undefined;

  return (
    <div className="flex h-[100dvh] flex-col bg-background">
      <Header />

      {!isConnected && (
        <div className="flex items-center justify-center gap-2 border-b border-border bg-card px-4 py-2.5 text-ui font-medium text-destructive">
          <WifiOff className="h-4 w-4" strokeWidth={1.75} />
          Connexion perdue. Reconnexion en cours, vos messages ne partiront pas avant son retour.
        </div>
      )}

      <main className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 lg:px-4 lg:py-5">
        <div className="flex min-h-0 flex-1 overflow-hidden bg-card lg:rounded-lg lg:border lg:border-border">
          {/* ── Liste des conversations ─────────────────────────────── */}
          <section
            aria-label="Conversations"
            className={cn(
              "min-h-0 w-full flex-col border-border lg:flex lg:w-[380px] lg:shrink-0 lg:border-r",
              currentView === "chat" ? "hidden" : "flex"
            )}
          >
            <div className="border-b border-border p-4 pb-3">
              <div className="flex items-baseline justify-between gap-3">
                <h1 className="text-page font-bold text-foreground">Messages</h1>
                <span className="tnum text-meta text-muted-foreground">
                  {conversations.length} conversation{conversations.length > 1 ? "s" : ""}
                  {totalUnread > 0 && (
                    <>
                      {" · "}
                      <span className="font-semibold text-foreground">
                        {totalUnread} non lu{totalUnread > 1 ? "s" : ""}
                      </span>
                    </>
                  )}
                </span>
              </div>
              <SearchField
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Nom, annonce ou message…"
                label="Rechercher dans les conversations"
                className="mt-3"
              />
              <div className="mt-3 flex gap-2">
                <FilterChip active={!unreadOnly} onClick={() => setUnreadOnly(false)}>
                  Toutes
                </FilterChip>
                <FilterChip active={unreadOnly} onClick={() => setUnreadOnly(true)}>
                  Non lus
                  {totalUnread > 0 && (
                    <span className="tnum inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber px-1 text-caption font-bold text-amber-foreground">
                      {totalUnread > 99 ? "99+" : totalUnread}
                    </span>
                  )}
                </FilterChip>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading && conversations.length === 0 ? (
                <ConversationSkeleton />
              ) : filteredConversations.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-14 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <MessageCircle className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <h2 className="mt-4 text-body font-semibold text-foreground">
                    {searchTerm
                      ? "Aucune conversation trouvée"
                      : unreadOnly
                        ? "Aucun message non lu"
                        : "Aucune conversation"}
                  </h2>
                  <p className="mt-1 text-ui text-muted-foreground">
                    {searchTerm
                      ? "Essayez un autre nom, une autre annonce ou un autre mot du message."
                      : unreadOnly
                        ? "Vous avez lu toutes vos conversations."
                        : "Quand un acheteur ou un vendeur vous écrira au sujet d'une annonce, la conversation apparaîtra ici."}
                  </p>
                  {!searchTerm && !unreadOnly && (
                    <Button asChild variant="outline" className="mt-5">
                      <Link to="/listings">Parcourir les annonces</Link>
                    </Button>
                  )}
                  {(searchTerm || unreadOnly) && (
                    <Button
                      variant="outline"
                      className="mt-5"
                      onClick={() => {
                        setSearchTerm("");
                        setUnreadOnly(false);
                      }}
                    >
                      Tout afficher
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="p-2">
                  {filteredConversations.map((conv) => {
                    const thumb = listingThumb(conv);
                    const isActive = selectedConversation?.id === conv.id;
                    return (
                      <li key={conv.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectConversation(conv)}
                          aria-current={isActive ? "true" : undefined}
                          className={cn(
                            "flex w-full items-start gap-3 rounded-lg border border-transparent p-3 text-left transition-colors",
                            isActive ? "border-primary/30 bg-primary/5" : "hover:bg-muted/60"
                          )}
                        >
                          <span className="relative shrink-0">
                            <Avatar className="h-12 w-12 border border-border">
                              <AvatarImage src={conv.participant_avatar || undefined} alt="" />
                              <AvatarFallback className="bg-primary text-ui font-semibold text-primary-foreground">
                                {conv.participant_name.charAt(0).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="absolute -bottom-0.5 -right-0.5">
                              {conv.is_participant_registered ? (
                                <PresenceDot status={getStatus(conv.participant_id)} />
                              ) : (
                                <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-card bg-muted-foreground text-card">
                                  <Mail className="h-2.5 w-2.5" strokeWidth={2} />
                                </span>
                              )}
                            </span>
                          </span>

                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span
                                className={cn(
                                  "truncate text-body text-foreground",
                                  conv.unread_count > 0 ? "font-bold" : "font-semibold"
                                )}
                              >
                                {conv.participant_name}
                              </span>
                              <span className="tnum shrink-0 text-caption text-muted-foreground">
                                {formatRelativeTime(conv.last_message_at)}
                              </span>
                            </span>

                            <span className="mt-0.5 flex items-center gap-2">
                              <span
                                className={cn(
                                  "min-w-0 flex-1 truncate text-ui",
                                  conv.is_typing
                                    ? "font-medium text-primary"
                                    : conv.unread_count > 0
                                      ? "font-semibold text-foreground"
                                      : "text-muted-foreground"
                                )}
                              >
                                {conv.is_typing ? "En train d'écrire…" : conv.last_message || "Nouvelle conversation"}
                              </span>
                              {conv.unread_count > 0 && (
                                <span className="tnum inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber px-1.5 text-caption font-bold text-amber-foreground">
                                  {conv.unread_count > 99 ? "99+" : conv.unread_count}
                                </span>
                              )}
                            </span>

                            {conv.listing_title && (
                              <span className="mt-2 flex items-center gap-2 rounded-md border border-border bg-background p-1.5 pr-2.5">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt=""
                                    className="h-9 w-9 shrink-0 rounded object-cover"
                                    loading="lazy"
                                  />
                                ) : (
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                                    <ImageIcon className="h-4 w-4" strokeWidth={1.75} />
                                  </span>
                                )}
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-meta font-medium text-foreground">
                                    {conv.listing_title}
                                  </span>
                                  {typeof conv.listing_price === "number" && conv.listing_price > 0 && (
                                    <span className="tnum block text-meta font-semibold text-primary">
                                      {formatPrice(conv.listing_price, conv.listing_currency || "XOF")}
                                    </span>
                                  )}
                                </span>
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          {/* ── Fil de discussion ───────────────────────────────────── */}
          <section
            aria-label="Discussion"
            className={cn(
              "min-h-0 min-w-0 flex-1 flex-col bg-background",
              currentView === "list" ? "hidden lg:flex" : "flex"
            )}
          >
            {!selectedConversation ? (
              <div className="flex flex-1 items-center justify-center px-6">
                <div className="max-w-sm text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <MessageCircle className="h-6 w-6" strokeWidth={1.75} />
                  </div>
                  <h2 className="mt-4 text-section font-semibold text-foreground">
                    Choisissez une conversation
                  </h2>
                  <p className="mt-1.5 text-body text-muted-foreground">
                    Sélectionnez une conversation à gauche pour lire et répondre aux messages.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="border-b border-border bg-card">
                  <div className="flex items-center gap-2 px-3 py-2.5 sm:px-4">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 shrink-0 lg:hidden"
                      onClick={() => setCurrentView("list")}
                      aria-label="Retour aux conversations"
                    >
                      <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
                    </Button>
                    <span className="relative shrink-0">
                      <Avatar className="h-10 w-10 border border-border">
                        <AvatarImage src={selectedConversation.participant_avatar || undefined} alt="" />
                        <AvatarFallback className="bg-primary text-ui font-semibold text-primary-foreground">
                          {selectedConversation.participant_name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      {selectedConversation.is_participant_registered && (
                        <span className="absolute -bottom-0.5 -right-0.5">
                          <PresenceDot status={getStatus(selectedConversation.participant_id)} />
                        </span>
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      {selectedConversation.is_participant_registered && selectedConversation.participant_id ? (
                        <Link
                          to={getProfileLink(selectedConversation.participant_id, selectedConversation.id)}
                          className="block truncate text-body font-semibold text-foreground hover:text-primary"
                        >
                          {selectedConversation.participant_name}
                        </Link>
                      ) : (
                        <p className="truncate text-body font-semibold text-foreground">
                          {selectedConversation.participant_name}
                        </p>
                      )}
                      <p className="text-meta text-muted-foreground">
                        {selectedConversation.is_typing
                          ? "En train d'écrire…"
                          : !selectedConversation.is_participant_registered
                            ? "Visiteur sans compte"
                            : getStatus(selectedConversation.participant_id) === "online"
                              ? "En ligne"
                              : getStatus(selectedConversation.participant_id) === "away"
                                ? "Absent"
                                : "Hors ligne"}
                      </p>
                    </div>
                  </div>

                  {selectedConversation.listing_id && selectedConversation.listing_title && (
                    <Link
                      to={`/listing/${selectedConversation.listing_id}`}
                      className="flex items-center gap-3 border-t border-border px-4 py-2 transition-colors hover:bg-muted/60"
                    >
                      {listingThumb(selectedConversation) ? (
                        <img
                          src={listingThumb(selectedConversation)}
                          alt=""
                          className="h-11 w-11 shrink-0 rounded-md object-cover"
                        />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
                          <ImageIcon className="h-5 w-5" strokeWidth={1.75} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-ui font-semibold text-foreground">
                          {selectedConversation.listing_title}
                        </span>
                        <span className="block text-meta text-muted-foreground">
                          Voir l'annonce
                          {typeof selectedConversation.listing_price === "number" &&
                            selectedConversation.listing_price > 0 && (
                              <span className="tnum font-semibold text-primary">
                                {" · "}
                                {formatPrice(
                                  selectedConversation.listing_price,
                                  selectedConversation.listing_currency || "XOF"
                                )}
                              </span>
                            )}
                        </span>
                      </span>
                    </Link>
                  )}
                </div>

                <div className="relative min-h-0 flex-1">
                  <div
                    ref={messagesContainerRef}
                    onScroll={handleMessagesScroll}
                    className="h-full overflow-y-auto px-3 py-4 sm:px-5"
                  >
                    {hasMoreMessages && selectedConversation.id !== "new-conversation" && (
                      <div className="mb-4 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={loadingMore}
                          onClick={() =>
                            loadMoreMessages(
                              selectedConversation.participant_id,
                              selectedConversation.listing_id
                            )
                          }
                        >
                          {loadingMore ? "Chargement…" : "Messages plus anciens"}
                        </Button>
                      </div>
                    )}

                    {messages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-card text-muted-foreground">
                          <MessageCircle className="h-6 w-6" strokeWidth={1.75} />
                        </div>
                        <h2 className="mt-4 text-body font-semibold text-foreground">
                          Début de la conversation
                        </h2>
                        <p className="mt-1 max-w-xs text-ui text-muted-foreground">
                          Écrivez votre premier message à {selectedConversation.participant_name}.
                          Une réponse rapide ci-dessous peut vous aider à commencer.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {messages.map((message, index) => {
                          const mine = message.sender_id === user.id;
                          const date = new Date(message.created_at);
                          const prev = index > 0 ? new Date(messages[index - 1].created_at) : null;
                          const showDate = !prev || date.toDateString() !== prev.toDateString();
                          const sending = String(message.id).startsWith("temp-");
                          return (
                            <div key={message.id}>
                              {showDate && (
                                <div className="flex justify-center py-3">
                                  <span className="rounded-full border border-border bg-card px-3 py-1 text-caption font-medium capitalize text-muted-foreground">
                                    {formatDateSeparator(date)}
                                  </span>
                                </div>
                              )}
                              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                                <div
                                  className={cn(
                                    "max-w-[85%] rounded-lg px-3.5 py-2.5 sm:max-w-[70%]",
                                    mine
                                      ? "rounded-br-sm bg-primary text-primary-foreground"
                                      : "rounded-bl-sm border border-border bg-card text-foreground"
                                  )}
                                >
                                  <p className="whitespace-pre-wrap break-words text-body">{message.content}</p>
                                  <p
                                    className={cn(
                                      "tnum mt-1 flex items-center justify-end gap-1 text-caption",
                                      mine ? "text-primary-foreground/80" : "text-muted-foreground"
                                    )}
                                  >
                                    {sending ? (
                                      <>
                                        <Clock className="h-3.5 w-3.5" strokeWidth={1.75} />
                                        Envoi…
                                      </>
                                    ) : (
                                      <>
                                        {date.toLocaleTimeString("fr-FR", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                        {mine &&
                                          (message.read ? (
                                            <span className="inline-flex items-center gap-0.5">
                                              <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                                              Lu
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-0.5">
                                              <Check className="h-3.5 w-3.5" strokeWidth={1.75} />
                                              Envoyé
                                            </span>
                                          ))}
                                      </>
                                    )}
                                  </p>
                                </div>
                              </div>
                              <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
                                <MeetingMessageActions
                                  content={message.content}
                                  listingTitle={selectedConversation.listing_title}
                                  listingId={selectedConversation.listing_id}
                                />
                              </div>
                            </div>
                          );
                        })}
                        {selectedConversation.is_typing && (
                          <p className="pt-2 text-meta font-medium text-primary">
                            {selectedConversation.participant_name} est en train d'écrire…
                          </p>
                        )}
                        <div ref={messagesEndRef} />
                      </div>
                    )}
                  </div>

                  {showScrollDown && (
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="Aller au dernier message"
                      onClick={() => scrollToBottom(true)}
                      className="absolute bottom-3 right-3 h-11 w-11 rounded-full bg-card shadow-md"
                    >
                      <ArrowDown className="h-5 w-5" strokeWidth={1.75} />
                    </Button>
                  )}
                </div>

                <div className="border-t border-border bg-card px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5 sm:px-4">
                  {failedMessage && (
                    <div className="mb-2.5 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2.5">
                      <AlertCircle className="h-4 w-4 shrink-0 text-destructive" strokeWidth={1.75} />
                      <p className="min-w-0 flex-1 text-ui text-foreground">
                        Message non envoyé : « {failedMessage} »
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSending || !isConnected}
                        onClick={async () => {
                          const ok = await sendText(failedMessage);
                          if (ok) setDraft("");
                        }}
                      >
                        Réessayer
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setFailedMessage(null)}>
                        Ignorer
                      </Button>
                    </div>
                  )}

                  {selectedConversation.is_participant_registered ? (
                    <>
                      {pendingOffer && (
                        <div className="pb-2.5">
                          <OfferReplyBar
                            key={pendingOffer.messageId}
                            offer={pendingOffer.offer}
                            listingTitle={selectedConversation.listing_title}
                            listingId={selectedConversation.listing_id}
                            disabled={!isConnected || isSending}
                            onSend={(text) => sendText(text)}
                          />
                        </div>
                      )}
                      <div
                        className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-2.5"
                        aria-label="Réponses rapides"
                      >
                        <button
                          type="button"
                          onClick={() => setMeetingOpen(true)}
                          disabled={!isConnected}
                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-background px-3.5 text-ui font-semibold text-primary transition-colors hover:bg-primary/5 disabled:opacity-60"
                        >
                          <CalendarPlus className="h-4 w-4" strokeWidth={2} aria-hidden />
                          Proposer un rendez-vous
                        </button>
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
                      <form onSubmit={handleSend} className="flex items-end gap-2">
                        <label htmlFor="message-input" className="sr-only">
                          Votre message
                        </label>
                        <textarea
                          id="message-input"
                          ref={inputRef}
                          value={draft}
                          onChange={(e) => handleDraftChange(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSend();
                            }
                          }}
                          placeholder={`Écrire à ${selectedConversation.participant_name}…`}
                          rows={1}
                          disabled={!isConnected}
                          className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-60 md:text-body"
                        />
                        <Button
                          type="submit"
                          size="icon"
                          aria-label="Envoyer le message"
                          disabled={!draft.trim() || !isConnected || isSending}
                          className="h-11 w-11 shrink-0"
                        >
                          <Send className="h-5 w-5" strokeWidth={1.75} />
                        </Button>
                      </form>
                      <p className="mt-1.5 hidden text-caption text-muted-foreground sm:block">
                        Entrée pour envoyer, Maj + Entrée pour aller à la ligne.
                      </p>
                    </>
                  ) : (
                    <div className="py-1">
                      <p className="text-ui text-muted-foreground">
                        Cette personne n'a pas de compte FasoMarket. Répondez-lui directement :
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {selectedConversation.participant_email && (
                          <Button variant="outline" asChild>
                            <a href={`mailto:${selectedConversation.participant_email}`}>
                              <Mail className="h-4 w-4" strokeWidth={1.75} />
                              Écrire un e-mail
                            </a>
                          </Button>
                        )}
                        {selectedConversation.participant_phone && (
                          <Button variant="outline" asChild>
                            <a href={`tel:${selectedConversation.participant_phone}`}>
                              <Phone className="h-4 w-4" strokeWidth={1.75} />
                              Appeler
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <MeetingDialog
        open={meetingOpen}
        onOpenChange={setMeetingOpen}
        listingTitle={selectedConversation?.listing_title}
        listingId={selectedConversation?.listing_id}
        onSend={(text) => sendText(text)}
      />
    </div>
  );
};

export default Messages;
