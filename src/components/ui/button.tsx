import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-cyan-500/20 text-cyan-100 border border-cyan-400/40 hover:bg-cyan-400/30 hover:shadow-[0_0_20px_rgba(34,211,238,0.35)]",
        ghost:
          "text-slate-300 hover:bg-white/5 hover:text-cyan-200 border border-transparent",
        outline:
          "border border-white/15 bg-white/5 text-slate-200 hover:border-cyan-400/40 hover:text-cyan-100",
        danger:
          "bg-rose-500/15 text-rose-200 border border-rose-400/30 hover:bg-rose-500/25",
        neon: "bg-gradient-to-r from-cyan-500/30 via-violet-500/25 to-fuchsia-500/30 text-white border border-cyan-300/30 shadow-[0_0_24px_rgba(34,211,238,0.25)] hover:brightness-110",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-6",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
