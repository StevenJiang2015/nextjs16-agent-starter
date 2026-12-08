import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { readSessionUserFromCookies } from "@/core/server/auth/session";
import type { UserDTO } from "@/core/shared/schemas/session";

/**
 * 请求级去重（React cache）：
 * 同一次 RSC 渲染树内无论 Layout、Page 还是子组件调用多少次 getCurrentUser()，
 * 只会解签一次 Cookie，且天然按请求隔离，绝不跨用户串数据。
 */
export const getCurrentUser = cache(async (): Promise<UserDTO | null> => {
  return readSessionUserFromCookies();
});

/**
 * 强鉴权守卫（DAL 纵深防御）：
 * 不信任 proxy.ts 的单层跳转，在数据访问层始终二次校验真实签名会话。
 */
export async function requireUser(): Promise<UserDTO> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
