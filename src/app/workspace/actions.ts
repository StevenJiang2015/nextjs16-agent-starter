"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  createMySession,
  deleteMySession,
} from "@/core/server/dal/chat.dal";
import { CreateSessionSchema } from "@/core/shared/schemas/session";
import type { SessionActionState } from "@/scenes/chat/session-sidebar";

/**
 * 新建会话 Server Action：
 * 演示完整安全四板斧：
 * 1. Zod 校验入参 -> 2. DAL requireUser 鉴权 -> 3. StoreAdapter 写入 -> 4. updateTag 强一致刷新 + 重定向
 */
export async function createSessionAction(
  _prevState: SessionActionState,
  formData: FormData,
): Promise<SessionActionState> {
  const parsed = CreateSessionSchema.safeParse({
    title: formData.get("title"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "请输入有效的会话标题",
    };
  }

  const created = await createMySession(parsed.data.title);

  // Next.js 16 Read-Your-Writes：立即失效相关缓存标签并触发当前路由树重渲染
  updateTag("user-sessions");

  redirect(`/workspace/${created.id}`);
}

export async function deleteSessionAction(sessionId: string): Promise<void> {
  if (!sessionId) return;
  await deleteMySession(sessionId);
  updateTag("user-sessions");
  redirect("/workspace");
}
