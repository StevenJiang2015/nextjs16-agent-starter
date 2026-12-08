# Next.js 16 / Node.js 全栈参考项目（Mock 规则引擎版）

这是一个严格按照 **`proxy.ts` + `app/` + `scenes/` + `components/` + `core/(shared|server)`** 分层架构构建的标准可运行 Next.js 16 + React 19 全栈项目。无需任何外部 API Key 或数据库配置，内置 **Mock 规则引擎 Agent（模拟 Tool Calling + SSE 流式推送 + AbortController 中断）** 与 **内存持久化 Adapter**，开箱即跑。

## 快速启动

```bash
pnpm install
pnpm dev
```

生产构建验证：

```bash
pnpm lint
pnpm build
pnpm start
```

## 目录与运行时边界总览

```text
src/
├── proxy.ts                          # [Node.js 网络边界] 轻量 Cookie 检查 + 重定向 + x-request-id
├── app/                              # [薄路由编排层 + HTTP Route Handlers]
│   ├── page.tsx                      # 静态预渲染架构首页
│   ├── login/                        # 登录页 + Server Actions (HMAC HttpOnly Cookie)
│   ├── workspace/                    # 工作台 Layout (Composition + Suspense) + Server Actions (updateTag)
│   │   └── [sessionId]/              # 动态会话 RSC ('use cache' 静态预设 + Suspense 流式会话)
│   └── api/                          # [Route Handlers — 纯 Node.js HTTP 端点，非 RSC！]
│       ├── health/route.ts           # GET  健康检查与 Adapter 状态诊断
│       └── agent/chat/route.ts       # POST 鉴权 + Zod 校验 + SSE (text/event-stream) 流式输出
├── scenes/                           # [业务场景层 — Feature-Sliced]
│   ├── auth/login-scene.tsx          # React 19 useActionState 登录表单
│   └── chat/                         # 对话工作台、侧边栏 (useOptimistic)、SSE 消费 Hook、RSC 图例
├── components/                       # [跨场景通用设计系统 — 0 业务逻辑]
│   ├── ui/                           # 纯展示组件（不写 'use client'，保持 RSC 0 KB 兼容）
│   └── interactive/                  # 原生 <dialog> 模态框（支持 children RSC 透传）与复制按钮
└── core/                             # [核心底座层 — 严格禁止根级 index.ts]
    ├── shared/                       # [双端同构] Zod Schema、SSE 事件协议、DTO 类型、纯函数
    └── server/                       # [纯服务端 — 首行强制 import 'server-only']
        ├── adapters/                 # StoreAdapter (globalThis 单例) + MockRuleEngineAdapter
        ├── agent/orchestrator.ts     # Agent 编排管理器（校验归属 -> 调度流 -> 落库）
        ├── auth/session.ts           # Node crypto HMAC Cookie 签发与验签
        └── dal/                      # auth.dal.ts (React cache 去重) + chat.dal.ts ('use cache' + IDOR 防护)
```

## 如何平滑替换为真实 Agent 与数据库

1. **接入真实 LLM（OpenAI / Gemini / Anthropic / Vercel AI SDK）**：实现 `src/core/server/adapters/rule-agent.adapter.ts` 中的 `AgentAdapter` 接口并替换导出实例，`orchestrator.ts` 与 `app/api/agent/chat/route.ts` 无需改动。
2. **接入真实 PostgreSQL（Prisma / Drizzle）**：实现 `src/core/server/adapters/store.adapter.ts` 中的 `StoreAdapter` 接口并替换导出实例，DAL 与页面层零侵入。

## 内置架构护栏

- **构建期隔离**：`src/core/server/**` 均声明 `import 'server-only'`，防止客户端组件误引入服务端代码。
- **静态 Lint 护栏**：`eslint.config.mjs` 已配置 `no-restricted-imports`，强制单向分层依赖（`components` 禁引 `scenes`/`core/server`，`scenes` 禁引 `core/server`，`core/shared` 禁引上层目录）。
