import Link from "next/link";
import { ArrowRight, Layers, Server, Shield, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

const HIGHLIGHTS = [
  {
    title: "app/ 薄路由 + Route Handlers 清晰分离",
    badge: "RSC vs HTTP",
    variant: "server-rsc" as const,
    icon: Layers,
    body: "page.tsx 默认 RSC 负责初始装配与流式骨架；app/api/**/route.ts 是纯 Node.js HTTP/SSE 端点，绝不混淆为 React 组件。",
  },
  {
    title: "core/shared 与 core/server 物理防火墙",
    badge: "import 'server-only'",
    variant: "server-core" as const,
    icon: Shield,
    body: "禁止根目录 barrel index.ts；Agent 编排、Adapter 连接与 DAL 全部落入 core/server 并加编译期守卫，杜绝向浏览器泄露。",
  },
  {
    title: "Mock 规则引擎 Adapter + SSE 流式对话",
    badge: "零外部依赖可运行",
    variant: "server-route-handler" as const,
    icon: Server,
    body: "通过统一 AgentAdapter 与 StoreAdapter 抽象模拟 Tool Calling 与流式 Token 推送，后续可无痛替换为真实 LLM 与 PostgreSQL。",
  },
  {
    title: "Next.js 16 + React 19 现代全栈特性",
    badge: "use cache / proxy.ts",
    variant: "client" as const,
    icon: Sparkles,
    body: "完整示范 proxy.ts 网络边界、'use cache' 显式缓存、updateTag 写后即读、useActionState + useOptimistic 与 Composition 模式。",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-center px-6 py-16">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="server-rsc">Next.js 16.5 (App Router)</Badge>
        <Badge variant="client">React 19</Badge>
        <Badge variant="server-core">Node.js Full-Stack Reference</Badge>
        <Badge variant="shared">Mock Rule Engine</Badge>
      </div>

      <h1 className="mt-5 max-w-3xl text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl dark:text-zinc-50">
        Next.js 16 / Node.js 全栈标准参考架构
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
        严格按照{" "}
        <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-sm dark:bg-zinc-800">
          proxy.ts + app/ + scenes/ + components/ + core/(shared|server)
        </code>{" "}
        分层边界搭建，内置 Mock 规则引擎替代真实 Agent 服务，开箱即可验证 RSC、SSE
        流式 Route Handler、Server Actions、DAL 鉴权与显式缓存。
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <Link
          href="/workspace"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-zinc-900 px-5 text-sm font-medium text-white transition hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-zinc-950 dark:hover:bg-sky-400"
        >
          <span>进入 Agent 工作台</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center rounded-xl border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          演示登录页
        </Link>
        <a
          href="/api/health"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center rounded-xl border border-zinc-200 px-4 font-mono text-xs text-zinc-600 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
        >
          GET /api/health
        </a>
      </div>

      <section
        aria-label="核心架构特性"
        className="mt-12 grid gap-4 sm:grid-cols-2"
      >
        {HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-900/6 text-zinc-800 dark:bg-zinc-100/10 dark:text-zinc-100">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <Badge variant={item.variant}>{item.badge}</Badge>
              </div>
              <h2 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {item.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                {item.body}
              </p>
            </Card>
          );
        })}
      </section>
    </main>
  );
}
