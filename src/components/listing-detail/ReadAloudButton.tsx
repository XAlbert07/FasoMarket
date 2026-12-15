import { useCallback, useEffect, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Lecture vocale de l'annonce (V5) : titre, prix, ville et description
 * lus en français par speechSynthesis. Absent si le navigateur ne
 * supporte pas la synthèse vocale. La lecture s'arrête à la sortie du
 * composant (changement d'annonce, retour arrière).
 */
export default function ReadAloudButton({
  title,
  price,
  location,
  description,
}: {
  title: string;
  price: number;
  location?: string | null;
  description?: string | null;
}) {
  const [supported] = useState(
    () =>
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined",
  );
  const [speaking, setSpeaking] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    utteranceRef.current = null;
    setSpeaking(false);
  }, [supported]);

  // Arrêt à la sortie du composant, sans couper une lecture lancée ailleurs
  // après notre départ : on ne coupe que si notre énoncé est encore le nôtre.
  useEffect(
    () => () => {
      if (utteranceRef.current && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        utteranceRef.current = null;
      }
    },
    [],
  );

  if (!supported) return null;

  const start = () => {
    const parts = [
      title.trim(),
      `Prix : ${Math.round(price).toLocaleString("fr-FR").replace(/,/g, " ")} francs CFA.`,
    ];
    if (location?.trim()) parts.push(`Ville : ${location.trim()}.`);
    if (description?.trim()) parts.push(description.trim());

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(parts.join(" "));
    utterance.lang = "fr-FR";
    utterance.rate = 0.98;
    const frenchVoice = window.speechSynthesis
      .getVoices()
      .find((voice) => voice.lang.toLowerCase().startsWith("fr"));
    if (frenchVoice) utterance.voice = frenchVoice;
    utterance.onend = () => {
      if (utteranceRef.current === utterance) {
        utteranceRef.current = null;
        setSpeaking(false);
      }
    };
    utterance.onerror = utterance.onend;
    utteranceRef.current = utterance;
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={speaking ? stop : start}
      aria-pressed={speaking}
      className="min-h-11 font-semibold"
    >
      {speaking ? (
        <Square className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      )}
      {speaking ? "Arrêter la lecture" : "Écouter l'annonce"}
    </Button>
  );
}
