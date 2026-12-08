import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/core/shared/constants";

/**
 * Next.js 16 网络边界代理（取代已弃用的 middleware.ts）：
 * - 原生运行在 Node.js Runtime
 * - 职责定位：轻量级路由拦截（乐观检查 Cookie 存在性 + 注入请求追踪 ID）
 * - 安全原则：绝不把 proxy.ts 当作唯一鉴权防线，真实签名验证与资源权限校验
 *   统一在 core/server/dal 与 Route Handlers 中二次执行（纵深防御）。
 */
export function proxy(request: NextRequest) {
  const requestId =
    request.headers.get("x-request-id") ?? crypto.randomUUID().slice(0, 12);

  const hasSessionCookie = Boolean(
    request.cookies.get(SESSION_COOKIE_NAME)?.value,
  );
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/workspace") && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-request-id", requestId);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-request-id", requestId);
  return response;
}

export const config = {
  matcher: ["/workspace/:path*", "/login"],
};
