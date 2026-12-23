import { type ButtonHTMLAttributes, type ReactNode, type Ref } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "ink" | "danger";
type Size = "sm" | "md" | "lg";

const base =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-bold " +
  "disabled:pointer-events-none aria-disabled:pointer-events-none";

/** Filled and outlined buttons sit on a solid edge and press down onto it. Ghost buttons are flat. */
const variants: Record<Variant, string> = {
  primary:
    "pressable bg-accent text-on-accent [--edge:var(--accent-edge)] hover:bg-accent-hover active:bg-accent-press " +
    "disabled:bg-line disabled:text-ink-4",
  ink: "pressable bg-ink text-bg [--edge:var(--ink-3)] disabled:bg-line disabled:text-ink-4",
  secondary:
    "pressable border-2 border-line-strong bg-surface text-ink [--edge:var(--line-strong)] hover:bg-sunken " +
    "disabled:text-ink-4",
  ghost:
    "text-ink-2 transition-[transform,background-color,color] duration-150 ease-out hover:bg-sunken hover:text-ink " +
    "active:scale-[0.97] disabled:opacity-45",
  danger: "pressable bg-red text-bg [--edge:var(--red-edge)] disabled:bg-line disabled:text-ink-4",
};

const sizes: Record<Size, string> = {
  sm: "h-9 rounded-md px-3.5 text-sm [--edge-depth:2px]",
  md: "h-11 rounded-[14px] px-5 text-[0.9375rem]",
  lg: "h-[3.25rem] rounded-2xl px-7 text-[1.0625rem] [--edge-depth:4px]",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  ref?: Ref<HTMLButtonElement>;
  children?: ReactNode;
};

export function Button({ variant = "secondary", size = "md", className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(base, variants[variant], sizes[size], className)} {...props} />;
}

/** Class string for links that should look like buttons. */
export function buttonClass(variant: Variant = "secondary", size: Size = "md", className?: string): string {
  return cn(base, variants[variant], sizes[size], className);
}

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Required: icon-only buttons need a name for screen readers and tooltips. */
  label: string;
  size?: "sm" | "md";
  active?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function IconButton({ label, size = "md", active, className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md text-ink-2",
        "transition-[transform,background-color,color] duration-150 ease-out",
        "hover:bg-sunken hover:text-ink active:scale-[0.94] disabled:pointer-events-none disabled:opacity-40",
        size === "sm" ? "size-8 [&_svg]:size-4" : "size-10 [&_svg]:size-[1.125rem]",
        active && "bg-sunken text-ink",
        className,
      )}
      {...props}
    />
  );
}
