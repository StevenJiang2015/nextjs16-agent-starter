"use client";

import { useActionState, useOptimistic, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, MessageSquare, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ChatSessionDTO, UserDTO } from "@/core/shared/schemas/session";
import { roleLabel, truncateText } from "@/core/shared/utils/format";

export interface SessionActionState {
  error: string | null;
}

interface SessionSidebarProps {
  user: UserDTO;
  sessions: ChatSessionDTO[];
  createSessionAction: (
    prevState: SessionActionState,
    formData: FormData,
  ) => Promise<SessionActionState>;
  deleteSessionAction: (sessionId: string) => Promise<void>;
  logoutAction: () => Promise<void>;
}

/**
 * 业务场景侧边栏（Client Component）：
 * 演示 React 19 useActionState + useOptimistic 与 Next.js 16 Server Action + updateTag 联动。
 */
export function SessionSidebar({
  user,
  sessions,
  createSessionAction,
  deleteSessionAction,
  logoutAction,
}: SessionSidebarProps) {
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);

  const [optimisticSessions, addOptimisticSession] = useOptimistic(
    sessions,
    (current: ChatSessionDTO[], title: string) => [
      {
        id: `optimistic-${Date.now()}`,
        title,
        ownerId: user.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        messageCount: 0,
      },
      ...current,
    ],
  );

  const [state, formAction, isPending] = useActionState(
    async (prev: SessionActionState, formData: FormData) => {
      const title = String(formData.get("title") ?? "").trim();
      if (title) {
        addOptimisticSession(title);
      }
      const result = await createSessionAction(prev, formData);
      if (!result.error) {
        formRef.current?.reset();
      }
      return result;
    },
    { error: null },
  );

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-zinc-200 bg-zinc-50/90 md:w-72 md:border-r md:border-b-0 dark:border-zinc-800 dark:bg-zinc-900/70">
      {/* 新建会话表单：演示 React 19 Form Action + 乐观更新 */}
      <div className="border-b border-zinc-200 p-4 dark:border-zinc-800">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            会话列表
          </span>
          <Badge variant="client" className="text-[10px]">
            Server Action + Optimistic
          </Badge>
        </div>

        <form ref={formRef} action={formAction} className="space-y-2">
          <div className="flex gap-1.5">
            <label htmlFor="new-session-title" className="sr-only">
              新建会话标题
            </label>
            <input
              id="new-session-title"
              name="title"
              type="text"
              required
              maxLength={60}
              placeholder="输入新会话标题…"
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={isPending}
              aria-label="创建新会话"
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-lg bg-zinc-900 px-3 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-zinc-950 dark:hover:bg-sky-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>新建</span>
            </button>
          </div>
          {state.error ? (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {state.error}
            </p>
          ) : null}
        </form>
      </div>

      {/* 会话列表 */}
      <nav aria-label="历史会话" className="flex-1 overflow-y-auto p-3">
        <ul className="space-y-1">
          {optimisticSessions.map((item) => {
            const href = `/workspace/${item.id}`;
            const isActive = pathname === href;
            const isOptimistic = item.id.startsWith("optimistic-");

            return (
              <li key={item.id} className="group flex items-center gap-1">
                <Link
                  href={isOptimistic ? "#" : href}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2.5 text-sm transition ${
                    isActive
                      ? "bg-sky-600/12 font-medium text-sky-800 dark:bg-sky-500/18 dark:text-sky-200"
                      : "text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70"
                  } ${isOptimistic ? "pointer-events-none opacity-60" : ""}`}
                >
                  <MessageSquare
                    className="h-4 w-4 shrink-0 opacity-70"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {truncateText(item.title, 26)}
                  </span>
                  <span className="ml-auto shrink-0 font-mono text-[11px] opacity-60">
                    {item.messageCount}
                  </span>
                </Link>

                {!isOptimistic && sessions.length > 1 ? (
                  <form action={deleteSessionAction.bind(null, item.id)}>
                    <button
                      type="submit"
                      aria-label={`删除会话 ${item.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 opacity-0 transition hover:bg-rose-500/10 hover:text-rose-600 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      </nav>

      {/* 当前用户信息与退出 */}
      <div className="border-t border-zinc-200 p-3.5 dark:border-zinc-800">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {user.displayName}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {roleLabel(user.role)} · DAL 已鉴权
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="退出登录"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>退出</span>
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
