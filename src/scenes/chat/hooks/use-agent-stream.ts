"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AgentStreamEventSchema } from "@/core/shared/schemas/agent";
import type { ChatMessageDTO, ToolTraceDTO } from "@/core/shared/schemas/session";

export interface StreamingDraft {
  content: string;
  ruleMatched?: string;
  engine?: string;
  requestId?: string;
  activeTool?: { toolName: string; inputSummary: string } | null;
  toolTraces: ToolTraceDTO[];
}

interface UseAgentStreamOptions {
  sessionId: string;
  initialMessages: ChatMessageDTO[];
}

/**
 * 业务场景专属前端 Hook（位于 scenes/chat/hooks）：
 * - 通过浏览器 fetch POST /api/agent/chat 消费标准 SSE 流
 * - 使用 core/shared 中的 Zod Schema 强类型解析每一帧事件
 * - 使用 AbortController 支持中途“停止生成”与卸载自动清理（对照 Angular RxJS switchMap/takeUntil）
 */
export function useAgentStream({
  sessionId,
  initialMessages,
}: UseAgentStreamOptions) {
  const [messages, setMessages] = useState<ChatMessageDTO[]>(initialMessages);
  const [isStreaming, setIsStreaming] = useState(false);
  const [draft, setDraft] = useState<StreamingDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // 组件卸载（或切换 sessionId 触发 key 卸载）时自动中止未完成的 SSE 流
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const sendPrompt = useCallback(
    async (rawPrompt: string) => {
      const prompt = rawPrompt.trim();
      if (!prompt || isStreaming) return;

      setError(null);
      setIsStreaming(true);

      const optimisticUserMsg: ChatMessageDTO = {
        id: `temp-user-${Date.now()}`,
        sessionId,
        role: "user",
        content: prompt,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, optimisticUserMsg]);

      const workingDraft: StreamingDraft = {
        content: "",
        toolTraces: [],
        activeTool: null,
      };
      setDraft({ ...workingDraft });

      const controller = new AbortController();
      abortRef.current = controller;

      let committed = false;

      try {
        const response = await fetch("/api/agent/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "text/event-stream",
          },
          body: JSON.stringify({ sessionId, prompt }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const payload = (await response.json().catch(() => null)) as {
            message?: string;
          } | null;
          throw new Error(
            payload?.message ?? `请求失败（HTTP ${response.status}）`,
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const dataLines = frame
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim());

            if (dataLines.length === 0) continue;

            let jsonObj: unknown;
            try {
              jsonObj = JSON.parse(dataLines.join("\n"));
            } catch {
              continue;
            }

            const parsed = AgentStreamEventSchema.safeParse(jsonObj);
            if (!parsed.success) continue;

            const event = parsed.data;
            switch (event.type) {
              case "meta": {
                workingDraft.requestId = event.requestId;
                workingDraft.engine = event.engine;
                workingDraft.ruleMatched = event.ruleMatched;
                setDraft({
                  ...workingDraft,
                  toolTraces: [...workingDraft.toolTraces],
                });
                break;
              }
              case "tool_call": {
                workingDraft.activeTool = {
                  toolName: event.toolName,
                  inputSummary: event.inputSummary,
                };
                setDraft({
                  ...workingDraft,
                  toolTraces: [...workingDraft.toolTraces],
                });
                break;
              }
              case "tool_result": {
                workingDraft.toolTraces.push({
                  toolName: event.toolName,
                  inputSummary: workingDraft.activeTool?.inputSummary ?? "",
                  outputSummary: event.outputSummary,
                  durationMs: event.durationMs,
                });
                workingDraft.activeTool = null;
                setDraft({
                  ...workingDraft,
                  toolTraces: [...workingDraft.toolTraces],
                });
                break;
              }
              case "delta": {
                workingDraft.content += event.text;
                setDraft({
                  ...workingDraft,
                  toolTraces: [...workingDraft.toolTraces],
                });
                break;
              }
              case "done": {
                committed = true;
                const finalMsg: ChatMessageDTO = {
                  id: event.assistantMessageId,
                  sessionId,
                  role: "assistant",
                  content: workingDraft.content,
                  createdAt: new Date().toISOString(),
                  ruleMatched: event.ruleMatched,
                  latencyMs: event.latencyMs,
                  toolTraces:
                    workingDraft.toolTraces.length > 0
                      ? [...workingDraft.toolTraces]
                      : undefined,
                };
                setMessages((prev) => [...prev, finalMsg]);
                setDraft(null);
                break;
              }
              case "error": {
                setError(event.message);
                setDraft(null);
                committed = true;
                break;
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          if (!committed && workingDraft.content.trim().length > 0) {
            setMessages((prev) => [
              ...prev,
              {
                id: `aborted-${Date.now()}`,
                sessionId,
                role: "assistant",
                content: `${workingDraft.content}\n\n_(已由用户主动停止生成)_`,
                createdAt: new Date().toISOString(),
                ruleMatched: workingDraft.ruleMatched,
                toolTraces:
                  workingDraft.toolTraces.length > 0
                    ? [...workingDraft.toolTraces]
                    : undefined,
              },
            ]);
          }
        } else {
          setError(err instanceof Error ? err.message : "流式连接异常中断");
        }
        setDraft(null);
      } finally {
        abortRef.current = null;
        setIsStreaming(false);
      }
    },
    [isStreaming, sessionId],
  );

  return {
    messages,
    draft,
    isStreaming,
    error,
    sendPrompt,
    stopStreaming,
  };
}
