import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary border-primary hover:-translate-y-px",
  secondary: "bg-transparent border-rule-strong hover:bg-sheet-2",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

/** Destrutivo virá com o primeiro uso real (zona de perigo isolada, DESIGN.md › Buttons). */
export function Button({ variant = "secondary", className = "", type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={`transition-calm inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border px-6 font-semibold disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 ${variants[variant]} ${className}`}
      {...rest}
    />
  );
}
