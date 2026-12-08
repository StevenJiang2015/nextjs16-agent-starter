import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import { ModalDialog } from "@/components/interactive/modal-dialog";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/core/server/dal/auth.dal";
import { listMySessions } from "@/core/server/dal/chat.dal";
import { ArchitectureLegend } from "@/scenes/chat/architecture-legend";
import { SessionSidebar } from "@/scenes/chat/session-sidebar";
import { logoutAction } from "@/app/login/actions";
import {
  createSessionAction,
  deleteSessionAction,
} from "@/app/workspace/actions";

async function AuthenticatedSidebar() {
  const [user, sessions] = await Promise.all([
    requireUser(),
    listMySessions(),
  ]);

  return (
    <SessionSidebar
      user={user}
      sessions={sessions}
      createSessionAction={createSessionAction}
      deleteSessionAction={deleteSessionAction}
      logoutAction={logoutAction}
    />
  );
}

function SidebarFallback() {
  return (
    <aside
      aria-label="加载会话侧边栏"
      className="flex w-full shrink-0 flex-col border-b border-zinc-200 bg-zinc-50 p-4 md:w-72 md:border-r md:border-b-0 dark:border-zinc-800 dark:bg-zinc-900/70"
    >
      <div className="h-9 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-4 space-y-2">
        <div className="h-10 animate-pulse rounded-xl bg-zinc-200/80 dark:bg-zinc-800/80" />
        <div className="h-10 animate-pulse rounded-xl bg-zinc-200/60 dark:bg-zinc-800/60" />
      </div>
    </aside>
  );
}

/**
 * 工作台布局（RSC）：
 * 1. 顶部栏静态预渲染进 Static Shell（不含动态请求数据）
 * 2. 顶部“架构边界图例”通过 Composition 模式把 RSC <ArchitectureLegend /> 透传进 Client <ModalDialog />
 * 3. 读取 Cookie/Session 的侧边栏放在 <Suspense> 内流式返回（满足 Next.js 16 Cache Components 要求）
 */
export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-sky-500 dark:text-zinc-950">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Next.js 16 Agent Starter</span>
          </Link>
          <div className="hidden items-center gap-1.5 sm:flex">
            <Badge variant="server-rsc">RSC</Badge>
            <Badge variant="server-route-handler">Route Handler</Badge>
            <Badge variant="server-core">core/server</Badge>
            <Badge variant="shared">core/shared</Badge>
            <Badge variant="client">scenes/client</Badge>
          </div>
        </div>

        <ModalDialog
          triggerLabel="查看架构分层边界"
          title="本项目四层架构与运行时边界说明"
        >
          <ArchitectureLegend />
        </ModalDialog>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <Suspense fallback={<SidebarFallback />}>
          <AuthenticatedSidebar />
        </Suspense>
        <main className="flex min-h-0 flex-1 flex-col bg-zinc-50/40 dark:bg-zinc-950">
          {children}
        </main>
      </div>
    </div>
  );
}
