import "server-only";

import { randomUUID } from "node:crypto";
import type {
  ChatMessageDTO,
  ChatSessionDTO,
  ToolTraceDTO,
} from "@/core/shared/schemas/session";
import type { AdapterHealthItem } from "@/core/shared/types/architecture";

/**
 * 数据存储 Adapter 抽象契约
 * 后续切换真实 PostgreSQL（Prisma / Drizzle）时，仅需提供新的实现类，
 * 无需修改 DAL、Orchestrator 或 Route Handler。
 */
export interface StoreAdapter {
  ensureSeedSessions(ownerId: string, ownerDisplayName: string): Promise<void>;
  listSessionsByOwner(ownerId: string): Promise<ChatSessionDTO[]>;
  getSessionById(sessionId: string): Promise<ChatSessionDTO | null>;
  createSession(ownerId: string, title: string): Promise<ChatSessionDTO>;
  deleteSession(sessionId: string, ownerId: string): Promise<boolean>;
  listMessages(sessionId: string): Promise<ChatMessageDTO[]>;
  appendMessage(input: {
    sessionId: string;
    role: "user" | "assistant";
    content: string;
    ruleMatched?: string;
    latencyMs?: number;
    toolTraces?: ToolTraceDTO[];
  }): Promise<ChatMessageDTO>;
  healthCheck(): AdapterHealthItem;
}

interface InternalSessionRecord {
  id: string;
  title: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

interface GlobalStoreState {
  sessions: Map<string, InternalSessionRecord>;
  messages: Map<string, ChatMessageDTO[]>;
  seededOwners: Set<string>;
}

const globalForStore = globalThis as typeof globalThis & {
  __NEXTJS16_MOCK_STORE__?: GlobalStoreState;
};

/**
 * 进程级单例挂载至 globalThis：
 * 防止 Next.js 开发态热重载（HMR）重复初始化导致连接池/内存数据丢失。
 * 注意：仅存储“连接/数据存储实例”，绝不在此存放当前请求的登录态！
 */
function getGlobalState(): GlobalStoreState {
  if (!globalForStore.__NEXTJS16_MOCK_STORE__) {
    globalForStore.__NEXTJS16_MOCK_STORE__ = {
      sessions: new Map(),
      messages: new Map(),
      seededOwners: new Set(),
    };
  }
  return globalForStore.__NEXTJS16_MOCK_STORE__;
}

class InMemoryStoreAdapter implements StoreAdapter {
  private get state(): GlobalStoreState {
    return getGlobalState();
  }

  async ensureSeedSessions(
    ownerId: string,
    ownerDisplayName: string,
  ): Promise<void> {
    if (this.state.seededOwners.has(ownerId)) return;
    this.state.seededOwners.add(ownerId);

    const now = new Date().toISOString();
    const sessionId = `sess-${ownerId.slice(0, 8)}-arch`;

    this.state.sessions.set(sessionId, {
      id: sessionId,
      title: "Next.js 16 架构与规则引擎演练",
      ownerId,
      createdAt: now,
      updatedAt: now,
    });

    this.state.messages.set(sessionId, [
      {
        id: `msg-${randomUUID().slice(0, 8)}`,
        sessionId,
        role: "assistant",
        content: [
          `你好，${ownerDisplayName}！欢迎进入 **Next.js 16 全栈参考工作台**。`,
          "",
          "当前会话由 `app/workspace/[sessionId]/page.tsx`（RSC）在服务端经 `core/server/dal` 鉴权并拉取，然后流式交付给 `scenes/chat` 客户端交互工作台。",
          "",
          "你可以直接点击下方快捷问题，或输入包含以下关键词的问题来测试 **Mock 规则引擎 Agent（SSE 流式 + 模拟 Tool Calling）**：",
          "- `RSC` / `route handler`：对比服务端组件与 HTTP 接口层边界",
          "- `缓存` / `use cache` / `updateTag`：解析 Next.js 16 Cache Components 模型",
          "- `proxy` / `鉴权`：解释 `proxy.ts` + DAL 纵深防御",
          "- `angular`：输出 Angular v16 到 Next.js 16 的迁移对照",
          "- `adapter` / `健康检查`：实时调用模拟工具检查服务端 Adapter 状态",
        ].join("\n"),
        createdAt: now,
        ruleMatched: "system.welcome",
        latencyMs: 0,
      },
    ]);
  }

  async listSessionsByOwner(ownerId: string): Promise<ChatSessionDTO[]> {
    const list: ChatSessionDTO[] = [];
    for (const record of this.state.sessions.values()) {
      if (record.ownerId !== ownerId) continue;
      const msgs = this.state.messages.get(record.id) ?? [];
      list.push({
        ...record,
        messageCount: msgs.length,
      });
    }
    return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getSessionById(sessionId: string): Promise<ChatSessionDTO | null> {
    const record = this.state.sessions.get(sessionId);
    if (!record) return null;
    const msgs = this.state.messages.get(sessionId) ?? [];
    return {
      ...record,
      messageCount: msgs.length,
    };
  }

  async createSession(ownerId: string, title: string): Promise<ChatSessionDTO> {
    const now = new Date().toISOString();
    const id = `sess-${randomUUID().slice(0, 8)}`;
    const record: InternalSessionRecord = {
      id,
      title,
      ownerId,
      createdAt: now,
      updatedAt: now,
    };
    this.state.sessions.set(id, record);
    this.state.messages.set(id, []);
    return {
      ...record,
      messageCount: 0,
    };
  }

  async deleteSession(sessionId: string, ownerId: string): Promise<boolean> {
    const record = this.state.sessions.get(sessionId);
    if (!record || record.ownerId !== ownerId) return false;
    this.state.sessions.delete(sessionId);
    this.state.messages.delete(sessionId);
    return true;
  }

  async listMessages(sessionId: string): Promise<ChatMessageDTO[]> {
    return [...(this.state.messages.get(sessionId) ?? [])];
  }

  async appendMessage(input: {
    sessionId: string;
    role: "user" | "assistant";
    content: string;
    ruleMatched?: string;
    latencyMs?: number;
    toolTraces?: ToolTraceDTO[];
  }): Promise<ChatMessageDTO> {
    const now = new Date().toISOString();
    const msg: ChatMessageDTO = {
      id: `msg-${randomUUID().slice(0, 8)}`,
      sessionId: input.sessionId,
      role: input.role,
      content: input.content,
      createdAt: now,
      ruleMatched: input.ruleMatched,
      latencyMs: input.latencyMs,
      toolTraces: input.toolTraces,
    };

    const existing = this.state.messages.get(input.sessionId) ?? [];
    existing.push(msg);
    this.state.messages.set(input.sessionId, existing);

    const session = this.state.sessions.get(input.sessionId);
    if (session) {
      session.updatedAt = now;
    }

    return msg;
  }

  healthCheck(): AdapterHealthItem {
    return {
      name: "InMemoryStoreAdapter",
      kind: "store",
      status: "healthy",
      mode: "mock-in-memory",
      details: `globalThis 单例连接正常，当前会话数: ${this.state.sessions.size}`,
    };
  }
}

export const storeAdapter: StoreAdapter = new InMemoryStoreAdapter();
