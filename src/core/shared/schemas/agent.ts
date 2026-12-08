import { z } from "zod";

/**
 * 客户端调用 POST /api/agent/chat 的入参契约
 */
export const AgentChatRequestSchema = z.object({
  sessionId: z.string().trim().min(1, "缺少会话 ID"),
  prompt: z
    .string()
    .trim()
    .min(1, "请输入提问内容")
    .max(2000, "单次输入不能超过 2000 个字符"),
});

export type AgentChatRequest = z.infer<typeof AgentChatRequestSchema>;

/**
 * 前后端统一的 SSE 流式事件协议（Discriminated Union）
 * 后端 Route Handler 按此契约吐出 JSON，前端 scenes/chat Hook 按此契约安全解析
 */
export const AgentStreamEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("meta"),
    requestId: z.string(),
    engine: z.string(),
    ruleMatched: z.string(),
    userMessageId: z.string(),
  }),
  z.object({
    type: z.literal("tool_call"),
    toolName: z.string(),
    inputSummary: z.string(),
  }),
  z.object({
    type: z.literal("tool_result"),
    toolName: z.string(),
    outputSummary: z.string(),
    durationMs: z.number(),
  }),
  z.object({
    type: z.literal("delta"),
    text: z.string(),
  }),
  z.object({
    type: z.literal("done"),
    assistantMessageId: z.string(),
    latencyMs: z.number(),
    ruleMatched: z.string(),
  }),
  z.object({
    type: z.literal("error"),
    code: z.string(),
    message: z.string(),
  }),
]);

export type AgentStreamEvent = z.infer<typeof AgentStreamEventSchema>;
