import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { storeAdapter } from "@/core/server/adapters/store.adapter";
import { requireUser } from "@/core/server/dal/auth.dal";
import type {
  ChatMessageDTO,
  ChatSessionDTO,
} from "@/core/shared/schemas/session";
import type { AgentCapabilityPreset } from "@/core/shared/types/architecture";

/**
 * Next.js 16 Cache Components 示范：
 * 显式使用 'use cache' + cacheLife + cacheTag，
 * 该数据无用户敏感信息，会在构建/请求期缓存并直接预渲染进静态壳中。
 */
export async function getRuleEnginePresets(): Promise<AgentCapabilityPreset[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("agent-presets");

  return [
    {
      id: "preset-rsc",
      label: "RSC vs Route Handler",
      prompt: "app/api 里的 route handler 是不是 RSC 组件？两者边界怎么划？",
      ruleTag: "rule.rsc-vs-route-handler",
      description: "验证术语纠偏与渲染/HTTP 双管线差异",
    },
    {
      id: "preset-cache",
      label: "Next.js 16 显式缓存",
      prompt: "讲讲 Next.js 16 的 use cache、updateTag 和 Suspense 怎么配合？",
      ruleTag: "rule.cache-components",
      description: "触发 Cache Components 与 Read-Your-Writes 规则",
    },
    {
      id: "preset-proxy",
      label: "proxy.ts 与 DAL 鉴权",
      prompt: "为什么 proxy.ts 不能单独做安全防线？当前请求如何完成 DAL 鉴权？",
      ruleTag: "rule.proxy-and-auth",
      description: "实时回显当前登录用户的纵深鉴权链路",
    },
    {
      id: "preset-angular",
      label: "Angular v16 迁移映射",
      prompt: "从 Angular v16 的 Module、RxJS 和 Service 映射到这个项目怎么理解？",
      ruleTag: "rule.angular-migration",
      description: "输出 Angular 到四层目录的精准思维映射",
    },
    {
      id: "preset-adapter",
      label: "Adapter 与健康状态",
      prompt: "检查一下当前 core/server 里的 Adapter 连接状态和替换方式",
      ruleTag: "rule.adapter-health",
      description: "触发模拟 Tool Calling 检查适配器注册表",
    },
  ];
}

/**
 * 动态读取当前用户的会话列表（调用 requireUser 强鉴权 + 自动初始化欢迎会话）
 */
export async function listMySessions(): Promise<ChatSessionDTO[]> {
  const user = await requireUser();
  await storeAdapter.ensureSeedSessions(user.id, user.displayName);
  return storeAdapter.listSessionsByOwner(user.id);
}

/**
 * 读取指定会话详情与历史消息（强校验 ownerId === user.id 防越权）
 */
export async function getMySessionDetail(sessionId: string): Promise<{
  session: ChatSessionDTO;
  messages: ChatMessageDTO[];
} | null> {
  const user = await requireUser();
  await storeAdapter.ensureSeedSessions(user.id, user.displayName);

  const session = await storeAdapter.getSessionById(sessionId);
  if (!session || session.ownerId !== user.id) {
    return null;
  }

  const messages = await storeAdapter.listMessages(sessionId);
  return { session, messages };
}

export async function createMySession(title: string): Promise<ChatSessionDTO> {
  const user = await requireUser();
  return storeAdapter.createSession(user.id, title);
}

export async function deleteMySession(sessionId: string): Promise<boolean> {
  const user = await requireUser();
  return storeAdapter.deleteSession(sessionId, user.id);
}
