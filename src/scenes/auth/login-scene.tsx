"use client";

import { useActionState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export interface LoginActionState {
  error: string | null;
}

interface LoginSceneProps {
  loginAction: (
    prevState: LoginActionState,
    formData: FormData,
  ) => Promise<LoginActionState>;
}

const ROLE_OPTIONS = [
  {
    value: "fullstack",
    label: "全栈工程师",
    hint: "侧重 App Router、Server Actions 与数据流实战",
  },
  {
    value: "architect",
    label: "架构师",
    hint: "侧重 RSC / Route Handler / core 边界与缓存模型",
  },
  {
    value: "reviewer",
    label: "技术面试官",
    hint: "侧重 40 分钟架构追问与鉴权纵深防御检查",
  },
] as const;

export function LoginScene({ loginAction }: LoginSceneProps) {
  const [state, formAction, isPending] = useActionState(loginAction, {
    error: null,
  });

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-6 py-12">
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge variant="server-rsc">Next.js 16 App Router</Badge>
        <Badge variant="client">React 19 useActionState</Badge>
        <Badge variant="server-core">HttpOnly Signed Cookie</Badge>
      </div>

      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-zinc-900 dark:text-zinc-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-600/12 text-sky-700 dark:text-sky-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              进入全栈 Agent 参考工作台
            </h1>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              本地免配置演示登录 · 服务端签发 HMAC HttpOnly Cookie
            </p>
          </div>
        </div>

        <form action={formAction} className="mt-6 space-y-6">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="displayName"
              className="text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              你的称呼 <span aria-hidden="true">*</span>
            </label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              required
              minLength={2}
              maxLength={32}
              defaultValue="Angular 架构师"
              autoComplete="nickname"
              enterKeyHint="done"
              aria-describedby="displayName-hint"
              aria-invalid={state.error ? "true" : undefined}
              className="min-h-12 w-full rounded-xl border border-zinc-300 bg-white px-3.5 text-base text-zinc-900 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
            <span
              id="displayName-hint"
              className="text-xs text-zinc-500 dark:text-zinc-400"
            >
              2–32 个字符；提交后由 Server Action 校验并签发 Cookie，随后由
              proxy.ts 放行进入 /workspace。
            </span>
          </div>

          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              演示角色视角
            </legend>
            <div className="space-y-2">
              {ROLE_OPTIONS.map((opt) => (
                <label
                  key={opt.value}
                  htmlFor={`role-${opt.value}`}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 px-3.5 py-3 transition hover:border-sky-400/60 hover:bg-sky-50/40 dark:border-zinc-800 dark:hover:bg-sky-950/20"
                >
                  <input
                    id={`role-${opt.value}`}
                    type="radio"
                    name="role"
                    value={opt.value}
                    defaultChecked={opt.value === "fullstack"}
                    className="mt-1 h-4 w-4 accent-sky-600"
                  />
                  <span className="flex flex-col">
                    <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {opt.label}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {opt.hint}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {state.error ? (
            <div
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {state.error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-4 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:bg-sky-500 dark:text-zinc-950 dark:hover:bg-sky-400"
          >
            <span>{isPending ? "正在签发会话..." : "进入工作台"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </Card>
    </main>
  );
}
