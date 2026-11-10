import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        brand: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        brandMark:
          "inline-flex h-auto gap-2 border-0 bg-transparent p-0 text-foreground shadow-none hover:bg-transparent",
        heroLink: "h-auto gap-2 bg-transparent px-2 py-2 text-foreground hover:bg-accent",
        textLink:
          "h-auto gap-2 bg-transparent p-0 text-primary shadow-none hover:bg-transparent hover:underline",
        icon: "h-9 w-9 rounded-md border border-border bg-card p-0 text-foreground shadow-none hover:bg-accent",
        cartIcon:
          "relative h-10 w-10 rounded-md border border-border bg-card p-0 text-foreground shadow-none hover:bg-accent",
        profile:
          "h-10 gap-2 rounded-md border border-border bg-card px-2 text-foreground shadow-none hover:bg-accent",
        nav: "h-10 gap-2 rounded-md bg-transparent px-3 text-muted-foreground shadow-none hover:bg-accent hover:text-foreground",
        navActive:
          "h-10 gap-2 rounded-md bg-secondary text-secondary-foreground shadow-none hover:bg-secondary/90",
        chip: "h-8 rounded-full border border-border bg-card px-3 text-muted-foreground shadow-none hover:bg-accent hover:text-foreground",
        chipActive:
          "h-8 rounded-full border border-primary bg-primary px-3 text-primary-foreground shadow-none hover:bg-primary/90",
        outline:
          "border border-border bg-card text-foreground shadow-none hover:bg-accent hover:text-accent-foreground",
        safe: "h-7 gap-1 rounded-full border border-secondary/30 bg-secondary/15 px-2 text-secondary-foreground shadow-none",
        soft: "h-6 gap-1 rounded-full border-border bg-muted px-2 text-muted-foreground shadow-none",
        count:
          "h-6 min-w-6 rounded-full border-transparent bg-accent px-2 text-accent-foreground shadow-none",
        status:
          "h-7 gap-1.5 rounded-full border-primary/20 bg-primary/10 px-2.5 text-primary shadow-none",
        warning:
          "h-7 rounded-full border-destructive/20 bg-destructive/10 px-2.5 text-destructive shadow-none",
        destructive: "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        secondary: "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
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
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
