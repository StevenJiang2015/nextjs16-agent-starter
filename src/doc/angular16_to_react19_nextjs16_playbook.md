# Angular v16 → React 19 & Next.js 16 全栈速通与 40 分钟架构面试冲刺手册

> [!NOTE]
> **定制画像**：本手册专为熟悉 **Angular v16 传统模式（NgModule / RxJS / Service DI / NgRx / SPA）** 的工程师设计，目标是在 **3–7 天** 内快速建立 **React 19 + Next.js 16 全栈一体（App Router + Server Actions / Route Handlers + Prisma/Drizzle + PostgreSQL + Auth）** 的工程直觉，并打通 **40 分钟纯技术问答与架构设计面试**。

---

## 一、思维模型总迁徙：从 Angular SPA 到 Next.js 16 全栈优先

从 Angular v16 SPA 切换到 React 19 + Next.js 16，**语法差异只占 20%，架构范式切换占 80%**。最核心的转变是从 **“浏览器端重应用（Client-First SPA）”** 转向 **“服务端优先、按需下发交互（Server-First + Streaming）”**。

```mermaid
flowchart LR
    subgraph Angular["Angular v16 传统 SPA 模式"]
        A1["浏览器请求 HTML 壳"] --> A2["下载全部 JS Bundle"]
        A2 --> A3["Zone.js 启动与引导"]
        A3 --> A4["HttpClient 调后端 REST API"]
        A4 --> A5["RxJS / NgRx 更新状态并渲染"]
    end

    subgraph Next16["Next.js 16 + React 19 全栈一体模式"]
        N1["请求进入 proxy.ts (Node.js 边界)"] --> N2["App Router 匹配路由"]
        N2 --> N3["Server Component 直连 DB / DAL"]
        N3 --> N4["静态壳命中 use cache + Suspense 流式下发动态块"]
        N4 --> N5["仅 Client Component 下载 JS 并 Hydrate"]
        N5 --> N6["用户写操作走 Server Action -> updateTag 刷新"]
    end
```

### 核心概念精准映射表

| 架构维度 | Angular v16（你的熟悉区） | React 19 + Next.js 16（目标区） | 关键思维切换点 |
| :--- | :--- | :--- | :--- |
| **模块与组织** | `NgModule` 显式声明依赖 | **文件系统路由（App Router）+ ES Modules** | 不再需要手动注册组件/管道；目录即路由（`page.tsx` / `layout.tsx` / `loading.tsx` / `error.tsx`）。 |
| **依赖注入 (DI)** | `@Injectable()` Service 树 | **无内置 DI 容器**；服务端靠 **DAL 模块（`lib/dal.ts`）+ React `cache()`**；客户端靠 **Context / Props 组合** | 放弃“万物皆 Service 单例”的习惯；**服务端代码绝不能把请求级用户态存进模块全局变量**（会跨请求串数据！）。 |
| **变更检测** | `Zone.js` 脏检查 + `ChangeDetectionStrategy.OnPush` | **不可变数据快照 + React Compiler（编译期自动 Memo）** | React 不劫持异步事件；状态必须通过 `setState` 触发重渲染。Next.js 16 已稳定支持 React Compiler，大幅减少手写 `useMemo`/`useCallback`。 |
| **异步与数据流** | `RxJS`（`Observable`、`switchMap`、`async` pipe） | 服务端用原生 **`async/await` RSC**；客户端用 **`use()` + `<Suspense>`** 或 TanStack Query | 80% 原本需要 RxJS 编排的“拉取-转换-展示”在服务端直接 `await Promise.all(...)` 解决，不再需要订阅和 `unsubscribe`。 |
| **全局状态管理** | `NgRx`（Store / Effects / Selectors） | **状态分层**：服务端数据归 **RSC + Cache**；URL 状态归 **`searchParams`**；表单态归 **`useActionState`**；纯 UI 态才用 **Context / Zustand** | **面试高频踩坑点**：不要一上来就引入 Redux/Zustand 存接口数据！Next.js 中数据库/服务端本身就是 Single Source of Truth。 |
| **表单与提交** | `ReactiveFormsModule` + `HttpClient.post` | **React 19 Actions**（`useActionState` + `useOptimistic` + `useFormStatus`）+ **Server Actions** + **Zod** | 表单可以直接绑定服务端函数 `<form action={serverAction}>`，支持渐进增强、内置 pending 状态与乐观更新。 |
| **路由守卫** | `CanActivate` Guard | **`proxy.ts`（轻量重定向）+ DAL 层强鉴权** | Angular Guard 是前端防君子；Next.js 是全栈，**必须在每次数据访问（DAL）和 Server Action 内部做真实鉴权**。 |
| **HTTP 拦截器** | `HttpInterceptor`（统一加 Token/错误处理） | **DAL 封装函数**（服务端统一校验 session/日志）+ **`proxy.ts`**（请求头/Cookie 处理） | RSC 直接调数据库/内部服务，往往不走浏览器 `fetch`，因此拦截逻辑下沉到服务端 DAL 封装层。 |

### Angular 开发者最容易踩的 5 个思维陷阱

> [!WARNING]
> 面试中如果暴露出以下 5 种“用 Angular SPA 思维写 Next.js”的习惯，很容易被判定为停留在初级迁移阶段：
> 1. **滥用 `"use client"`**：习惯性把整个页面标成 `"use client"`，然后在 `useEffect` 里 `fetch('/api/...')`——这直接退化成了 SPA，丢掉了 RSC 零 Bundle、直连 DB 和流式 SSR 的核心优势。
> 2. **把 `useEffect` 当 `ngOnInit` + RxJS 订阅容器**：在 React 19 中，`useEffect` **只用于与外部系统同步**（如 WebSocket、第三方 DOM 库、浏览器监听），**不用于数据派生和常规服务端数据拉取**。
> 3. **服务端单例状态污染**：习惯了 Angular `providedIn: 'root'` 的 Service 存 `currentUser`，如果照搬到 Next.js 服务端模块变量中，在 Node.js 多请求并发下会导致**严重的用户数据串号安全事故**。请求级缓存必须用 React 的 `cache()`。
> 4. **把 `proxy.ts` 当全能鉴权网关**：只做路由层拦截而不做数据层校验，一旦 Server Action 或 RSC 内部调用被直接触发，就会出现越权漏洞。
> 5. **跨边界传不可序列化对象**：试图把函数、Class 实例、Date（或 ORM 返回的复杂原型对象）直接从 Server Component 传给 Client Component，会触发 RSC 序列化报错。

---

## 二、React 19 核心精讲（对比 Angular v16 视角）

Next.js 16 内置 **React 19.2**，面试中你不需要背诵历史包袱（如旧版 Class 组件、复杂的 `forwardRef`），直接掌握 **React 19 现代心智模型**即可：

### 1. 渲染心智与 React Compiler（对照 `OnPush`）
- **核心机制**：在 Angular 中，`OnPush` 要求你只更新引用并小心管理变更检测树；在 React 中，每次状态更新都会重新执行组件函数生成新的 UI 描述（Virtual DOM），再 Diff 提交。
- **React Compiler（Next.js 16 已稳定支持，按需开启 `reactCompiler: true`）**：编译期自动分析数据依赖并插入细粒度记忆化（类似自动帮你写好完美的 `useMemo` / `useCallback` / `React.memo`），彻底缓解了过去 React 面试常考的“父组件更新导致子树全量重渲染”的心智负担。

### 2. React 19 Actions 体系（对照 Reactive Forms + NgRx Effects）
过去写表单提交需要手动维护 `isLoading`、`error`、`data` 三个状态（或在 NgRx 里写 3 个 Action + Effect）。React 19 原生引入 **Actions（异步 Transition）**：

```tsx
// Client Component: 结合 Server Action 实现表单提交 + 状态管理 + 乐观更新
'use client';

import { useActionState, useOptimistic } from 'react';
import { createIssueAction } from '@/actions/issues';

export function IssueForm({ issues }: { issues: Issue[] }) {
  // 1. 替代手写 loading/error 状态：类似精简版表单提交状态机
  const [state, formAction, isPending] = useActionState(createIssueAction, {
    error: null,
  });

  // 2. 乐观更新：提交瞬间立刻在 UI 展示，失败自动回滚（替代复杂的 NgRx 乐观更新流）
  const [optimisticIssues, addOptimistic] = useOptimistic(
    issues,
    (current, newTitle: string) => [...current, { id: 'temp', title: newTitle }]
  );

  return (
    <form
      action={async (formData) => {
        addOptimistic(String(formData.get('title')));
        formAction(formData);
      }}
    >
      <input name="title" required />
      <button disabled={isPending}>{isPending ? '提交中...' : '创建'}</button>
      {state.error && <p>{state.error}</p>}
    </form>
  );
}
```
- 搭配 **`useFormStatus()`**：子组件按钮无需一层层传 `isPending` prop，直接读取父级 `<form>` 的提交状态。

### 3. `use()` Hook 与 `<Suspense>`（对照 `async` pipe + Route Resolver）
- `use(promise)` 允许组件在渲染过程中直接“解包” Promise，未完成时自动挂起（Suspend）并由外层 `<Suspense fallback={...}>` 展示骨架屏。
- 区别于其他 Hook，`use()` **可以在 `if` 条件语句和循环中调用**，也支持读取 `use(MyContext)`。
- **典型全栈配合**：Server Component **不 `await`** 某个次要查询，直接把 Promise 传给 Client Component，Client Component 用 `use(promise)` 配合 `<Suspense>` 实现**服务端流式推送 + 客户端不阻塞首屏**。

### 4. React 19.2 关键新特性（Next.js 16 面试加分项）
- **`useEffectEvent`**：从 `useEffect` 中抽离“需要读取最新状态/props、但不希望触发 Effect 重新订阅”的回调逻辑（例如 WebSocket 收到消息时读取当前 `theme`），彻底终结闭包陈旧与依赖数组地狱。
- **`<Activity mode="visible" | "hidden">`**：隐藏组件子树时**卸载其副作用（Effects）但保留内部 DOM/State 状态**，并支持低优先级预渲染，非常适合多 Tab 面板切换和返回保留滚动/表单态。
- **工程简化**：`ref` 直接作为普通 prop 传递（告别 `forwardRef`）；`<ThemeContext value="dark">` 直接渲染（告别 `.Provider`）。

---

## 三、Next.js 16 全栈架构核心（面试最重头戏）

### 1. RSC（Server Components）与 Client Components 的双边界

```mermaid
flowchart TD
    Root["RootLayout (Server Component)"] --> Nav["Navbar (Server Component)"]
    Root --> Page["IssuesPage (Server Component - 直连 PostgreSQL)"]
    Page --> List["IssueList (Server Component - 零客户端 JS)"]
    Page --> Modal["FilterModal (Client Component - 'use client')"]
    Modal --> |"通过 children 插槽透传 (Composition)"| ServerSlot["HeavyMarkdownPreview (Server Component)"]
```

- **核心法则**：
  1. App Router 下**默认所有组件都是 Server Component**：只在服务端执行，可直接 `import` 数据库客户端、读取环境变量，**代码体积 0 KB 进入浏览器 Bundle**。
  2. `"use client"` 标记的是**模块引入边界（Network Boundary）**：在它内部 `import` 的所有子模块都会被打包进客户端；但**通过 `children` 或 JSX prop 传入的组件，依然可以保持为 Server Component**（Composition 组合模式，面试必考！）。
  3. **Client Component 同样会在首屏做 SSR** 生成初始 HTML，然后在浏览器端做 Hydration（水合，绑定事件监听器）。

### 2. Next.js 16 革命性缓存模型：Cache Components (`"use cache"`)

> [!IMPORTANT]
> **这是 Next.js 16 区分“看过文档”与“真实懂架构”的头号分水岭！**
> 过去 Next.js 14/15 的隐式缓存规则（`fetch` 缓存、Full Route Cache、实验性 `ppr`）饱受诟病。**Next.js 16 彻底统一为显式、按需开启的 Cache Components 模型。**

- **核心原则**：
  - 在 `next.config.ts` 中启用 `cacheComponents: true` 后，**所有动态代码默认在请求时实时执行（Dynamic by Default）**，不再意外缓存用户敏感数据。
  - 需要缓存的部分（页面、组件或纯数据函数），显式在顶部加上 **`"use cache"`** 指令，配合 `cacheLife()` 和 `cacheTag()`：
    - 编译器会**自动根据函数参数和闭包变量生成 Cache Key**。
    - 静态壳（命中 `"use cache"` 的部分）瞬间返回，动态数据用 `<Suspense>` 包裹流式填充——这正是 **PPR（Partial Pre-Rendering）** 演进后的最终稳定形态。

```tsx
// lib/queries/issues.ts
import { cacheLife, cacheTag } from 'next/cache';
import { db } from '@/lib/db';

export async function getProjectIssues(projectId: string) {
  'use cache';
  cacheLife('hours'); // 定义缓存生命周期
  cacheTag(`project-issues-${projectId}`); // 绑定失效标签

  return db.issue.findMany({ where: { projectId } });
}
```

- **Next.js 16 三大缓存刷新原语精准对比（面试必背）**：

| API | 调用位置 | 行为语义 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **`revalidateTag(tag, profile)`** | Server Actions / Route Handlers | **SWR（Stale-While-Revalidate）**：必须传第二个 `cacheLife` profile（如 `'max'`），先返回旧缓存，后台异步刷新。 | 博客文章、商品目录、可接受短暂最终一致性的内容更新，或第三方 Webhook 回调触发。 |
| **`updateTag(tag)`** | **仅 Server Actions** | **Read-Your-Writes（读己之所写）**：立即使缓存过期并在同一次请求中刷新，用户立刻看到自己的修改。 | 用户改资料、发评论、建工单、**修改权限角色**等强一致性交互。 |
| **`refresh()`** | **仅 Server Actions** | **只刷新未缓存的动态数据**，完全不碰已有缓存条目。 | 通知未读角标、实时在线人数、状态指示灯等动态小部件刷新。 |

### 3. 全栈数据流：Server Actions vs Route Handlers

| 对比维度 | Server Actions (`"use server"`) | Route Handlers (`app/api/**/route.ts`) |
| :--- | :--- | :--- |
| **定位** | 应用内部的 **RPC 写操作（Mutation）** | 标准 **HTTP REST / Webhook / 流式接口** |
| **触发方式** | 表单 `action` 或客户端直接调用异步函数（底层 POST） | 任意 HTTP 客户端（`GET`/`POST`/`PUT`/`DELETE`） |
| **缓存联动** | 原生支持 `updateTag()` / `refresh()`，一次往返返回最新 RSC Payload | 仅支持 `revalidateTag()`，需客户端自行处理 UI 更新 |
| **适用场景** | CRUD 提交、表单交互、点赞/状态切换 | Stripe/GitHub Webhook、OAuth 回调、供移动端/第三方消费的 API、文件上传/SSE 流 |

### 4. 网络边界 `proxy.ts` 与纵深鉴权（Defense-in-Depth）
- **Next.js 16 变化**：`middleware.ts` 已被弃用，重命名为 **`proxy.ts`**（导出 `export function proxy(req)`），**原生运行在 Node.js Runtime**（不再局限于能力受限的 Edge Runtime），明确其“应用网络边界代理”的定位。
- **最佳实践（三层纵深防御）**：
  1. **边缘/网络边界（`proxy.ts`）**：只做**乐观快速拦截**（检查 Session Cookie 是否存在，不存在则重定向 `/login`；做 A/B 分流、多租户子域名重写）。**不要在这里查重型数据库**。
  2. **数据访问层（`lib/dal.ts`）**：所有 RSC 读数据和 Server Action 写数据**必须经过 DAL**，在 DAL 内用 `React.cache()` 校验真实 Session/JWT 并执行 RBAC 权限判断，且只返回 DTO（过滤掉 `passwordHash` 等敏感字段）。
  3. **输入与写操作层（Server Actions）**：**永远把 Server Action 当作公开 HTTP POST 端点看待**——必须执行 **1. 身份认证 → 2. 资源归属授权 → 3. Zod 参数校验 → 4. 执行 DB 变更 → 5. `updateTag()`**。

### 5. Next.js 16 工程与路由性能亮点
- **Turbopack 默认稳定**：开发与生产构建默认使用 Rust 编写的 Turbopack（配合磁盘持久化缓存，构建提速 2–5x，热更新提速最高 10x）。
- **增强路由与预取**：**Layout 去重（Layout Deduplication）**（列表页有 50 个商品链接，共享 Layout 只预取 1 次而非 50 次）+ **增量预取（Incremental Prefetching）**（仅拉取缓存中缺失的段，移出视口自动取消请求，hover 提权）。
- **强制异步 Request APIs**：`params`、`searchParams`、`cookies()`、`headers()` 全部为异步，必须 `await` 后读取。

---

## 四、5 天冲刺路线图 + 最小全栈实战项目蓝图

### 推荐最小全栈实战项目：「团队工单看板（Mini Linear / Issue Tracker）」
用 **2 天手写跑通**，刚好串起面试 100% 核心考点：
- **技术栈**：Next.js 16 (App Router) + React 19 + Prisma（或 Drizzle）+ PostgreSQL + Auth（Better Auth / Auth.js / Session Cookie）+ Zod。
- **推荐目录骨架**：
```text
src/
├── proxy.ts                     # 轻量网络边界：未登录重定向 /login
├── app/
│   ├── (auth)/login/page.tsx    # 登录页
│   ├── (dashboard)/
│   │   ├── layout.tsx           # 共享侧边栏 Layout（RSC）
│   │   ├── issues/
│   │   │   ├── page.tsx         # RSC 列表页（静态壳 + Suspense 流式动态区）
│   │   │   ├── loading.tsx      # 路由级骨架屏
│   │   │   └── [id]/page.tsx    # 动态详情页（await params）
│   └── api/webhooks/route.ts    # Route Handler（外部事件触发 revalidateTag）
├── actions/
│   └── issues.ts                # 'use server'：Zod 校验 + DAL 鉴权 + updateTag
├── components/
│   └── issue-form.tsx           # 'use client'：useActionState + useOptimistic
└── lib/
    ├── db.ts                    # PostgreSQL / ORM 单例（防 dev 热重载连接泄漏）
    ├── auth.ts                  # Session 校验（用 React cache() 做请求级去重）
    └── dal.ts                   # 数据访问层（统一鉴权 + 'use cache' + DTO 过滤）
```

### 5 天冲刺排期（可按需压缩为 3 天或放宽至 7 天）

| 阶段 | 核心目标 | 动手/复习任务 | 自检标准（能脱口而出即过关） |
| :--- | :--- | :--- | :--- |
| **Day 1** | **思维对齐 + React 19 核心** | 精读本手册第一、二章；用 1 小时写一个对比 Demo：用 `useActionState` + `useOptimistic` 实现列表新增，对比过去 Angular Reactive Form + NgRx 的写法。 | 能讲清 React 19 Actions 如何消解传统 loading/error 样板代码；能讲清 `useEffect` 与 `ngOnInit` 的本质区别。 |
| **Day 2** | **Next.js 16 渲染与缓存模型** | 初始化 Next.js 16 项目，开启 `cacheComponents: true`；搭建 RSC 列表 + `<Suspense>` 流式加载 + `"use cache"` 组件；实测 Network 面板观察 RSC Payload。 | 能画清 Server/Client 边界与 Composition 模式；能精准区分 `revalidateTag` / `updateTag` / `refresh`。 |
| **Day 3** | **全栈数据流与安全落地** | 接入 PostgreSQL + Prisma/Drizzle；写好 `lib/dal.ts`、`actions/issues.ts`、`proxy.ts` 和一个 `api/webhooks/route.ts`；故意测试一次越权调用并验证 DAL 拦截。 | 能完整走通“表单提交 → Zod → 鉴权 → DB → `updateTag` → 页面无感更新”链路；明白 `proxy.ts` 不能单独做安全防线。 |
| **Day 4** | **性能、Node.js 运维坑与选型对比** | 复盘数据库连接池（Serverless/Fluid Compute 下的连接复用）、N+1 查询与 `Promise.all` 消除瀑布流、何时从 Next.js 一体化拆出独立 Node.js 服务。 | 能从首屏 LCP、Bundle 体积、缓存命中率、数据库连接池四个维度给出具体优化方案。 |
| **Day 5** | **40 分钟架构面试模拟演练** | 脱稿演练第五章 8 道高频题，控制每题 2–3 分钟，按 **「结论先行 → 架构原理 → 权衡取舍 → 结合 Angular 经验对比」** 四步法口述。 | 面对面试官连环追问（缓存雪崩、鉴权绕过、状态分层）不慌乱，回答有工程落地感。 |

---

## 五、40 分钟架构面试高频深挖题库 & 高分答题框架

### 40 分钟面试节奏与“Angular 背景转优势”策略

> [!TIP]
> **不要把 Angular 背景当成“React 不熟”的短板，而要转化成你的差异化优势**：
> Angular 出身的工程师天然具备**强 TypeScript 约束、清晰分层（DI/Service）、企业级状态与异步编排意识**。答题时采用 **“架构视角对比法”**：先直接给出 React 19 / Next.js 16 的标准最佳实践，再顺带点出它解决了传统 SPA（如 Angular）里的什么痛点，面试官会立刻把你归类为 **Senior / 架构思维**。

---

### 8 道高频深挖题与高分答题话术

#### Q1：你之前深耕 Angular v16，切到 React 19 + Next.js 16，觉得最大的架构范式变化是什么？
- **面试官意图**：考察你是否只是学了新语法，还是真正理解“Client-First SPA → Server-First Full-Stack”的架构演进。
- **高分答题骨架**：
  1. **执行位置前置**：Angular 传统 SPA 把路由、数据拉取、状态编排全部压在浏览器，首屏依赖大 Bundle 和串行 API 请求；Next.js 16 App Router 默认用 **RSC 在服务端直连数据层**，只把纯交互的叶子节点下发给浏览器。
  2. **状态模型收敛**：以前在 Angular 里重度依赖 RxJS + NgRx 在前端维护一份“后端数据镜像”；现在 Next.js 16 中，**服务端缓存（`"use cache"`）+ URL `searchParams` + React 19 Actions** 承担了绝大部分异步与表单状态，前端全局 Store 退化为只存极少数跨组件 UI 状态。
  3. **框架边界变化**：Angular 是强约束的全家桶（DI/Module/Forms/Http）；Next.js 16 则是全栈编排框架，**安全边界与分层（DAL）需要架构师显式设计**（如 `proxy.ts` + `dal.ts` + Server Actions）。

#### Q2：React Server Components（RSC）和传统 SSR 有什么本质区别？怎么降低 Hydration 成本？
- **面试官意图**：区分“真懂 RSC”和“以为 RSC 就是 SSR”。
- **高分答题骨架**：
  1. **本质区别**：
     - **传统 SSR**：组件在服务端跑一遍生成 HTML，**同一份组件代码仍要打包发给浏览器**，并在浏览器端完整执行一遍 Hydration 才能交互；且服务端数据往往只能在路由顶层拿。
     - **RSC**：组件**永远只在服务端运行**，其依赖的重型库（如 Markdown 解析、日期库、ORM）**0 KB 进入客户端 Bundle**；输出的是流式的 **RSC Payload**（序列化树结构），与浏览器端已有的 Client Component 状态无损合并，不会丢失焦点或表单输入。
  2. **降低 Hydration 成本的 3 个工程手段**：
     - **Client 边界下沉**：把 `"use client"` 推到交互树最底部的叶子组件。
     - **Composition 组合透传**：把大段静态/服务端渲染内容作为 `children` 传给 Client 容器（如 Modal/Tabs），避免被 `"use client"` 传染。
     - **Streaming + `<Suspense>`**：拆出慢查询模块流式水合（Selective Hydration），用户优先点击哪个区域，React 就优先水合哪个区域。

#### Q3：Next.js 16 为什么推出 Cache Components（`"use cache"`）？`revalidateTag`、`updateTag` 和 `refresh` 怎么选型？
- **面试官意图**：检验你是否掌握 Next.js 16 最新核心机制（而非停留在旧版 Next.js 14 的过时记忆）。
- **高分答题骨架**：
  1. **为什么改**：旧版 Next.js 隐式缓存规则太隐蔽，经常出现“本地好好的，上线后数据不更新”或“误缓存了带用户 Cookie 的页面”。Next.js 16 改为**默认全动态 + 显式 `"use cache"`**，在函数/组件/页面级按需缓存，编译器自动按参数生成 Cache Key，并将原有 PPR（静态壳 + `<Suspense>` 动态洞）融为一体，心智极度可控。
  2. **三大 API 精准选型**：
     - **`updateTag(tag)`（仅 Server Actions）**：强一致 **Read-Your-Writes**，提交完立刻看到最新结果（如改资料、新建工单、权限变更）。
     - **`revalidateTag(tag, profile)`**：**SWR 后台异步刷新**，适合高并发读、可容忍秒级延迟的公共内容（商品页、文章列表）以及 Route Handler / Webhook 触发。
     - **`refresh()`（仅 Server Actions）**：不动缓存壳，只刷新页面里未缓存的实时动态区块（未读消息数、实时指标）。

#### Q4：在 Next.js 16 全栈项目中，Server Actions 和 Route Handlers（`route.ts`）怎么划分边界？怎么防安全漏洞？
- **面试官意图**：考察全栈工程规范与安全意识。
- **高分答题骨架**：
  1. **边界划分**：
     - **应用内 UI 写操作**（表单提交、状态变更）首选 **Server Actions**：天然类型安全、和 React 19 `useActionState`/`useOptimistic` 无缝衔接、支持 `updateTag()` 一次请求完成写入+刷新 UI。
     - **对外或非表单协议**首选 **Route Handlers**：第三方 Webhook（Stripe/GitHub）、OAuth 回调、移动端/外部系统调用的 REST API、SSE/流式下载。
     - **读数据**：尽量直接在 RSC 调 DAL，**不要在 RSC 里 `fetch` 自己的 Route Handler**（多一次无意义的 HTTP 往返和序列化开销）。
  2. **安全四板斧**：Server Action 本质是公开的 POST 端点，必须做到：**① 每次调用独立校验 Session（认证）→ ② 校验当前用户是否有权操作该资源 ID（防越权 IDOR）→ ③ Zod 严格校验入参 → ④ 错误信息脱敏返回，不把 DB 栈抛给前端**。

#### Q5：全栈鉴权为什么不能只做在 `proxy.ts`（原 `middleware.ts`）里？你们怎么设计鉴权架构？
- **面试官意图**：考察真实生产安全经验（对应纵深防御思想）。
- **高分答题骨架**：
  1. **为什么不够**：`proxy.ts` 是网络边界层，定位是轻量级请求路由（重定向、改 Header）。把重型 DB 鉴权塞进 `proxy.ts` 会拖慢所有请求；更重要的是，单点守门一旦存在 matcher 漏配、内部 RSC 重用或 Server Action 直接调用，就会形成安全盲区。
  2. **纵深防御三层架构**：
     - **第一层（`proxy.ts`）**：乐观拦截，只校验 Cookie 存在性/基础格式，快速重定向未登录用户，保护用户体验。
     - **第二层（`lib/dal.ts`）**：**真正的安全防线**。利用 React `cache()` 封装 `getCurrentUser()`（同一请求内多次调用只查一次 Session/DB），所有数据读写都经由 DAL 执行权限校验并做 DTO 裁剪。
     - **第三层（Database / RLS）**：多租户核心业务可叠加 PostgreSQL RLS（行级安全策略）或在查询中强制绑定 `tenantId`。

#### Q6：没有了 Angular 的 RxJS 和 NgRx，复杂异步竞态和全局状态在 React 19 + Next.js 16 里怎么处理？
- **面试官意图**：看你是否具备清晰的状态分层架构能力，而不是盲目堆库。
- **高分答题骨架**：
  1. **状态分四层治理**：
     - **服务端持久化状态**：交给 **RSC + `"use cache"`**（读）和 **Server Actions + `updateTag`**（写）；若客户端有高频轮询、无限滚动、复杂本地缓存需求，再引入 **TanStack Query**。
     - **可分享的筛选/分页/Tab 状态**：放进 **URL `searchParams`**（天然支持刷新保留、分享链接和服务端直出）。
     - **表单与提交态**：交给 React 19 **`useActionState` + `useOptimistic`**。
     - **纯客户端跨组件 UI 态**（侧边栏折叠、主题、临时多选）：轻量用 **Context**，高频更新用 **Zustand**。
  2. **异步竞态处理（对照 RxJS `switchMap`）**：搜索框等客户端高频输入使用 `AbortController` 取消过期请求、或用 `useDeferredValue` / TanStack Query 自动处理竞态与去重；不再需要为了简单请求去维护复杂的 Observable 管道。

#### Q7：Next.js 16 + Prisma/Drizzle + PostgreSQL 全栈一体在生产高并发下有哪些常见坑？什么时候该拆独立 Node.js 后端？
- **面试官意图**：考察真实的 Node.js 后端与生产运维深度（避免“只会写玩具全栈”）。
- **高分答题骨架**：
  1. **三大高频生产坑**：
     - **数据库连接池耗尽**：在 Serverless / 多实例弹性扩容场景下，每个实例都建连接池会瞬间打爆 PostgreSQL 连接上限。解法：前端加 **PgBouncer / 连接池代理（如 Neon/Supabase Pooler 或 Prisma Accelerate）**，并在开发环境用 `globalThis` 单例防热重载泄漏。
     - **请求瀑布流（Waterfalls）**：在 RSC 里连续写多个串行 `await` 会叠加延迟。解法：无依赖查询用 `Promise.all()` 并行，慢查询拆进独立子组件配合 `<Suspense>` 流式下发。
     - **长耗时/重 CPU 任务阻塞**：导入导出大文件、视频转码、定时批处理不应阻塞 HTTP 请求。解法：解耦到 **异步队列（Queues / BullMQ）或持久化工作流（Workflows）**。
  2. **何时拆分独立 Node.js 服务（如 NestJS / Fastify）**：
     - 当出现**多端复用**（iOS/Android/小程序 + 第三方开放平台共享复杂领域 API）、**长连接/强状态服务**（复杂游戏/高频推送）、**独立扩缩容与团队边界隔离**（前后端独立发版）时，Next.js 16 退守为 **BFF / 渲染层**，核心领域下沉到独立后端服务。

#### Q8：架构选型题——如果要启动一个新项目，什么场景选 Next.js 16，什么场景依然推荐 Angular？
- **面试官意图**：考察架构师的客观权衡能力（Trade-off），切忌踩一捧一。
- **高分答题骨架**：
  - **优先选 Next.js 16 + React 19**：
    - 对 **SEO、首屏 LCP、内容展示 + 交互混合** 要求高（SaaS 官网+控制台、电商、内容社区、AI 应用流式输出）。
    - 中小全栈团队希望一套 TypeScript 代码贯通前后端、快速迭代（RSC + Server Actions 极大减少胶水代码）。
  - **优先选 Angular**：
    - 超大型内部企业级后台（ERP/金融核心系统），不需要 SEO，**团队人数多且人员流动大**——Angular 强约束的架构规范（DI、RxJS、统一 CLI/表单/路由）能显著降低多人协作的风格分裂和架构腐化成本。

---

> [!TIP]
> **下一步建议**：如果你在阅读或实战中想针对某一题进行**模拟 40 分钟架构面试追问**，或者想直接把第四章的「Mini Issue Tracker」骨架代码生成出来跑一遍，随时告诉我即可！
