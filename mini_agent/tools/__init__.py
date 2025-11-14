"""Tools module."""

from pathlib import Path
from typing import List

from .base import Tool, ToolResult
from .file_tools import ReadTool, WriteTool, EditTool
from .bash_tool import BashTool
from .note_tool import SessionNoteTool, RecallNoteTool
from .skill_loader import SkillLoader
from .skill_tool import GetSkillTool
from .mcp_loader import load_mcp_tools

__all__ = [
    "Tool",
    "ToolResult",
    "ReadTool",
    "WriteTool",
    "EditTool",
    "BashTool",
    "SessionNoteTool",
    "RecallNoteTool",
    "GetSkillTool",
    "SkillLoader",
    "load_mcp_tools",
    "get_base_tools",
]


async def get_base_tools(config, workspace_dir: Path) -> List[Tool]:
    """Get base tools based on configuration.

    Args:
        config: Configuration object
        workspace_dir: Workspace directory path

    Returns:
        List of tool instances
    """
    tools = []

    # File tools
    if config.tools.enable_file_tools:
        tools.extend(
            [
                ReadTool(workspace_dir=workspace_dir),
                WriteTool(workspace_dir=workspace_dir),
                EditTool(workspace_dir=workspace_dir),
            ]
        )

    # Bash tool
    if config.tools.enable_bash:
        tools.append(BashTool(workspace_dir=workspace_dir))

    # Note tools
    if config.tools.enable_note:
        tools.extend([SessionNoteTool(), RecallNoteTool()])

    # Skill tools
    if config.tools.enable_skills:
        skills_dir = Path(config.tools.skills_dir)
        if not skills_dir.is_absolute():
            # Try relative to mini_agent package
            skills_dir = Path(__file__).parent.parent / skills_dir

        if skills_dir.exists():
            skill_loader = SkillLoader(skills_dir=skills_dir)
            tools.append(GetSkillTool(skill_loader=skill_loader))

    # MCP tools
    if config.tools.enable_mcp:
        mcp_config_path = Path(config.tools.mcp_config_path)
        if not mcp_config_path.is_absolute():
            # Try relative to config directory
            config_dir = Path(__file__).parent.parent / "config"
            mcp_config_path = config_dir / mcp_config_path

        if mcp_config_path.exists():
            mcp_tools = await load_mcp_tools(mcp_config_path)
            tools.extend(mcp_tools)

    return tools
