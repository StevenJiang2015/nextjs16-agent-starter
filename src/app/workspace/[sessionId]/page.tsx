import { Suspense } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import {
  getMySessionDetail,
  getRuleEnginePresets,
} from "@/core/server/dal/chat.dal";
import { ChatWorkspace } from "@/scenes/chat/chat-workspace";
import type { AgentCapabilityPreset } from "@/core/shared/types/architecture";

interface SessionDetailProps {
  params: Promise<{ sessionId: string }>;
  presets: AgentCapabilityPreset[];
}

async function DynamicSessionView({ params, presets }: SessionDetailProps) {
  // Next.js 16 规范：动态路由 params 为异步 Promise，必须 await 后读取
  const { sessionId } = await params;
  const detail = await getMySessionDetail(sessionId);

  if (!detail) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <EmptyState
          title="未找到该会话或无权访问"
          description="DAL 已拦截非法或已删除的会话 ID。你可以返回工作台查看自己的有效会话。"
          action={
            <Link
              href="/workspace"
              className="inline-flex rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white dark:bg-sky-500 dark:text-zinc-950"
            >
              返回最新会话
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <ChatWorkspace
      key={detail.session.id}
      session={detail.session}
      initialMessages={detail.messages}
      presets={presets}
    />
  );
}

function ChatSkeleton() {
  return (
    <div className="flex flex-1 flex-col p-6">
      <div className="h-12 w-2/3 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 space-y-4">
        <div className="h-24 w-4/5 animate-pulse rounded-2xl bg-zinc-200/80 dark:bg-zinc-800/80" />
        <div className="ml-auto h-16 w-2/3 animate-pulse rounded-2xl bg-sky-500/15" />
      </div>
    </div>
  );
}

/**
 * 薄路由 RSC 壳（Next.js 16 Cache Components 完整范式）：
 * - getRuleEnginePresets() 标记了 'use cache'，静态预渲染进外壳
 * - DynamicSessionView 读取 params 与用户会话，放入 <Suspense> 流式返回
 */
export default async function WorkspaceSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const presets = await getRuleEnginePresets();

  return (
    <Suspense fallback={<ChatSkeleton />}>
      <DynamicSessionView params={params} presets={presets} />
    </Suspense>
  );
}
