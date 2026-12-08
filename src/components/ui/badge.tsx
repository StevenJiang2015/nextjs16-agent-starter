import type { ReactNode } from "react";
import type { RuntimeLayer } from "@/core/shared/types/architecture";

const LAYER_STYLES: Record<RuntimeLayer | "neutral", string> = {
  "server-rsc":
    "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  "server-route-handler":
    "bg-amber-500/12 text-amber-800 border-amber-500/30 dark:text-amber-300",
  "server-core":
    "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
  client: "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:text-sky-300",
  shared:
    "bg-violet-500/12 text-violet-700 border-violet-500/30 dark:text-violet-300",
  neutral:
    "bg-zinc-500/10 text-zinc-700 border-zinc-500/25 dark:text-zinc-300",
};

interface BadgeProps {
  children: ReactNode;
  variant?: RuntimeLayer | "neutral";
  className?: string;
}

/**
 * 纯展示 UI 组件（故意不加 'use client'）：
 * - 被 Server Component 调用时：0 KB JS 进入浏览器 Bundle
 * - 被 Client Component 调用时：自动复用，零重复维护
 */
export function Badge({
  children,
  variant = "neutral",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${LAYER_STYLES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
