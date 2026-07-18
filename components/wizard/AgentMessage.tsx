import { Leaf } from "lucide-react";

export function AgentMessage({
  eyebrow = "El agente pregunta",
  title,
  text,
  level = 1,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  level?: 1 | 2;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className="flex items-start gap-3">
      <div className="grid size-11 shrink-0 place-items-center rounded-full border border-primary/25 bg-primary/10 text-primary">
        <Leaf className="size-5" />
      </div>
      <div className="min-w-0 pt-0.5">
        <p className="text-[11px] font-bold uppercase tracking-[.14em] text-primary">{eyebrow}</p>
        <Heading className={level === 1 ? "font-heading mt-1 text-[26px] font-bold leading-[1.15] tracking-tight" : "font-heading mt-1 text-xl font-bold leading-[1.2] tracking-tight"}>
          {title}
        </Heading>
        {text && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>}
      </div>
    </div>
  );
}
