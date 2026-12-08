"use client";

import { useEffect } from "react";

export default function SessionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Workspace session error:", error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
      <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
        会话加载遇到意外错误
      </h2>
      <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        {error.message || "请点击重试重新拉取服务端会话数据。"}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-xl bg-zinc-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-sky-500 dark:text-zinc-950"
      >
        重试加载
      </button>
    </div>
  );
}
