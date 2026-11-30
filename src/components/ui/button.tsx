import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "focus-ring inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background,color,border,opacity,transform] duration-150 disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0 active:translate-y-px",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-cream hover:bg-ink-2 border border-ink shadow-xs",
        accent:
          "bg-accent text-white border border-accent hover:bg-accent-deep hover:border-accent-deep shadow-xs",
        outline:
          "border border-line-strong bg-surface text-ink hover:bg-paper-deep/60 hover:border-ink/25",
        ghost: "border border-transparent text-graphite hover:bg-ink/[0.05] hover:text-ink",
        subtle: "border border-transparent bg-paper-deep/75 text-ink hover:bg-paper-deep",
        danger: "border border-danger/25 bg-danger/8 text-danger hover:bg-danger/14",
        inverse:
          "bg-surface text-ink border border-surface hover:bg-paper-deep",
      },
      size: {
        sm: "h-8.5 rounded-[5px] px-3 text-[13px]",
        md: "h-10 rounded-[6px] px-4 text-[14px]",
        lg: "h-11 rounded-[6px] px-5 text-[14.5px]",
        icon: "size-9 rounded-[6px]",
        "icon-sm": "size-8 rounded-[5px]",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { buttonVariants };
