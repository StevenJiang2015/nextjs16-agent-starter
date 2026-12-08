import { NextResponse } from "next/server";
import { getSystemHealth } from "@/core/server/agent/orchestrator";

/**
 * Route Handler（纯 Node.js HTTP GET 端点，非 RSC）：
 * 用于探测服务端运行环境及 core/server/adapters 下各连接适配器健康状态。
 */
export async function GET() {
  const health = getSystemHealth();
  return NextResponse.json(health, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
