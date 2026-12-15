import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/**
 * Recherche vocale (V5) via Web Speech API, en français.
 * Le bouton n'existe que si le navigateur expose SpeechRecognition
 * (Chrome/Edge Android et desktop ; absent sur Firefox et Safari iOS
 * selon versions). Le résultat final est remonté par onResult : le
 * parent l'insère dans le champ et lance la recherche comme une saisie.
 */

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const getRecognitionConstructor = (): SpeechRecognitionConstructor | null => {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
};

export const isVoiceSearchSupported = (): boolean =>
  getRecognitionConstructor() !== null;

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed":
    "Le micro est refusé. Autorisez le micro dans les réglages du navigateur, ou tapez votre recherche.",
  "service-not-allowed":
    "La recherche vocale n'est pas autorisée sur cet appareil. Tapez votre recherche.",
  "no-speech":
    "Aucune voix entendue. Réessayez en parlant près du micro, ou tapez votre recherche.",
  "audio-capture":
    "Aucun micro utilisable n'a été trouvé. Tapez votre recherche.",
  network:
    "La recherche vocale a besoin d'une connexion. Vérifiez le réseau, ou tapez votre recherche.",
  "language-not-supported":
    "La recherche vocale en français n'est pas disponible sur cet appareil. Tapez votre recherche.",
};

export default function VoiceSearchButton({
  onResult,
  className,
}: {
  onResult: (transcript: string) => void;
  className?: string;
}) {
  const { toast } = useToast();
  const [supported] = useState(isVoiceSearchSupported);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;

  useEffect(
    () => () => {
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    },
    [],
  );

  if (!supported) return null;

  const stop = () => {
    recognitionRef.current?.stop();
  };

  const start = () => {
    const Constructor = getRecognitionConstructor();
    if (!Constructor) return;
    const recognition = new Constructor();
    recognition.lang = "fr-FR";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          const transcript = result[0].transcript.trim();
          if (transcript) onResultRef.current(transcript);
        }
      }
    };
    recognition.onerror = (event) => {
      setListening(false);
      if (event.error === "aborted") return;
      toast({
        title: "Recherche vocale",
        description:
          ERROR_MESSAGES[event.error] ??
          "La recherche vocale a échoué. Tapez votre recherche.",
        variant: "destructive",
      });
    };
    recognition.onend = () => {
      setListening(false);
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      recognitionRef.current = null;
    }
  };

  return (
    <button
      type="button"
      onClick={listening ? stop : start}
      aria-pressed={listening}
      aria-label={
        listening
          ? "Écoute en cours. Touchez pour arrêter."
          : "Rechercher à la voix"
      }
      className={cn(
        "absolute right-1.5 top-1/2 z-10 flex h-9 min-w-9 -translate-y-1/2 items-center justify-center gap-1.5 rounded-full px-2 text-meta font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        listening
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-muted hover:text-foreground",
        className,
      )}
    >
      {listening ? (
        <>
          <span
            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-primary-foreground"
            aria-hidden="true"
          />
          Écoute…
        </>
      ) : (
        <Mic className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  );
}
