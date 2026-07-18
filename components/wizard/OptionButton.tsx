import type { ReactNode } from "react";

export function OptionButton({
  icon,
  label,
  description,
  selected,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  description: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl border-2 p-3.5 text-left transition ${
        selected
          ? "border-primary bg-primary/12"
          : "border-[var(--line-soft)] bg-card active:scale-[.99] active:border-primary/40"
      }`}
    >
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl text-lg ${
          selected ? "bg-primary/20 text-primary" : "bg-white/5 text-foreground/80"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-bold leading-tight">{label}</span>
        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{description}</span>
      </span>
    </button>
  );
}
