import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground shadow hover:bg-primary/80",
        safe: "gap-1 rounded-full border-secondary/30 bg-secondary/15 px-2 text-secondary-foreground shadow-none",
        status:
          "gap-1.5 rounded-full border-primary/20 bg-primary/10 px-2.5 text-primary shadow-none",
        warning:
          "rounded-full border-destructive/20 bg-destructive/10 px-2.5 text-destructive shadow-none",
        soft: "rounded-full border-border bg-muted px-2 text-muted-foreground shadow-none",
        count:
          "h-6 min-w-6 rounded-full border-transparent bg-accent px-2 text-accent-foreground shadow-none",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
        outline: "text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
