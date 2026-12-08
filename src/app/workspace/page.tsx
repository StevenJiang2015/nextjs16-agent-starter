import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createMySession, listMySessions } from "@/core/server/dal/chat.dal";

async function RedirectToLatestSession(): Promise<null> {
  const sessions = await listMySessions();
  if (sessions.length > 0) {
    redirect(`/workspace/${sessions[0].id}`);
  }
  const fallback = await createMySession("默认规则引擎演练");
  redirect(`/workspace/${fallback.id}`);
}

export default function WorkspaceIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-8 text-sm text-zinc-500">
          正在为你定位最近会话…
        </div>
      }
    >
      <RedirectToLatestSession />
    </Suspense>
  );
}
