export type AgentStatus = "IDLE" | "WORKING" | "AWAITING_APPROVAL" | "OFFLINE" | "ERROR";
export type TaskStatus =
  | "PENDING"
  | "ASSIGNED"
  | "RUNNING"
  | "REVIEW"
  | "COMPLETED"
  | "FAILED"
  | "AWAITING_APPROVAL";

export interface Agent {
  id: string;
  department_id: string;
  name: string;
  role: string;
  specialty: string;
  description: string;
  is_active: boolean;
  status: AgentStatus;
  status_label: string;
  current_task_id: number | null;
  desk_index: number;
  avatar_color: string;
}

export interface Stats {
  total_tasks: number;
  completed: number;
  failed: number;
  in_progress: number;
  awaiting_approval: number;
  success_rate: number | null;
  avg_duration_sec: number | null;
}

export interface Department {
  id: string;
  name: string;
  description: string;
  color: string;
  icon: string;
  order: number;
  agents: Agent[];
  stats: Stats;
}

export interface OfficeState {
  departments: Department[];
  pending_approvals: number;
  active_tasks: number;
  server_time: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: string;
  department_id: string | null;
  agent_id: string | null;
  parent_id: number | null;
  depth: number;
  source: string;
  provider: string;
  llm_calls: number;
  error: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  output_preview: string | null;
  subtask_count: number;
}

export interface TaskLog {
  id: number;
  task_id: number;
  actor: string;
  event: string;
  message: string;
  level: string;
  created_at: string;
}

export interface ToolCall {
  id: number;
  task_id: number;
  agent_id: string;
  tool_name: string;
  arguments: Record<string, unknown>;
  result: string | null;
  status: string;
  requires_approval: boolean;
  created_at: string;
}

export interface Approval {
  id: number;
  task_id: number;
  agent_id: string;
  agent_name: string | null;
  tool_call_id: number;
  action_type: string;
  summary: string;
  details: { tool?: string; arguments?: Record<string, unknown> };
  status: "PENDING" | "APPROVED" | "REJECTED";
  decision_note: string | null;
  created_at: string;
  decided_at: string | null;
  root_task_id: number | null;
}

export interface SubTask extends Task {
  output: string | null;
  input: { instruction?: string };
}

export interface TaskDetail extends Task {
  output: string | null;
  input: Record<string, unknown>;
  routing: { reasoning?: string; assignments?: { department_id: string; agent_id: string; instruction: string }[] };
  subtasks: SubTask[];
  logs: TaskLog[];
  tool_calls: ToolCall[];
  approvals: Approval[];
}

export interface ToolInfo {
  name: string;
  description: string;
  risk: string;
  requires_approval: boolean;
  provider_side: boolean;
}

export interface AgentDetail extends Agent {
  system_prompt: string;
  allowed_tools: string[];
  tools: ToolInfo[];
  permissions: Record<string, boolean>;
  keywords: string[];
  department_name: string;
  department_color: string;
  recent_tasks: Task[];
  recent_tool_calls: ToolCall[];
  stats: Stats;
}

export interface DepartmentDetail extends Department {
  keywords: string[];
  tasks: Task[];
}

export interface Dashboard {
  total_agents: number;
  active_agents: number;
  working_agents: number;
  completed_tasks: number;
  in_progress_tasks: number;
  failed_tasks: number;
  awaiting_approval_tasks: number;
  pending_approvals: number;
  tasks_today: number;
  tool_calls_today: number;
  status_counts: Record<string, number>;
  recent_tasks: Task[];
  activity: (TaskLog & { task_title: string; actor_name: string | null })[];
  departments: ({ id: string; name: string; color: string } & Stats)[];
}

export interface Automation {
  id: number;
  name: string;
  description: string;
  schedule_type: "daily" | "weekly" | "monthly";
  hour: number;
  minute: number;
  day_of_week: number | null;
  day_of_month: number | null;
  task_title: string;
  task_description: string;
  department_id: string | null;
  agent_id: string | null;
  enabled: boolean;
  last_run_at: string | null;
  created_at: string;
  next_run_at: string | null;
}

export interface AutomationRun {
  id: number;
  automation_id: number;
  automation_name: string | null;
  task_id: number | null;
  task_status: TaskStatus | null;
  triggered_by: string;
  status: string;
  message: string;
  created_at: string;
}

export interface Settings {
  ai_provider: "mock" | "anthropic";
  anthropic_model: string;
  anthropic_effort: string;
  demo_step_delay: number;
  api_key_configured: boolean;
  available_models: string[];
  available_efforts: string[];
  fallback_enabled: boolean;
  scheduler_running: boolean;
  security: {
    workspace_dirs: string[];
    max_task_depth: number;
    max_subtasks: number;
    max_llm_calls_per_task: number;
    max_tool_steps_per_agent: number;
    shell_commands: string;
    approval_required_tools: string[];
  };
  tools: ToolInfo[];
}
