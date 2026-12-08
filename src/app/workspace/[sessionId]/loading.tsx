export default function SessionLoading() {
  return (
    <div className="flex flex-1 flex-col p-6">
      <div className="h-12 w-1/2 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="mt-6 space-y-4">
        <div className="h-24 w-4/5 animate-pulse rounded-2xl bg-zinc-200/75 dark:bg-zinc-800/75" />
        <div className="h-20 w-3/5 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/60" />
      </div>
    </div>
  );
}
