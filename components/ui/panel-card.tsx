"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface PanelCardProps extends React.ComponentProps<"article"> {
  flex?: boolean;
}

export function PanelCard({ className, flex, children, ...props }: PanelCardProps) {
  return (
    <article
      className={cn(
        "aa-card relative overflow-hidden",
        flex && "flex min-h-0 flex-col",
        className
      )}
      {...props}
    >
      <div className="aa-card-shine pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col">{children}</div>
    </article>
  );
}

interface PanelHeaderProps {
  title: React.ReactNode;
  subtitle?: string;
  badge?: React.ReactNode;
  className?: string;
}

export function PanelHeader({ title, subtitle, badge, className }: PanelHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-3 px-[18px] pt-[18px] pb-3", className)}>
      <div className="min-w-0">
        <h2 className="aa-title m-0">{title}</h2>
        {subtitle && <p className="aa-subtitle mt-1">{subtitle}</p>}
      </div>
      {badge}
    </div>
  );
}

export function AaBadge({
  children,
  variant = "default",
  className,
}: {
  children: React.ReactNode;
  variant?: "default" | "gold" | "red";
  className?: string;
}) {
  return (
    <span className={cn("aa-badge", variant !== "default" && `aa-badge-${variant}`, className)}>
      {children}
    </span>
  );
}

export function AaMetric({ className, children, ...props }: React.ComponentProps<"section">) {
  return (
    <section className={cn("aa-metric", className)} {...props}>
      {children}
    </section>
  );
}
