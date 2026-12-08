# Next.js 16（含 AI Agent）项目架构组织评估、核心纠偏与分层图解

> [!NOTE]
> **评估对象**：以 `app/`（含 `app/api/`）、`components/`、`core/`（含通用类型/函数 + Agent 调用管理 + Adapter 连接管理）、`scenes/` 为核心顶层目录的 Next.js 16 全栈 AI 应用架构。
> **核心目标**：精准纠正 Next.js App Router 中的关键概念误区，明确 **Server Runtime / Client Bundle / Shared Isomorphic** 三重边界，并提供可直接用于 **代码走读与 40 分钟架构面试** 的可视化图谱与口述框架。

---

## 一、你的理解逐条评估与核心纠偏（含打分与排雷）

总体评价：**你已经抓住了这套代码库 70% 的宏观业务分层意图**（路由壳、通用 UI、核心能力、业务场景），非常契合大型前端工程的分层直觉；但在 **Next.js App Router 特有的“服务端执行边界”上存在 2 处致命概念混淆和 2 处高危架构隐患**，在项目实战和面试中必须第一时间纠正。

### 评估总览表

| 你的原始理解 | 评估结论 | 一句话纠偏核心 |
| :--- | :---: | :--- |
| 1. `app/` 目录下是路由页面结构 | **✅ 准确（需补全）** | 正确；且 `app/` 是**薄路由编排层 + 默认 RSC 边界**，还承载 `layout`/`loading`/`error` 等特殊约定文件。 |
| 2. `app/api/` 下都是 `root handler`，且都是 **RSC 组件** | **❌ 严重混淆（必改）** | 术语应为 **Route Handler（`route.ts`）**；它是 **HTTP 服务端端点（等价 Controller）**，**绝不是 RSC 组件**！ |
| 3. `components/` 下基本上都是客户端组件 | **⚠️ 常见误区（需收敛）** | 通用组件**不等于**必须加 `"use client"`；无状态纯展示 UI 应保持**环境无关（RSC 兼容）**以实现零客户端 JS 体积。 |
| 4. `core/` 放前后端共用类型/函数，也放 Agent 管理与 Adapter 连接 | **❌ 高危雷区（架构硬伤）** | **Shared 同构代码**与**Server-Only 敏感连接（LLM/DB/Key）**混放且无 `server-only` 守卫，极易引发前端打包崩溃或密钥/逻辑泄露！ |
| 5. `scenes/` 按业务场景划分客户端展示组件和业务领域逻辑 | **✅ 方向极佳（需细分）** | 这是成熟的 Feature-Sliced 实践；但需区分**前端交互逻辑**（留 `scenes/`）与**后端可信领域逻辑**（沉 `core/server/`），且 `scenes/` 内部也可 RSC+Client 混排。 |

---

### 逐条深度拆解与纠偏

#### 1. 纠偏一：`app/api/` 里的不是 `root handler`，更不是 RSC 组件！

> [!CAUTION]
> **面试红线**：在 Next.js 面试中把 `app/api/**/route.ts` 说成“RSC 组件”，会让面试官立刻判断你混淆了 **React 渲染层** 与 **HTTP 接口层**。

- **名称纠正**：官方术语叫 **Route Handler（路由处理器）**，对应文件名为 `route.ts`（注意同一路由目录下 `page.tsx` 与 `route.ts` 不能共存）。
- **本质差异对比**：

| 对比维度 | RSC（React Server Component，`page.tsx` 等） | Route Handler（`app/api/**/route.ts`） |
| :--- | :--- | :--- |
| **底层定位** | **React 组件树节点**（只运行在服务端） | **标准 Node.js HTTP 端点**（等价 Express / NestJS Controller） |
| **输入 / 输出** | 输入 Props / `params`；输出 JSX（序列化为流式 **RSC Payload**） | 输入标准 Web `NextRequest`；输出 `Response` / `NextResponse` / `ReadableStream` |
| **是否走 React 管线** | 是（参与组件树协调、`<Suspense>` 流式渲染、Hydration 合并） | **完全不经过 React** |
| **缓存机制** | `"use cache"` 组件级缓存 + `updateTag` / `revalidateTag` | HTTP Cache-Control Header 或内部调 `"use cache"` 函数 |
| **在 AI Agent 项目里的角色** | 负责首屏加载会话列表、历史消息、页面布局骨架 | 负责 **AI Agent 对话流式输出（SSE / `text/event-stream`）**、工具回调、第三方 Webhook、文件上传与取消（`AbortSignal`） |

#### 2. 纠偏二：`components/` 并不等于“全是 Client Component”

很多从 Angular SPA 转过来的工程师容易下意识把 `components/` 里的每个文件顶部都加上 `"use client"`。在 Next.js 16 中，这是非常可惜的性能浪费：

- **黄金原则：组件按“是否需要浏览器能力”分，不按目录名分。**
- `components/` 内部应当隐式区分两类组件：
  1. **环境无关的纯展示 UI（不写 `"use client"`）**：如 `Card`、`Badge`、`Avatar`、`CodeBlock`、`Skeleton`、`MarkdownRenderer`。
     - **优势**：不标 `"use client"` 的组件是**双栖的**——被 RSC 引入时只在服务端跑（**0 KB JS 进浏览器**）；被 Client Component 引入时自然成为客户端组件的一部分。
  2. **强交互基础控件（顶部标 `"use client"`）**：如 `Dialog`、`DropdownMenu`、`Tabs`、`Tooltip`、`CommandPalette`（需要 `useState`、DOM 事件、键盘导航或动画）。
     - **技巧**：尽量采用 **`children` 组合模式（Composition）**，让外层 Client 弹窗容器能包裹内部 RSC 内容，避免把整棵树染成客户端组件。

#### 3. 纠偏三：`core/` 混放“前后端共用代码”与“Agent/Adapter”是最大架构隐患

> [!WARNING]
> **为什么把 Shared 与 Server-Only 混在同一个 `core/` 里非常危险？**
> 1. **Barrel File（`core/index.ts`）传染爆炸**：假设 `scenes/chat` 里的客户端组件写了 `import { ChatMessage } from '@/core'`，一旦 `core/index.ts` 同时导出了 `agentManager` 或 `postgresAdapter`，打包器在构建客户端 Bundle 时就可能顺藤摸瓜把 Node.js 模块（`fs`、`net`、`pg`、LLM SDK）拉进浏览器端导致构建失败，或者把服务端核心编排代码暴露给浏览器源码！
> 2. **密钥与权限越界**：Adapter 往往读取 `process.env.OPENAI_API_KEY` 或 `DATABASE_URL`。客户端一旦误引入，要么运行期拿到 `undefined`，要么开发者误加 `NEXT_PUBLIC_` 酿成严重密钥泄露事故。
> 3. **Node.js 多请求状态污染（Angular 开发者特别注意）**：在 Angular 中 `Service` 单例只服务当前用户的浏览器标签页；在 Next.js Node.js 服务端，**Adapter 连接池（DB/Redis/HTTP Client）应该是进程级单例（用 `globalThis` 防开发热重载泄漏）**，但 **Agent 的单次请求上下文、当前用户信息、对话状态绝对不能存在模块全局变量里**，否则高并发下 A 用户会看到 B 用户的数据！

- **最小成本的正确隔离方案（不破坏现有顶层目录）**：
  - 在 `core/` 下显式拆分 **`core/shared/`** 与 **`core/server/`**（若涉及纯浏览器 SDK 如语音采集/IndexedDB，可再加 `core/client/`）。
  - 在 `core/server/` 的所有入口模块顶部强制加上 **`import 'server-only'`**（安装 `server-only` 包）：一旦有任何 `"use client"` 文件误引用，**编译期直接报错拦截**，把风险消灭在开发阶段。
  - **严禁在 `core/` 根目录写统一汇总导出的 `index.ts`**（避免打破双端边界）。

#### 4. 纠偏四：`scenes/` 的精准定位与“前后端业务逻辑”分水岭

把业务模块从 `app/` 中抽离到 `scenes/` 是非常优秀的架构解耦手段（避免 `app/` 变成几百个组件混杂的垃圾场），但需要厘清两点：

1. **`scenes/` 内部也可以区分“服务端装配层”与“客户端交互层”**：
   - `scenes/chat/ChatScene.tsx`（RSC，负责调 `core/server` 拿初始数据并装配）
   - `scenes/chat/ChatWorkspace.tsx`（`"use client"`，接收初始数据，管理输入框、SSE 流式渲染、乐观更新）
   - `scenes/chat/hooks/useAgentStream.ts`（封装 `fetch` + `ReadableStream` + `AbortController` 的前端交互状态）
2. **严守“业务规则可信边界”**：
   - `scenes/` 客户端里的逻辑只负责 **UX 交互逻辑**（表单即时校验提示、消息流式拼接、乐观 UI、按钮防抖）。
   - **真正的业务领域规则**（配额扣减、权限校验、Tool Calling 审批、数据库事务、Agent Prompt 拼装）**100% 必须留在 `core/server/`**，并由 `app/api/` 或 Server Actions 校验执行。

---

## 二、正确的目录组织与依赖方向铁律

在保留你当前项目 `app / scenes / components / core` 顶层命名习惯的前提下，**最干净、可直接落地或用于面试评审的演进结构**如下：

```text
src/
├── proxy.ts                         # [Node.js 网络边界] 轻量 Cookie 检查、重定向、Header 透传（原 middleware.ts）
│
├── app/                             # [薄路由编排层 - 默认 RSC + HTTP 入口]
│   ├── layout.tsx                   # 根布局（RSC）
│   ├── (workspace)/
│   │   └── chat/[sessionId]/
│   │       ├── page.tsx             # 轻量 RSC 壳：await params -> 调 core/server 查初始数据 -> 挂载 scenes/chat
│   │       ├── loading.tsx          # 路由级 Suspense 骨架屏
│   │       └── error.tsx            # 'use client' 路由错误边界
│   └── api/                         # [HTTP 接口层 - Route Handlers，非 RSC！]
│       └── agent/
│           └── chat/route.ts        # POST：鉴权 + Zod 校验 -> 调 core/server/agent -> 返回 SSE 流
│
├── scenes/                          # [业务场景层 - 按领域切片，Feature-Sliced]
│   └── chat/
│       ├── ChatWorkspace.tsx        # 'use client' 场景主交互容器
│       ├── MessageBubble.tsx        # 场景专属子组件（纯展示可不加 'use client'）
│       ├── hooks/useAgentStream.ts  # 客户端流式消费、竞态取消、状态编排
│       └── types.ts                 # 仅当前场景使用的前端视图模型 (ViewModel)
│
├── components/                      # [跨场景通用 UI 设计系统 - 无业务逻辑]
│   ├── ui/                          # Button, Card, Badge（纯展示不加 'use client'）
│   └── interactive/                 # Modal, Dropdown, Tabs（必须交互才加 'use client'）
│
└── core/                            # [核心底座层 - 必须严格切分运行时边界！]
    ├── shared/                      # [双端同构 - 0 Node API / 0 DOM API / 0 密钥]
    │   ├── schemas/                 # Zod 请求与响应契约（前后端单一真相源）
    │   ├── types/                   # 领域 DTO、Agent 事件流协议类型
    │   └── utils/                   # 纯函数（日期、金额、格式化、常量）
    └── server/                      # [纯服务端 - 顶部强制 import 'server-only']
        ├── agent/                   # Agent 编排管理（Prompt、Tool 注册、流式执行、重试/限流）
        ├── adapters/                # 外部连接管理（LLM Provider、PostgreSQL/ORM、Redis、MCP/第三方 SDK）
        ├── dal/                     # 数据访问层（统一 Session 鉴权 + React cache() + DTO 脱敏）
        └── env.ts                   # 服务端环境变量 Zod 启动校验
```

### 四条不可违背的架构依赖铁律

1. **单向向下依赖**：`app/` → `scenes/` → `components/` → `core/shared/`；**底层绝不能反向引用上层**（例如 `components/` 绝对不能 `import` 任何 `scenes/` 或业务 API）。
2. **运行时防火墙**：任何标记了 `"use client"` 的文件（无论在 `scenes/` 还是 `components/`）**只能引用 `core/shared/`**，严禁直接引用 `core/server/`（由 `import 'server-only'` 在构建期强制护航）。
3. **薄 `app/`、厚 `core/server/`**：`app/api/**/route.ts` 只做 **“解包 HTTP → 鉴权 → Zod 校验 → 调用 `core/server` → 封装 HTTP/SSE 响应”**，不要把几十行 Agent 编排和 SQL 写死在 `route.ts` 里，否则难以单元测试和复用。
4. **同构契约驱动**：前后端交互的数据结构（尤其是 Agent SSE 每一帧的 JSON 事件格式）统一用 Zod 定义在 `core/shared/schemas/`，前端 `scenes/` 解析流与后端 `app/api/` 吐出流共享同一份类型，彻底杜绝前后端字段漂移。

---

## 三、三张核心架构图解（彻底看透边界与流转）

### 图 1：静态分层、运行时边界与依赖禁区图

这张图直观展示了**哪些目录运行在 Node.js 服务端，哪些会被打进浏览器 JS Bundle，以及允许/禁止的引用方向**：

```mermaid
flowchart TD
    subgraph ClientZone["Browser Runtime (下载至浏览器 JS Bundle)"]
        SClient["scenes/ 客户端交互组件 & Hooks ('use client')"]
        CClient["components/ 交互基础控件 ('use client')"]
    end

    subgraph SharedZone["Isomorphic Shared (纯 JS/TS - 双端零副作用复用)"]
        CShared["components/ 纯展示 UI (无指令，RSC 兼容)"]
        CoreShared["core/shared/ (Zod Schema / DTO 类型 / 纯工具函数)"]
    end

    subgraph ServerZone["Node.js Server Runtime (永不进入浏览器 Bundle)"]
        Proxy["proxy.ts (网络边界：轻量拦截/重定向)"]
        AppPage["app/**/page.tsx & layout.tsx (RSC 服务端组件)"]
        AppApi["app/api/**/route.ts (Route Handlers HTTP/SSE 端点)"]
        CoreServer["core/server/ (import 'server-only': Agent 编排 / Adapter 连接 / DAL)"]
    end

    subgraph Infra["外部基础设施与大模型"]
        DB["PostgreSQL / Redis"]
        LLM["LLM Provider / MCP / 外部工具"]
    end

    Proxy --> AppPage
    Proxy --> AppApi

    AppPage -->|"服务端直传初始 Props"| SClient
    AppPage -->|"零 Bundle 渲染"| CShared
    AppPage -->|"直连查初始数据"| CoreServer

    SClient -->|"HTTP fetch / SSE 流式调用"| AppApi
    SClient --> CClient
    SClient --> CShared
    SClient --> CoreShared

    CClient --> CoreShared
    CShared --> CoreShared

    AppApi -->|"校验后委托执行"| CoreServer
    AppApi --> CoreShared

    CoreServer --> CoreShared
    CoreServer --> DB
    CoreServer --> LLM

    SClient -. "禁止直接 import (server-only 拦截)" .-> CoreServer
```

---

### 图 2：端到端完整运行时序图（首屏 SSR/RSC 加载 + AI Agent 流式对话）

这张图展示了用户打开页面并向 AI Agent 发起一次提问时，请求如何在 `proxy.ts`、`app/`、`scenes/`、`app/api/` 和 `core/server/` 之间流转：

```mermaid
sequenceDiagram
    autonumber
    actor User as 浏览器用户
    participant Proxy as proxy.ts (Node.js 边界)
    participant Page as app/chat/[id]/page.tsx (RSC)
    participant Scene as scenes/chat (Client Component)
    participant Api as app/api/agent/chat/route.ts (Route Handler)
    participant Core as core/server (Agent + Adapter + DAL)
    participant Ext as PostgreSQL & LLM API

    Note over User,Ext: 阶段一：首屏页面加载 (Server-First RSC 渲染)
    User->>Proxy: GET /chat/session-123 (携带 Session Cookie)
    Proxy->>Proxy: 轻量校验 Cookie 存在性 (不查重型 DB)
    Proxy->>Page: 放行进入 App Router
    Page->>Core: 调用 DAL 校验真实权限并读取历史消息
    Core->>Ext: Adapter 查询 PostgreSQL
    Ext-->>Core: 返回历史记录 (过滤为安全 DTO)
    Core-->>Page: 返回初始会话数据
    Page-->>User: 流式返回 HTML + RSC Payload (含初始数据)
    User->>Scene: 仅对 scenes/chat 客户端部分执行 Hydration

    Note over User,Ext: 阶段二：用户发送消息 (AI Agent SSE 流式交互)
    User->>Scene: 输入问题并点击发送 (客户端先做乐观 UI 展示)
    Scene->>Api: POST /api/agent/chat (JSON Body + AbortSignal)
    Api->>Api: 鉴权 + 使用 core/shared Zod 校验入参
    Api->>Core: 委托 core/server/agent 执行编排
    Core->>Ext: Adapter 调用 LLM Stream + Tool Calling
    loop 逐 Token / Tool 事件流式生成
        Ext-->>Core: Token / Tool Call Chunk
        Core-->>Api: 标准化为 core/shared 事件协议
        Api-->>Scene: ReadableStream (SSE) 实时推送
        Scene-->>User: 逐字渲染回复与工具执行卡片
    end
    Core->>Ext: 流结束后通过 Adapter 持久化消息到 PostgreSQL
```

---

### 图 3：新建代码放哪里？三秒架构决策树

```mermaid
flowchart TD
    Start["准备新增一个模块 / 文件"] --> Q1{"它是 HTTP 接口、Webhook 或 SSE 流吗？"}
    Q1 -->|"是"| A1["放 app/api/**/route.ts (薄控制器，逻辑下沉 core/server)"]
    Q1 -->|"否"| Q2{"它是否包含 API Key、数据库连接、Agent 编排或 Node SDK？"}
    Q2 -->|"是"| A2["放 core/server/ 并加 import 'server-only'"]
    Q2 -->|"否"| Q3{"它是纯 TypeScript 类型、Zod Schema 或无副作用纯函数吗？"}
    Q3 -->|"是"| A3["放 core/shared/ (双端安全共享)"]
    Q3 -->|"否"| Q4{"它是与具体业务无关的跨场景通用 UI 吗？"}
    Q4 -->|"是"| A4["放 components/ (无交互不加 'use client'，有交互才加)"]
    Q4 -->|"否"| Q5{"它是 URL 路由入口 / 布局 / 加载态吗？"}
    Q5 -->|"是"| A5["放 app/ (保持轻量，默认 RSC)"]
    Q5 -->|"否"| A6["放 scenes/对应业务域/ (交互逻辑加 'use client'，容器尽量留 RSC)"]
```

---

## 四、给 Angular v16 工程师的精准架构映射表

用你熟悉的 **Angular + 后端分层心智** 来秒懂这套 Next.js 16 全栈结构：

| Next.js 16 目录 | 等价于 Angular + 后端体系中的角色 | 最大的差异注意点 |
| :--- | :--- | :--- |
| **`proxy.ts`** | 轻量版 `CanActivate` + 反向代理网关 | 运行在服务端 Node.js，**只做乐观拦截**，不能替代数据层真实鉴权。 |
| **`app/**/page.tsx`** | 路由映射表 + `Route Resolver` + 智能页面壳 | 在服务端直接 `await` 数据并渲染 HTML，无需先发空壳再 `ngOnInit` 拉数据。 |
| **`app/api/**/route.ts`** | **后端 NestJS / Express Controller** | 是纯 HTTP/SSE 接口层，**不是前端组件，也不是 RSC**。 |
| **`scenes/<domain>/`** | **Angular Feature Module（业务特性模块）** | 聚焦特定业务场景的 UI 与交互编排，但不放后端可信校验逻辑。 |
| **`components/`** | **Angular SharedModule（Dumb UI 组件库）** | 纯展示组件**不要加 `"use client"`**，比 Angular 少打包大量渲染代码进浏览器。 |
| **`core/shared/`** | Monorepo 里的 **`libs/contracts`（共享契约包）** | 纯 TS 类型 + Zod，前后端单一真相源。 |
| **`core/server/`** | **后端 Service 层 + Repository + 外部 Adapter** | **绝不是 Angular 的 Root Service！** 必须加 `server-only`，严禁把用户请求态存入模块单例变量。 |

---

## 五、40 分钟面试直接可用的“架构亮点与追问”答题话术

### 1. 90 秒项目架构总览模板（面试开场白）
> “我们这套 Next.js 16 + AI Agent 全栈项目采用了**按职责和运行时双维度隔离**的四层架构：
> 1. **`app/` 作为薄路由与网络入口层**：页面走默认 RSC 做首屏直出与流式骨架，AI Agent 的流式对话与外部回调走 `app/api/` 下的 **Route Handlers**（纯 HTTP/SSE 端点，不走 React 渲染管线）。
> 2. **`scenes/` 按业务域切片**：承接各业务场景的交互装配、流式消息消费与前端视图状态，避免把业务逻辑堆进 `app/` 路由树。
> 3. **`components/` 沉淀跨场景设计系统**：严格区分无状态展示组件（不标 `"use client"`，保持 RSC 零 Bundle 兼容）和强交互基础控件。
> 4. **`core/` 作为核心能力底座，并且我们特别强调把 `core/shared`（Zod 契约与纯函数）和 `core/server`（Agent 编排、LLM/DB Adapter、DAL）物理拆开并用 `server-only` 守卫**，从构建期杜绝服务端密钥与 Node 依赖泄露到客户端。”

### 2. 面试官高频连环追问应对

- **追问 A：既然 Next.js 16 有 Server Actions，为什么你们 AI Agent 对话还走 `app/api/` 里的 Route Handler？**
  - **高分回答**：“Server Actions 适合标准表单提交和强一致的 CRUD 写操作（配合 `updateTag` 一步刷新缓存）；但 AI Agent 对话需要**长连接 SSE / `ReadableStream` 逐 Token 推送、细粒度中断控制（`AbortController` 停止生成）、标准 HTTP 状态码与流式协议头**，并且方便未来给移动端或外部客户端复用，所以用 `app/api/` 的 Route Handler 是最合理的技术选型。”
- **追问 B：你们如果重构老代码，发现 `core/` 里前后端代码混在一起，怎么低风险治理？**
  - **高分回答**：“分三步渐进治理：第一步，**禁止根级 Barrel File (`core/index.ts`) 交叉重导出**；第二步，将 Agent 编排和 Adapter 归拢进 `core/server/` 并在入口补上 **`import 'server-only'`**，立刻用构建器扫出所有客户端非法引用点；第三步，把共用 DTO 和校验规则抽进 `core/shared/`，同时用 ESLint `no-restricted-imports` 固化分层依赖规则。”
- **追问 C：Adapter 连接管理在 Next.js Node.js 环境下有什么容易忽略的线上坑？**
  - **高分回答**：“两点最关键：第一是**连接生命周期**——开发态热重载（HMR）会反复重新执行模块，DB/Redis Adapter 必须挂在 `globalThis` 上复用单例，生产态在弹性扩容下需要配合数据库连接池代理（如 PgBouncer）；第二是**无状态隔离**——Adapter 客户端可以复用，但每次 Agent 调用的用户鉴权、租户 ID 和对话记忆必须严格按请求传参或用 React `cache()` 做请求级隔离，绝不能写进模块全局变量。”
