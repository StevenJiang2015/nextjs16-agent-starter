"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import {
  clearSessionCookie,
  setSessionCookie,
} from "@/core/server/auth/session";
import { LoginSchema } from "@/core/shared/schemas/session";
import type { LoginActionState } from "@/scenes/auth/login-scene";

/**
 * 登录 Server Action：
 * 1. 使用 core/shared Zod 契约校验表单入参
 * 2. 生成确定性演示用户 ID（同一称呼重复登录可复原会话）
 * 3. 通过 core/server/auth 签发 HttpOnly HMAC Cookie
 * 4. 重定向进入 /workspace
 */
export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const parsed = LoginSchema.safeParse({
    displayName: formData.get("displayName"),
    role: formData.get("role") ?? "fullstack",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "登录信息校验失败",
    };
  }

  const { displayName, role } = parsed.data;
  const stableId = createHash("sha256")
    .update(`${displayName.toLowerCase()}:${role}`)
    .digest("hex")
    .slice(0, 12);

  await setSessionCookie({
    id: `user-${stableId}`,
    displayName,
    role,
  });

  redirect("/workspace");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/login");
}
