import { Badge } from "@/components/ui/badge";

const LAYERS = [
  {
    path: "src/proxy.ts",
    variant: "server-route-handler" as const,
    runtime: "Node.js 网络边界",
    desc: "取代旧版 middleware.ts。仅做轻量 Cookie 存在性检查与 /login 重定向，并注入 x-request-id，不做重型 DB 查询。",
  },
  {
    path: "src/app/**/page.tsx",
    variant: "server-rsc" as const,
    runtime: "RSC 服务端组件",
    desc: "薄路由编排层。静态预设走 'use cache' 预渲染，动态会话数据放在 <Suspense> 内经 DAL 拉取后传给 scenes/。",
  },
  {
    path: "src/app/api/**/route.ts",
    variant: "server-route-handler" as const,
    runtime: "Route Handler (非 RSC!)",
    desc: "纯 Node.js HTTP/SSE 端点，完全不走 React 渲染管线。承担 Agent 流式对话 (POST /api/agent/chat) 与健康诊断 (GET /api/health)。",
  },
  {
    path: "src/scenes/*",
    variant: "client" as const,
    runtime: "业务场景层 (Feature-Sliced)",
    desc: "按业务领域切片的 UI 与前端交互逻辑（如 SSE 消费 Hook、乐观更新、表单交互），严禁直接引用 core/server。",
  },
  {
    path: "src/components/*",
    variant: "shared" as const,
    runtime: "通用设计系统 (UI Primitives)",
    desc: "ui/ 下的纯展示组件故意不写 'use client' 以兼容 RSC 零 JS；仅 interactive/ 下的交互控件标记 'use client'。",
  },
  {
    path: "src/core/shared/*",
    variant: "shared" as const,
    runtime: "双端同构契约",
    desc: "前后端单一真相源：Zod Schema、SSE 事件协议、DTO 类型与纯函数。0 Node API、0 DOM、0 密钥。",
  },
  {
    path: "src/core/server/*",
    variant: "server-core" as const,
    runtime: "纯服务端 (import 'server-only')",
    desc: "包含 Agent 编排器、Adapter 连接管理（Store / RuleEngine）与 DAL 强鉴权。任何客户端误引用会在编译期直接报错。",
  },
];

/**
 * 纯 Server Component（故意不写 'use client'）：
 * 它会被作为 children 传入客户端 ModalDialog 弹窗中，
 * 现场演示 Next.js Composition 组合模式——RSC 内容零 Bundle 嵌套在 Client 容器内！
 */
export function ArchitectureLegend() {
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        当前弹窗内容本身是一个 <strong>React Server Component</strong>，通过{" "}
        <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
          children
        </code>{" "}
        插槽透传进客户端{" "}
        <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-xs dark:bg-zinc-800">
          ModalDialog
        </code>
        ，不会把这份说明数据打进客户端组件模块树。
      </p>

      <ul className="space-y-2.5">
        {LAYERS.map((layer) => (
          <li
            key={layer.path}
            className="rounded-xl border border-zinc-200 p-3.5 dark:border-zinc-800"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <code className="font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {layer.path}
              </code>
              <Badge variant={layer.variant}>{layer.runtime}</Badge>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {layer.desc}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
