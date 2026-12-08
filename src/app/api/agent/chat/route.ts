import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runAgentTurn } from "@/core/server/agent/orchestrator";
import { getCurrentUser } from "@/core/server/dal/auth.dal";
import { AgentChatRequestSchema } from "@/core/shared/schemas/agent";

/**
 * Route Handler（纯 Node.js HTTP POST + SSE 流式端点，非 RSC）：
 * 保持薄控制器职责：
 * 1. 鉴权（DAL getCurrentUser）
 * 2. Zod 入参契约校验（core/shared）
 * 3. 委托 core/server/agent/orchestrator 执行 Mock 规则引擎流式推理
 * 4. 封装标准 text/event-stream 响应并透传 AbortSignal 中断信号
 */
export async function POST(request: NextRequest) {
  const requestId =
    request.headers.get("x-request-id") ?? randomUUID().slice(0, 12);

  // 1. 服务端真实鉴权（不依赖 proxy.ts）
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { code: "UNAUTHORIZED", message: "请先登录后再调用 Agent 接口。" },
      { status: 401 },
    );
  }

  // 2. 解析并严格校验入参
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { code: "INVALID_JSON", message: "请求体必须是合法 JSON。" },
      { status: 400 },
    );
  }

  const parsed = AgentChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: "VALIDATION_ERROR",
        message: parsed.error.issues[0]?.message ?? "参数校验失败",
      },
      { status: 400 },
    );
  }

  const { sessionId, prompt } = parsed.data;
  const encoder = new TextEncoder();

  // 3. 构建原生 Node.js ReadableStream 推送标准 SSE 帧
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of runAgentTurn({
          requestId,
          user,
          sessionId,
          prompt,
          signal: request.signal,
        })) {
          if (request.signal.aborted) break;
          const sseFrame = `data: ${JSON.stringify(event)}\n\n`;
          controller.enqueue(encoder.encode(sseFrame));
        }
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          const fallbackEvent = {
            type: "error",
            code: "STREAM_ERROR",
            message: "服务端流式推送异常中断。",
          };
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(fallbackEvent)}\n\n`),
          );
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Request-Id": requestId,
    },
  });
}
