"use client";

import { Bot, Cpu, User, Wrench } from "lucide-react";
import { CopyButton } from "@/components/interactive/copy-button";
import { Badge } from "@/components/ui/badge";
import type { ChatMessageDTO, ToolTraceDTO } from "@/core/shared/schemas/session";
import { formatShortTime } from "@/core/shared/utils/format";

interface MessageItemProps {
  message: ChatMessageDTO;
  isStreaming?: boolean;
  activeTool?: { toolName: string; inputSummary: string } | null;
}

function ToolTraceList({
  traces,
  activeTool,
}: {
  traces?: ToolTraceDTO[];
  activeTool?: { toolName: string; inputSummary: string } | null;
}) {
  if ((!traces || traces.length === 0) && !activeTool) return null;

  return (
    <div className="mb-3 space-y-2">
      {traces?.map((trace, idx) => (
        <details
          key={`${trace.toolName}-${idx}`}
          className="rounded-xl border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-xs dark:border-amber-400/25 dark:bg-amber-500/10"
        >
          <summary className="flex cursor-pointer items-center justify-between gap-2 font-medium text-amber-900 dark:text-amber-200">
            <span className="inline-flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mock Tool: {trace.toolName}</span>
            </span>
            <span className="font-mono text-[11px] opacity-75">
              {trace.durationMs}ms
            </span>
          </summary>
          <div className="mt-2 space-y-1 border-t border-amber-500/20 pt-2 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
            <p>
              <strong className="font-sans">入参：</strong>
              {trace.inputSummary}
            </p>
            <p>
              <strong className="font-sans">输出：</strong>
              {trace.outputSummary}
            </p>
          </div>
        </details>
      ))}

      {activeTool ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/8 px-3 py-2 text-xs text-sky-800 dark:text-sky-200"
        >
          <Cpu className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
          <span>
            正在执行模拟工具 <code className="font-mono">{activeTool.toolName}</code>
            …
          </span>
        </div>
      ) : null}
    </div>
  );
}

export function MessageItem({
  message,
  isStreaming = false,
  activeTool = null,
}: MessageItemProps) {
  const isUser = message.role === "user";

  return (
    <article
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
    >
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border ${
          isUser
            ? "border-sky-500/30 bg-sky-500/12 text-sky-700 dark:text-sky-300"
            : "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
        }`}
        aria-hidden="true"
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>

      <div
        className={`max-w-[85%] rounded-2xl border px-4 py-3 ${
          isUser
            ? "border-sky-500/25 bg-sky-600 text-white dark:bg-sky-500 dark:text-zinc-950"
            : "border-zinc-200 bg-white text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
        }`}
      >
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold">
              {isUser ? "你" : "Rule Engine Agent"}
            </span>
            {!isUser && message.ruleMatched ? (
              <Badge variant="server-core" className="px-2 py-0 text-[10px]">
                {message.ruleMatched}
              </Badge>
            ) : null}
            {!isUser && typeof message.latencyMs === "number" && message.latencyMs > 0 ? (
              <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                {message.latencyMs}ms
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            {!isUser && !isStreaming ? (
              <CopyButton text={message.content} />
            ) : null}
            <time dateTime={message.createdAt}>
              {formatShortTime(message.createdAt)}
            </time>
          </div>
        </div>

        {!isUser ? (
          <ToolTraceList traces={message.toolTraces} activeTool={activeTool} />
        ) : null}

        <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
          {message.content}
          {isStreaming ? (
            <span
              className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-sky-500 align-middle"
              aria-hidden="true"
            />
          ) : null}
        </div>
      </div>
    </article>
  );
}
