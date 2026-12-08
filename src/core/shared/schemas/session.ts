import { z } from "zod";

/**
 * 登录表单校验契约（客户端表单与服务端 Server Action 共享）
 */
export const LoginSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "显示名称至少需要 2 个字符")
    .max(32, "显示名称不能超过 32 个字符"),
  role: z.enum(["architect", "fullstack", "reviewer"]).default("fullstack"),
});

export type LoginInput = z.infer<typeof LoginSchema>;

/**
 * 创建会话校验契约
 */
export const CreateSessionSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "会话标题不能为空")
    .max(60, "会话标题不能超过 60 个字符"),
});

export type CreateSessionInput = z.infer<typeof CreateSessionSchema>;

/**
 * 脱敏后的当前用户 DTO（绝不包含内部凭据或密钥）
 */
export interface UserDTO {
  id: string;
  displayName: string;
  role: "architect" | "fullstack" | "reviewer";
}

export interface ToolTraceDTO {
  toolName: string;
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
}

export interface ChatMessageDTO {
  id: string;
  sessionId: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  ruleMatched?: string;
  latencyMs?: number;
  toolTraces?: ToolTraceDTO[];
}

export interface ChatSessionDTO {
  id: string;
  title: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}
