"""Session management for multi-user support."""

import asyncio
from pathlib import Path
from typing import Dict, List, Optional

from ..agent import Agent
from ..config import Config
from ..llm import LLMClient
from ..tools import get_base_tools


class SessionManager:
    """Manage agent sessions per user.

    Each user can have multiple sessions (identified by session_id).
    Each session has its own agent instance and workspace.
    """

    def __init__(self):
        """Initialize session manager."""
        self.config = Config.from_yaml()
        self.agents: Dict[str, Agent] = {}
        self.locks: Dict[str, asyncio.Lock] = {}

    async def get_agent(self, user_id: str, session_id: Optional[str] = None) -> Agent:
        """Get or create agent for user/session.

        Args:
            user_id: User identifier
            session_id: Session identifier (optional, defaults to "default")

        Returns:
            Agent instance for this user/session
        """
        session_id = session_id or "default"
        key = f"{user_id}:{session_id}"

        # Create lock if needed
        if key not in self.locks:
            self.locks[key] = asyncio.Lock()

        # Thread-safe agent creation
        async with self.locks[key]:
            if key not in self.agents:
                self.agents[key] = await self._create_agent(user_id, session_id)

            return self.agents[key]

    async def _create_agent(self, user_id: str, session_id: str) -> Agent:
        """Create new agent instance.

        Args:
            user_id: User identifier
            session_id: Session identifier

        Returns:
            Configured Agent instance
        """
        # User-specific workspace (isolated per user/session)
        workspace_dir = (
            Path(self.config.agent.workspace_dir) / user_id / session_id
        )
        workspace_dir.mkdir(parents=True, exist_ok=True)

        # Create LLM client
        llm_client = LLMClient(
            api_key=self.config.llm.api_key,
            api_base=self.config.llm.api_base,
            model=self.config.llm.model,
            retry_config=self.config.llm.retry,
        )

        # Load system prompt
        system_prompt_path = Path(self.config.agent.system_prompt_path)
        if not system_prompt_path.is_absolute():
            # Try to find it relative to config directory
            config_dir = Path(__file__).parent.parent / "config"
            system_prompt_path = config_dir / system_prompt_path

        with open(system_prompt_path) as f:
            system_prompt = f.read()

        # Get tools
        tools = await get_base_tools(self.config, workspace_dir)

        # Create agent
        agent = Agent(
            llm_client=llm_client,
            system_prompt=system_prompt,
            tools=tools,
            max_steps=self.config.agent.max_steps,
            workspace_dir=str(workspace_dir),
        )

        return agent

    async def cleanup_session(
        self, user_id: str, session_id: Optional[str] = None
    ):
        """Clean up agent session.

        Args:
            user_id: User identifier
            session_id: Session identifier
        """
        session_id = session_id or "default"
        key = f"{user_id}:{session_id}"

        if key in self.agents:
            del self.agents[key]

        if key in self.locks:
            del self.locks[key]

    async def list_sessions(self, user_id: str) -> List[str]:
        """List active sessions for user.

        Args:
            user_id: User identifier

        Returns:
            List of session IDs
        """
        prefix = f"{user_id}:"
        return [
            key.replace(prefix, "")
            for key in self.agents.keys()
            if key.startswith(prefix)
        ]

    async def cleanup_all_sessions(self, user_id: str):
        """Clean up all sessions for user.

        Args:
            user_id: User identifier
        """
        prefix = f"{user_id}:"
        keys_to_delete = [key for key in self.agents.keys() if key.startswith(prefix)]

        for key in keys_to_delete:
            del self.agents[key]
            if key in self.locks:
                del self.locks[key]
