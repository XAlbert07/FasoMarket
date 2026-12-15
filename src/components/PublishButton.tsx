// components/PublishButton.tsx
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuthContext } from "@/contexts/AuthContext";

interface PublishButtonProps {
  variant?: "default" | "amber" | "cta" | "outline";
  size?: "default" | "sm" | "lg";
  className?: string;
  showIcon?: boolean;
  children?: React.ReactNode;
}

/**
 * Publier est l'action de valeur de la marketplace : ambre par défaut
 * (identité V4), quel que soit l'écran. Logique auth inchangée :
 * non connecté → /login avec retour vers /publish.
 */
const PublishButton = ({
  variant = "amber",
  size = "default",
  className = "",
  showIcon = true,
  children = "Publier",
}: PublishButtonProps) => {
  const navigate = useNavigate();
  const { user } = useAuthContext();

  const handlePublish = () => {
    if (!user) {
      navigate("/login", { state: { from: "/publish" } });
    } else {
      navigate("/publish");
    }
  };

  return (
    <Button variant={variant} size={size} className={className} onClick={handlePublish}>
      {showIcon && <Plus className="h-4 w-4" strokeWidth={2.25} />}
      {children}
    </Button>
  );
};

export default PublishButton;
