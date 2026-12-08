import "server-only";

import type { ChatMessageDTO, UserDTO } from "@/core/shared/schemas/session";
import type { AdapterHealthItem } from "@/core/shared/types/architecture";

export type AgentEngineChunk =
  | {
      type: "tool_call";
      toolName: string;
      inputSummary: string;
    }
  | {
      type: "tool_result";
      toolName: string;
      outputSummary: string;
      durationMs: number;
    }
  | {
      type: "delta";
      text: string;
    };

export interface AgentRunContext {
  requestId: string;
  user: UserDTO;
  sessionId: string;
  prompt: string;
  history: ChatMessageDTO[];
  signal?: AbortSignal;
}

/**
 * Agent 引擎 Adapter 统一抽象接口
 * 当前由 MockRuleEngineAdapter 实现；
 * 生产接入 OpenAI / Gemini / Anthropic / Vercel AI SDK 时仅需替换 Adapter 实现。
 */
export interface AgentAdapter {
  readonly engineName: string;
  matchRuleName(prompt: string): string;
  streamReply(context: AgentRunContext): AsyncGenerator<AgentEngineChunk>;
  healthCheck(): AdapterHealthItem;
}

interface RuleDefinition {
  id: string;
  keywords: RegExp;
  toolName: string;
  toolInput: (prompt: string) => string;
  toolOutput: (ctx: AgentRunContext) => string;
  buildAnswer: (ctx: AgentRunContext) => string;
}

const RULES: RuleDefinition[] = [
  {
    id: "rule.rsc-vs-route-handler",
    keywords: /rsc|route\s*handler|root\s*handler|api|服务端组件/i,
    toolName: "inspect_runtime_boundary",
    toolInput: () => "layers=['app/page.tsx', 'app/api/agent/chat/route.ts']",
    toolOutput: () =>
      "RSC 参与 React 渲染树输出 RSC Payload；Route Handler 是纯 Node.js HTTP 端点（不走 React 管线）。",
    buildAnswer: () =>
      [
        "### 命中规则：`rule.rsc-vs-route-handler`",
        "",
        "1. **术语纠正**：`app/api/**/route.ts` 的正确名称是 **Route Handler**，不是 `root handler`，也**绝对不是 RSC 组件**。",
        "2. **核心区别**：",
        "   - **RSC（如 `app/workspace/[sessionId]/page.tsx`）**：属于 React 组件树，在服务端直接调用 `core/server/dal` 并流式下发 UI 描述，代码 0 KB 进入浏览器 Bundle。",
        "   - **Route Handler（如 `app/api/agent/chat/route.ts`）**：标准 Node.js HTTP 端点（接收 `NextRequest`，返回 `Response` / `ReadableStream` SSE），等价于 NestJS / Express 的 Controller。",
        "3. **为什么 Agent 对话走 Route Handler**：需要标准 `text/event-stream` 逐 Token 推送、`AbortSignal` 实时中断以及对外 HTTP 契约复用。",
      ].join("\n"),
  },
  {
    id: "rule.cache-components",
    keywords: /cache|缓存|updatetag|revalidatetag|ppr|suspense/i,
    toolName: "audit_cache_strategy",
    toolInput: () => "config.cacheComponents=true, directives=['use cache']",
    toolOutput: () =>
      "已启用 Next.js 16 Cache Components：静态预设走 'use cache'，写操作走 updateTag() 实现 Read-Your-Writes。",
    buildAnswer: () =>
      [
        "### 命中规则：`rule.cache-components`",
        "",
        "Next.js 16 彻底告别隐式缓存，采用 **Dynamic by Default + 显式 `'use cache'`** 模型：",
        "",
        "- **`'use cache'` + `cacheLife` + `cacheTag`**：本项目中 `core/server/dal/chat.dal.ts` 的 `getRuleEnginePresets()` 使用 `'use cache'` 预渲染进静态壳。",
        "- **`updateTag(tag)`（仅 Server Actions）**：你在左侧新建或删除会话时，Server Action 调用 `updateTag(...)`，实现 **Read-Your-Writes** 立即刷新。",
        "- **`revalidateTag(tag, 'max')`**：用于 Route Handler / Webhook 的后台 SWR 刷新。",
        "- **`<Suspense>` 边界**：读取 `cookies()` 和动态会话数据的组件被包裹在 `<Suspense>` 内流式返回，不阻塞首屏静态壳。",
      ].join("\n"),
  },
  {
    id: "rule.proxy-and-auth",
    keywords: /proxy|middleware|鉴权|权限|安全|cookie|dal/i,
    toolName: "verify_defense_in_depth",
    toolInput: () => "layers=['src/proxy.ts', 'core/server/dal/auth.dal.ts']",
    toolOutput: (ctx) =>
      `当前请求用户=${ctx.user.displayName} (${ctx.user.role})，已通过 proxy.ts 轻量检查 + DAL 强鉴权。`,
    buildAnswer: (ctx) =>
      [
        "### 命中规则：`rule.proxy-and-auth`",
        "",
        `已核验当前请求身份：**${ctx.user.displayName}**（角色：\`${ctx.user.role}\`）。本项目严格落实三层纵深鉴权：`,
        "",
        "1. **`src/proxy.ts`（Next.js 16 取代 `middleware.ts`）**：运行在 Node.js Runtime，仅做**乐观快速拦截**（检查 Cookie 是否存在并重定向 `/login`），不执行重型 DB 查询。",
        "2. **`core/server/dal/auth.dal.ts`**：使用 React `cache()` 对同一次请求内的 `getCurrentUser()` 去重，所有 RSC 查询和 Server Action 必须经过 DAL。",
        "3. **资源归属校验（防 IDOR）**：`chat.dal.ts` 与 `orchestrator.ts` 每次读写都会校验 `session.ownerId === user.id`，且入口顶部有 `import 'server-only'` 防守卫。",
      ].join("\n"),
  },
  {
    id: "rule.angular-migration",
    keywords: /angular|rxjs|ngrx|di|service|module|迁移/i,
    toolName: "map_angular_architecture",
    toolInput: () => "source='Angular v16 (Module/RxJS/NgRx)', target='Next.js 16'",
    toolOutput: () =>
      "映射完成：Feature Module -> scenes/，SharedModule -> components/，Backend Service -> core/server/。",
    buildAnswer: () =>
      [
        "### 命中规则：`rule.angular-migration`",
        "",
        "从 **Angular v16** 映射到本项目的四层结构，可以直接这样对照记忆：",
        "",
        "- `app/` ≈ `RouterModule` + `Route Resolver`（服务端直出数据，不用 `ngOnInit` 发首屏请求）。",
        "- `scenes/` ≈ **Feature Module**（业务场景交互与 Hooks，如 `useAgentStream` 替代手写 RxJS SSE 管道）。",
        "- `components/` ≈ **SharedModule Dumb UI**（纯展示组件不加 `'use client'`，零浏览器 JS）。",
        "- `core/shared/` ≈ 共享 Contracts（Zod Schema + DTO）。",
        "- `core/server/` ≈ **后端 Service + Adapter**（严禁像 Angular Root Service 那样在模块全局变量里存当前用户态！）。",
      ].join("\n"),
  },
  {
    id: "rule.adapter-health",
    keywords: /adapter|健康|health|状态|连接池|数据库|mock/i,
    toolName: "check_adapter_registry",
    toolInput: () => "registry=['InMemoryStoreAdapter', 'MockRuleEngineAdapter']",
    toolOutput: () =>
      "所有 Adapter 处于 healthy 状态，Node.js 运行时隔离正常，支持一键平滑替换为 PostgreSQL + 真实 LLM。",
    buildAnswer: (ctx) =>
      [
        "### 命中规则：`rule.adapter-health`",
        "",
        `本次请求 ID：\`${ctx.requestId}\`（会话历史条数：${ctx.history.length}）。`,
        "",
        "本项目将外部连接完全隔离在 `core/server/adapters/` 下：",
        "- **`store.adapter.ts`**：定义 `StoreAdapter` 接口，当前通过 `globalThis` 单例模拟持久化，未来替换为 Prisma/Drizzle + PostgreSQL（配 PgBouncer 连接池）零侵入。",
        "- **`rule-agent.adapter.ts`**：定义 `AgentAdapter` 接口，当前由确定性规则引擎模拟 Tool Calling 与 SSE 分片输出，随时可切换为真实大模型 API。",
        "- 你也可以直接访问 **`GET /api/health`** 查看实时 JSON 诊断结果。",
      ].join("\n"),
  },
];

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function splitIntoStreamChunks(text: string): string[] {
  const chunks: string[] = [];
  const step = 6;
  for (let i = 0; i < text.length; i += step) {
    chunks.push(text.slice(i, i + step));
  }
  return chunks;
}

class MockRuleEngineAdapter implements AgentAdapter {
  readonly engineName = "MockRuleEngine v1.0";

  private resolveRule(prompt: string): RuleDefinition | null {
    return RULES.find((rule) => rule.keywords.test(prompt)) ?? null;
  }

  matchRuleName(prompt: string): string {
    return this.resolveRule(prompt)?.id ?? "rule.default-fallback";
  }

  async *streamReply(context: AgentRunContext): AsyncGenerator<AgentEngineChunk> {
    const matched = this.resolveRule(context.prompt);

    const toolName = matched?.toolName ?? "classify_user_intent";
    const inputSummary =
      matched?.toolInput(context.prompt) ??
      `promptLength=${context.prompt.length}, historyCount=${context.history.length}`;

    yield {
      type: "tool_call",
      toolName,
      inputSummary,
    };

    const toolStart = Date.now();
    await sleep(260, context.signal);

    const outputSummary =
      matched?.toolOutput(context) ??
      "未命中特定架构关键词，转入通用规则引擎说明与全栈链路自检模式。";

    yield {
      type: "tool_result",
      toolName,
      outputSummary,
      durationMs: Date.now() - toolStart,
    };

    const fullAnswer = matched
      ? matched.buildAnswer(context)
      : [
          "### 命中规则：`rule.default-fallback`",
          "",
          `我收到了你的消息：**“${context.prompt}”**。`,
          "",
          "虽然当前没有接入真实大模型 API，但你刚刚已经完整跑通了一条标准的 **Next.js 16 全栈 AI 流式链路**：",
          "1. `scenes/chat` 客户端通过 `useAgentStream` Hook 发起 `POST /api/agent/chat`（携带 `AbortSignal`）。",
          "2. `app/api/agent/chat/route.ts`（Route Handler）完成 DAL 鉴权与 `core/shared` Zod 校验。",
          "3. `core/server/agent/orchestrator.ts` 调用 `MockRuleEngineAdapter`，先产出 `tool_call` / `tool_result`，再以 SSE `delta` 逐块流式推送并落库。",
          "",
          "试试提问包含 **`RSC`**、**`缓存`**、**`proxy`**、**`angular`** 或 **`adapter`** 的问题，触发不同规则分支！",
        ].join("\n");

    const chunks = splitIntoStreamChunks(fullAnswer);
    for (const chunk of chunks) {
      await sleep(24, context.signal);
      yield { type: "delta", text: chunk };
    }
  }

  healthCheck(): AdapterHealthItem {
    return {
      name: "MockRuleEngineAdapter",
      kind: "agent-engine",
      status: "healthy",
      mode: "mock-rule-engine",
      details: `已加载 ${RULES.length} 条确定性规则 + 1 条兜底规则，支持模拟 Tool Calling 与 SSE 流式中断`,
    };
  }
}

export const agentAdapter: AgentAdapter = new MockRuleEngineAdapter();
