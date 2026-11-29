from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class AgentOut(ORM):
    id: str
    department_id: str
    name: str
    role: str
    specialty: str
    description: str
    is_active: bool
    status: str
    status_label: str = ""
    current_task_id: Optional[int]
    desk_index: int
    avatar_color: str


class ToolInfo(BaseModel):
    name: str
    description: str
    risk: str
    requires_approval: bool
    provider_side: bool


class DepartmentStats(BaseModel):
    total_tasks: int = 0
    completed: int = 0
    failed: int = 0
    in_progress: int = 0
    awaiting_approval: int = 0
    success_rate: Optional[float] = None
    avg_duration_sec: Optional[float] = None


class DepartmentOut(ORM):
    id: str
    name: str
    description: str
    color: str
    icon: str
    order: int
    agents: list[AgentOut] = []
    stats: DepartmentStats = DepartmentStats()


class TaskLogOut(ORM):
    id: int
    task_id: int
    actor: str
    event: str
    message: str
    level: str
    created_at: datetime


class ToolCallOut(ORM):
    id: int
    task_id: int
    agent_id: str
    tool_name: str
    arguments: dict[str, Any]
    result: Optional[str]
    status: str
    requires_approval: bool
    created_at: datetime


class ApprovalOut(ORM):
    id: int
    task_id: int
    agent_id: str
    tool_call_id: int
    action_type: str
    summary: str
    details: dict[str, Any]
    status: str
    decision_note: Optional[str]
    created_at: datetime
    decided_at: Optional[datetime]
    root_task_id: Optional[int] = None
    agent_name: Optional[str] = None


class TaskOut(ORM):
    id: int
    title: str
    description: str
    status: str
    priority: str
    department_id: Optional[str]
    agent_id: Optional[str]
    parent_id: Optional[int]
    depth: int
    source: str
    provider: str
    llm_calls: int
    error: Optional[str]
    created_at: datetime
    started_at: Optional[datetime]
    completed_at: Optional[datetime]
    output_preview: Optional[str] = None
    subtask_count: int = 0


class TaskDetail(TaskOut):
    output: Optional[str]
    input: dict[str, Any]
    routing: dict[str, Any]
    subtasks: list["TaskDetailSub"] = []
    logs: list[TaskLogOut] = []
    tool_calls: list[ToolCallOut] = []
    approvals: list[ApprovalOut] = []
    cost: dict[str, Any] = {}


class TaskDetailSub(TaskOut):
    output: Optional[str]
    input: dict[str, Any]


class TaskCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(default="", max_length=8000)
    department_id: Optional[str] = None
    agent_id: Optional[str] = None
    priority: Literal["low", "normal", "high"] = "normal"


class AgentDetail(AgentOut):
    system_prompt: str
    allowed_tools: list[str]
    tools: list[ToolInfo] = []
    permissions: dict[str, Any]
    keywords: list[str]
    department_name: str = ""
    department_color: str = ""
    recent_tasks: list[TaskOut] = []
    recent_tool_calls: list[ToolCallOut] = []
    stats: DepartmentStats = DepartmentStats()


class AgentUpdate(BaseModel):
    is_active: Optional[bool] = None
    system_prompt: Optional[str] = Field(default=None, max_length=8000)
    allowed_tools: Optional[list[str]] = None


class DecisionIn(BaseModel):
    note: Optional[str] = Field(default=None, max_length=1000)


class AutomationBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = ""
    schedule_type: Literal["daily", "weekly", "monthly"]
    hour: int = Field(ge=0, le=23, default=9)
    minute: int = Field(ge=0, le=59, default=0)
    day_of_week: Optional[int] = Field(default=None, ge=0, le=6)
    day_of_month: Optional[int] = Field(default=None, ge=1, le=28)
    task_title: str = Field(min_length=3, max_length=200)
    task_description: str = ""
    department_id: Optional[str] = None
    agent_id: Optional[str] = None
    enabled: bool = True


class AutomationUpdate(BaseModel):
    enabled: Optional[bool] = None
    name: Optional[str] = None
    hour: Optional[int] = Field(default=None, ge=0, le=23)
    minute: Optional[int] = Field(default=None, ge=0, le=59)


class AutomationOut(ORM):
    id: int
    name: str
    description: str
    schedule_type: str
    hour: int
    minute: int
    day_of_week: Optional[int]
    day_of_month: Optional[int]
    task_title: str
    task_description: str
    department_id: Optional[str]
    agent_id: Optional[str]
    enabled: bool
    last_run_at: Optional[datetime]
    created_at: datetime
    next_run_at: Optional[datetime] = None


class AutomationRunOut(ORM):
    id: int
    automation_id: int
    task_id: Optional[int]
    triggered_by: str
    status: str
    message: str
    created_at: datetime
    task_status: Optional[str] = None
    automation_name: Optional[str] = None


class SettingsOut(BaseModel):
    ai_provider: str
    anthropic_model: str
    anthropic_effort: str
    demo_step_delay: float
    daily_budget_usd: float
    monthly_budget_usd: float
    api_key_configured: bool
    available_models: list[str]
    available_efforts: list[str]
    fallback_enabled: bool
    scheduler_running: bool
    security: dict[str, Any]
    tools: list[ToolInfo]


class SettingsUpdate(BaseModel):
    ai_provider: Optional[Literal["mock", "anthropic"]] = None
    anthropic_model: Optional[str] = None
    anthropic_effort: Optional[str] = None
    demo_step_delay: Optional[float] = Field(default=None, ge=0, le=10)
    daily_budget_usd: Optional[float] = Field(default=None, ge=0, le=10000)
    monthly_budget_usd: Optional[float] = Field(default=None, ge=0, le=100000)


TaskDetail.model_rebuild()
