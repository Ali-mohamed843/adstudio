import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const variants = {
  primary: "bg-lime text-night hover:bg-lime-light",
  secondary: "outline-line hover:bg-current/10 aria-pressed:bg-ink aria-pressed:text-lamp",
  dark: "bg-ink text-lamp hover:bg-pine",
  danger: "bg-danger text-paper hover:opacity-90",
};

export type ButtonVariant = keyof typeof variants;

/** Shared by <Button> and by links that should look like one. */
export function buttonStyles(variant: ButtonVariant = "primary", className?: string) {
  return cn(
    // A pill that tightens under the pointer and gives when pressed.
    "inline-flex min-h-11.5 items-center justify-center gap-2 rounded-full px-5 font-semibold whitespace-nowrap",
    "transition-[transform,background-color,border-radius] duration-300 ease-spring hover:rounded-2xl active:scale-95",
    "disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:rounded-full",
    variants[variant],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant };

export function Button({ variant, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonStyles(variant, className)} {...props} />;
}
