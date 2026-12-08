/**
 * 双端安全纯工具函数（0 Node API / 0 DOM API）
 */
export function formatShortTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "--:--";
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

export function roleLabel(role: "architect" | "fullstack" | "reviewer"): string {
  switch (role) {
    case "architect":
      return "架构师";
    case "reviewer":
      return "技术面试官";
    default:
      return "全栈工程师";
  }
}
