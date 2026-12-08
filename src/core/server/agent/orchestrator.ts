import "server-only";

import { agentAdapter } from "@/core/server/adapters/rule-agent.adapter";
import { storeAdapter } from "@/core/server/adapters/store.adapter";
import type { AgentStreamEvent } from "@/core/shared/schemas/agent";
import type { ToolTraceDTO, UserDTO } from "@/core/shared/schemas/session";
import type { SystemHealthDTO } from "@/core/shared/types/architecture";

export interface RunAgentTurnParams {
  requestId: string;
  user: UserDTO;
  sessionId: string;
  prompt: string;
  signal?: AbortSignal;
}

/**
 * Agent 调用编排管理器（位于 core/server/agent）：
 * 1. 强制校验会话归属权（纵深防御，防 IDOR）
 * 2. 写入用户消息
 * 3. 调度 AgentAdapter 流式生成（含模拟 Tool Calling）
 * 4. 汇总并持久化助手回复，向上层 Route Handler 吐出标准化 SSE 事件流
 */
export async function* runAgentTurn(
  params: RunAgentTurnParams,
): AsyncGenerator<AgentStreamEvent> {
  const startedAt = Date.now();
  const session = await storeAdapter.getSessionById(params.sessionId);

  if (!session || session.ownerId !== params.user.id) {
    yield {
      type: "error",
      code: "FORBIDDEN_OR_NOT_FOUND",
      message: "会话不存在或无权访问该会话。",
    };
    return;
  }

  const history = await storeAdapter.listMessages(params.sessionId);
  const userMessage = await storeAdapter.appendMessage({
    sessionId: params.sessionId,
    role: "user",
    content: params.prompt,
  });

  const ruleMatched = agentAdapter.matchRuleName(params.prompt);

  yield {
    type: "meta",
    requestId: params.requestId,
    engine: agentAdapter.engineName,
    ruleMatched,
    userMessageId: userMessage.id,
  };

  let fullReply = "";
  const toolTraces: ToolTraceDTO[] = [];
  const pendingToolInputs = new Map<string, string>();

  try {
    for await (const chunk of agentAdapter.streamReply({
      requestId: params.requestId,
      user: params.user,
      sessionId: params.sessionId,
      prompt: params.prompt,
      history,
      signal: params.signal,
    })) {
      if (chunk.type === "tool_call") {
        pendingToolInputs.set(chunk.toolName, chunk.inputSummary);
        yield chunk;
      } else if (chunk.type === "tool_result") {
        toolTraces.push({
          toolName: chunk.toolName,
          inputSummary: pendingToolInputs.get(chunk.toolName) ?? "",
          outputSummary: chunk.outputSummary,
          durationMs: chunk.durationMs,
        });
        yield chunk;
      } else if (chunk.type === "delta") {
        fullReply += chunk.text;
        yield chunk;
      }
    }

    const latencyMs = Date.now() - startedAt;
    const assistantMessage = await storeAdapter.appendMessage({
      sessionId: params.sessionId,
      role: "assistant",
      content: fullReply,
      ruleMatched,
      latencyMs,
      toolTraces: toolTraces.length > 0 ? toolTraces : undefined,
    });

    yield {
      type: "done",
      assistantMessageId: assistantMessage.id,
      latencyMs,
      ruleMatched,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      // 用户主动点击“停止生成”时，保存已生成的部分文本以便回溯
      if (fullReply.trim().length > 0) {
        await storeAdapter.appendMessage({
          sessionId: params.sessionId,
          role: "assistant",
          content: `${fullReply}\n\n_(已由用户主动停止生成)_`,
          ruleMatched,
          latencyMs: Date.now() - startedAt,
          toolTraces: toolTraces.length > 0 ? toolTraces : undefined,
        });
      }
      return;
    }

    yield {
      type: "error",
      code: "AGENT_EXECUTION_FAILED",
      message: "规则引擎执行失败，请稍后重试。",
    };
  }
}

export function getSystemHealth(): SystemHealthDTO {
  return {
    status: "ok",
    runtime: "nodejs",
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
    adapters: [storeAdapter.healthCheck(), agentAdapter.healthCheck()],
  };
}
