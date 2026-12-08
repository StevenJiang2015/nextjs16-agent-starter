/**
 * 架构分层与运行环境元信息类型（前后端双端共享，无运行时依赖）
 */
export type RuntimeLayer = "server-rsc" | "server-route-handler" | "server-core" | "client" | "shared";

export interface AdapterHealthItem {
  name: string;
  kind: "store" | "agent-engine";
  status: "healthy" | "degraded";
  mode: "mock-in-memory" | "mock-rule-engine";
  details: string;
}

export interface SystemHealthDTO {
  status: "ok";
  runtime: string;
  nodeVersion: string;
  timestamp: string;
  adapters: AdapterHealthItem[];
}

export interface AgentCapabilityPreset {
  id: string;
  label: string;
  prompt: string;
  ruleTag: string;
  description: string;
}
