import { cn } from "@/lib/utils";

export function Separator({
  className,
  orientation = "horizontal",
}: {
  className?: string;
  orientation?: "horizontal" | "vertical";
}) {
  return (
    <div
      role="separator"
      className={cn(
        "shrink-0 bg-gradient-to-r from-transparent via-cyan-400/30 to-transparent",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px bg-gradient-to-b",
        className,
      )}
    />
  );
}
