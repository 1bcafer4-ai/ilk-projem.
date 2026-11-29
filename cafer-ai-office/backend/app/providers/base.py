"""Değiştirilebilir yapay zekâ sağlayıcısı arayüzü.

Konuşma biçimi olarak Anthropic Messages API içerik blokları (dict) kullanılır; demo (mock)
sağlayıcı da aynı biçimi üretir. Böylece ajan motoru sağlayıcıdan bağımsız kalır.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from ..tools.registry import ToolSpec


class ProviderError(Exception):
    """Sağlayıcı hatası — kullanıcıya gösterilecek Türkçe mesaj taşır."""


@dataclass
class AgentInfo:
    id: str
    name: str
    role: str
    department_id: str
    department_name: str
    keywords: list[str]
    specialty: str = ""


@dataclass
class DepartmentInfo:
    id: str
    name: str
    description: str
    keywords: list[str]
    active_agents: list[AgentInfo]


@dataclass
class Assignment:
    department_id: str
    agent_id: str
    instruction: str


@dataclass
class RoutingDecision:
    assignments: list[Assignment]
    reasoning: str


@dataclass
class ProviderReply:
    content: list[dict[str, Any]]
    stop_reason: str
    usage: dict[str, Any] = field(default_factory=dict)

    @property
    def text(self) -> str:
        return "\n".join(b.get("text", "") for b in self.content if b.get("type") == "text").strip()

    @property
    def tool_uses(self) -> list[dict[str, Any]]:
        return [b for b in self.content if b.get("type") == "tool_use"]


@dataclass
class SubResult:
    agent_name: str
    agent_role: str
    department_name: str
    status: str
    output: str


class LLMProvider(ABC):
    name: str = "base"
    is_demo: bool = False
    step_delay: float = 0.0
    # Ücretli sağlayıcılarda kullanım/bütçe kancaları (services.usage.UsageHooks). Demo'da kullanılmaz.
    hooks: Any = None

    def set_call_context(self, *, task_id: int | None = None, agent_id: str | None = None,
                         department_id: str | None = None) -> None:
        if self.hooks is not None:
            self.hooks.set_context(task_id=task_id, agent_id=agent_id, department_id=department_id)

    @abstractmethod
    def route(self, request: str, departments: list[DepartmentInfo], max_assignments: int) -> RoutingDecision: ...

    @abstractmethod
    def run_agent_turn(
        self, system: str, messages: list[dict[str, Any]], tools: list[ToolSpec], agent: AgentInfo, task_id: int
    ) -> ProviderReply: ...

    @abstractmethod
    def synthesize(self, request: str, results: list[SubResult]) -> str: ...
