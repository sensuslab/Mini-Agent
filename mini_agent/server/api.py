"""FastAPI server with OpenAI-compatible endpoints."""

import json
import time
import uuid
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from ..agent import Agent
from ..config import Config
from ..llm import LLMClient
from ..tools import get_base_tools
from .auth import get_user_id, verify_api_key
from .session import SessionManager

app = FastAPI(
    title="Mini-Agent API",
    version="0.1.0",
    description="OpenAI-compatible API for Mini-Agent",
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global session manager
session_manager = SessionManager()


# ============================================================================
# Models (OpenAI-compatible)
# ============================================================================


class ChatMessage(BaseModel):
    """Chat message (OpenAI format)."""

    role: str
    content: str
    name: Optional[str] = None


class ToolFunction(BaseModel):
    """Tool function definition."""

    name: str
    description: Optional[str] = None
    parameters: Dict[str, Any]


class Tool(BaseModel):
    """Tool definition (OpenAI format)."""

    type: str = "function"
    function: ToolFunction


class ChatCompletionRequest(BaseModel):
    """Chat completion request (OpenAI format)."""

    model: str
    messages: List[ChatMessage]
    tools: Optional[List[Tool]] = None
    stream: bool = False
    temperature: Optional[float] = 1.0
    max_tokens: Optional[int] = 4096
    user: Optional[str] = None


class ChatCompletionResponse(BaseModel):
    """Chat completion response (OpenAI format)."""

    id: str
    object: str = "chat.completion"
    created: int
    model: str
    choices: List[Dict[str, Any]]
    usage: Dict[str, int]


class ModelInfo(BaseModel):
    """Model information."""

    id: str
    object: str = "model"
    created: int
    owned_by: str


class ModelListResponse(BaseModel):
    """Model list response."""

    object: str = "list"
    data: List[ModelInfo]


# ============================================================================
# Endpoints
# ============================================================================


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok", "version": "0.1.0"}


@app.get("/v1/models", response_model=ModelListResponse)
async def list_models():
    """List available models (OpenAI-compatible)."""
    return ModelListResponse(
        object="list",
        data=[
            ModelInfo(
                id="mini-agent-v1",
                object="model",
                created=1699000000,
                owned_by="mini-agent",
            )
        ],
    )


@app.post("/v1/chat/completions")
async def create_chat_completion(
    request: ChatCompletionRequest,
    authorization: str = Header(None),
):
    """Create chat completion (OpenAI-compatible).

    This endpoint accepts OpenAI-formatted requests and returns
    OpenAI-formatted responses.
    """
    # Verify API key and get user
    user_id = await verify_api_key(authorization)

    # Get or create agent for this user
    # Using request.user as session_id if provided, else "default"
    session_id = request.user or "default"
    agent = await session_manager.get_agent(user_id, session_id)

    # Add user messages to agent
    for msg in request.messages:
        if msg.role == "user":
            agent.add_user_message(msg.content)
        # Note: System messages are already in agent's system_prompt
        # Assistant messages would be for conversation continuation

    # Handle streaming vs non-streaming
    if request.stream:
        # For streaming, we need to modify agent to support it
        # For now, return error indicating streaming not yet supported
        raise HTTPException(
            status_code=501,
            detail="Streaming not yet implemented. Set stream=false for now.",
        )

    # Execute agent
    try:
        result = await agent.run()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent execution failed: {str(e)}")

    # Convert to OpenAI format
    response_id = f"chatcmpl-{uuid.uuid4().hex[:12]}"
    token_count = agent._estimate_tokens()

    return ChatCompletionResponse(
        id=response_id,
        created=int(time.time()),
        model=request.model,
        choices=[
            {
                "index": 0,
                "message": {"role": "assistant", "content": result},
                "finish_reason": "stop",
            }
        ],
        usage={
            "prompt_tokens": token_count,
            "completion_tokens": len(result.split()),  # Rough estimate
            "total_tokens": token_count + len(result.split()),
        },
    )


@app.delete("/v1/sessions/{session_id}")
async def delete_session(
    session_id: str,
    authorization: str = Header(None),
):
    """Delete a user session."""
    user_id = await verify_api_key(authorization)
    await session_manager.cleanup_session(user_id, session_id)
    return {"status": "ok", "message": f"Session {session_id} deleted"}


@app.get("/v1/sessions")
async def list_sessions(
    authorization: str = Header(None),
):
    """List user sessions."""
    user_id = await verify_api_key(authorization)
    sessions = await session_manager.list_sessions(user_id)
    return {"sessions": sessions}


# ============================================================================
# Startup/Shutdown
# ============================================================================


@app.on_event("startup")
async def startup_event():
    """Initialize on startup."""
    print("🚀 Mini-Agent API server starting...")
    print(f"📝 Log directory: {Path.home() / '.mini-agent' / 'log'}")


@app.on_event("shutdown")
async def shutdown_event():
    """Cleanup on shutdown."""
    print("👋 Mini-Agent API server shutting down...")
