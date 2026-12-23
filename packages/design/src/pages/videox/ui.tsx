import type { ReactElement } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../components/ui/tooltip";
import { cn } from "../../lib/utils";

export function TipButton({
  label,
  onClick,
  className,
  side = "bottom",
  children,
}: {
  label: string;
  onClick?: () => void;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-label={label}
            onClick={onClick}
            className={cn(
              "inline-flex shrink-0 items-center justify-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-current/40",
              className,
            )}
          >
            {children}
          </button>
        }
      />
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
