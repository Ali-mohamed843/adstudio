import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-cobalt text-paper hover:bg-cobalt-deep",
  secondary: "border border-edge bg-paper text-ink hover:border-ink-soft",
  danger: "bg-danger text-paper hover:opacity-90",
};

export type ButtonVariant = keyof typeof variants;

/** Shared by <Button> and by links that should look like one. */
export function buttonStyles(variant: ButtonVariant = "primary", className?: string) {
  return cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60",
    variants[variant],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant };

export function Button({ variant, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonStyles(variant, className)} {...props} />;
}
