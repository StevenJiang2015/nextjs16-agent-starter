"use client";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  SendHorizontal,
  Sparkles,
  Square,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAgentStream } from "@/scenes/chat/hooks/use-agent-stream";
import { MessageItem } from "@/scenes/chat/message-item";
import type {
  ChatMessageDTO,
  ChatSessionDTO,
} from "@/core/shared/schemas/session";
import type {
  AgentCapabilityPreset,
  SystemHealthDTO,
} from "@/core/shared/types/architecture";

interface ChatWorkspaceProps {
  session: ChatSessionDTO;
  initialMessages: ChatMessageDTO[];
  presets: AgentCapabilityPreset[];
}

export function ChatWorkspace({
  session,
  initialMessages,
  presets,
}: ChatWorkspaceProps) {
  const [input, setInput] = useState("");
  const [health, setHealth] = useState<SystemHealthDTO | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  const { messages, draft, isStreaming, error, sendPrompt, stopStreaming } =
    useAgentStream({
      sessionId: session.id,
      initialMessages,
    });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, draft?.content, draft?.activeTool]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput("");
    await sendPrompt(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 遵循 Modern Web Guidance：中文输入法组词期间（isComposing）不触发提交
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (input.trim() && !isStreaming) {
        const current = input;
        setInput("");
        void sendPrompt(current);
      }
    }
  };

  const checkHealth = async () => {
    setCheckingHealth(true);
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as SystemHealthDTO;
        setHealth(data);
      }
    } finally {
      setCheckingHealth(false);
    }
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      {/* 会话顶部栏 */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white/80 px-5 py-3.5 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {session.title}
            </h1>
            <Badge variant="server-rsc">初始消息: RSC 直出</Badge>
            <Badge variant="server-route-handler">
              对话流: POST /api/agent/chat (SSE)
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Session ID: <code className="font-mono">{session.id}</code> · 当前由{" "}
            <code className="font-mono">MockRuleEngineAdapter</code> 驱动
          </p>
        </div>

        <button
          type="button"
          onClick={checkHealth}
          disabled={checkingHealth}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          <Activity className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          <span>{checkingHealth ? "检测中..." : "GET /api/health"}</span>
        </button>
      </header>

      {/* 可选健康检查回显条 */}
      {health ? (
        <div
          role="status"
          aria-live="polite"
          className="border-b border-emerald-500/25 bg-emerald-500/8 px-5 py-2.5 text-xs text-emerald-950 dark:text-emerald-200"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              Node.js {health.nodeVersion} · Route Handler 健康响应正常
            </span>
            <button
              type="button"
              onClick={() => setHealth(null)}
              className="underline opacity-75 hover:opacity-100"
            >
              收起
            </button>
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {health.adapters.map((item) => (
              <span
                key={item.name}
                className="rounded-md border border-emerald-500/30 bg-white/70 px-2 py-0.5 font-mono text-[11px] dark:bg-zinc-900/70"
              >
                {item.name}: {item.status} ({item.details})
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {/* 消息滚动区 */}
      <div className="flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && !draft ? (
            <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 p-6 text-center dark:border-zinc-700 dark:bg-zinc-900/50">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                新会话已就绪（通过 Server Action + updateTag 立即创建）
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                点击下方来自 Next.js 16{" "}
                <code className="font-mono">&apos;use cache&apos;</code>{" "}
                的规则预设，或自由输入提问开始测试 SSE 流式响应。
              </p>
            </div>
          ) : null}

          {messages.map((msg) => (
            <MessageItem key={msg.id} message={msg} />
          ))}

          {draft ? (
            <MessageItem
              message={{
                id: "streaming-draft",
                sessionId: session.id,
                role: "assistant",
                content: draft.content,
                createdAt: new Date().toISOString(),
                ruleMatched: draft.ruleMatched,
                toolTraces: draft.toolTraces,
              }}
              isStreaming
              activeTool={draft.activeTool}
            />
          ) : null}

          {error ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {error}
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* 底部规则快捷按钮 + 输入表单 */}
      <div className="border-t border-zinc-200 bg-white/90 px-5 py-4 backdrop-blur-xs dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="mx-auto max-w-3xl space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              规则预设（use cache）:
            </span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={isStreaming}
                title={preset.description}
                onClick={() => void sendPrompt(preset.prompt)}
                className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-sky-500 dark:hover:bg-sky-950/40"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
            <div className="flex-1">
              <label htmlFor="agent-prompt" className="sr-only">
                向 Mock 规则引擎 Agent 提问
              </label>
              <textarea
                id="agent-prompt"
                name="prompt"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入问题（如：RSC、缓存、proxy、angular、adapter）… Enter 发送，Shift+Enter 换行"
                enterKeyHint="send"
                disabled={isStreaming}
                className="min-h-12 w-full resize-y rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-base text-zinc-900 placeholder:text-sm placeholder:text-zinc-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={stopStreaming}
                className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-sm font-medium text-white transition hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>停止</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-zinc-950 dark:hover:bg-sky-400"
              >
                <SendHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>发送</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
