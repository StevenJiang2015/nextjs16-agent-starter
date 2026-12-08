import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

/**
 * 纯展示卡片容器（无 'use client'，保持 RSC 兼容）
 */
export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-zinc-200/80 bg-white/90 shadow-xs backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-900/80 ${className}`}
    >
      {children}
    </div>
  );
}
