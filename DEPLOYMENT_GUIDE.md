# Mini-Agent Deployment Guide

**Version:** 1.0
**Date:** 2025-11-14
**Target:** Server deployment with OpenAI-compatible API and Web UI integration

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Current Architecture Analysis](#current-architecture-analysis)
3. [OpenAI-Compatible API Design](#openai-compatible-api-design)
4. [Web UI Integration Options](#web-ui-integration-options)
5. [Deployment Architecture](#deployment-architecture)
6. [Multi-Tenancy Design](#multi-tenancy-design)
7. [Implementation Roadmap](#implementation-roadmap)
8. [Security Considerations](#security-considerations)

---

## Executive Summary

### Current State
- **Mini-Agent** is a CLI-only tool with no HTTP server component
- Uses async/await throughout (fully async-ready)
- Anthropic-compatible message format (MiniMax M2)
- Modular tool system with 15+ Claude Skills
- Token-aware context management built-in

### Deployment Goals
1. **OpenAI-compatible REST API** for programmatic access
2. **Web UI** for interactive use (individual & multi-user)
3. **Server deployment** with proper authentication
4. **Multi-tenancy support** for future scaling

### Recommended Approach
- **Phase 1**: FastAPI wrapper for OpenAI-compatible endpoints
- **Phase 2**: Web UI integration (choice of 3 options)
- **Phase 3**: Multi-tenancy with workspace isolation
- **Phase 4**: Production deployment with Docker + monitoring

---

## Current Architecture Analysis

### Core Components

```
┌─────────────────────────────────────────────┐
│         CLI Interface (cli.py)               │
│  - Interactive REPL with prompt_toolkit     │
│  - Command parsing (/help, /history, etc)  │
└─────────────────┬───────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────┐
│         Agent Core (agent.py)                │
│  - Main execution loop (async)              │
│  - Token estimation & context management    │
│  - Message history summarization            │
│  - Tool orchestration                       │
└─────────────────┬───────────────────────────┘
                  │
      ┌───────────┴───────────┐
      ▼                       ▼
┌─────────────┐      ┌─────────────────┐
│ LLM Client  │      │  Tool System    │
│  (llm.py)   │      │  (tools/*.py)   │
│             │      │                 │
│ - MiniMax   │      │ - File Tools    │
│ - Anthropic │      │ - Bash Tool     │
│   format    │      │ - Note Tool     │
│ - Retry     │      │ - Skill Loader  │
│   logic     │      │ - MCP Tools     │
└─────────────┘      └─────────────────┘
```

### Key Strengths for Server Deployment

✅ **Fully async** - Ready for concurrent request handling
✅ **Modular architecture** - Easy to wrap with HTTP layer
✅ **Pydantic models** - Type-safe, ready for API serialization
✅ **Token management** - Built-in context overflow handling
✅ **Tool abstraction** - Clean interface for extensions
✅ **Logging system** - Production-ready request tracking

### Gaps to Address

❌ **No HTTP server** - Need REST API wrapper
❌ **No authentication** - Need user/session management
❌ **No workspace isolation** - Need per-user/session workspaces
❌ **No API key management** - Need secure credential storage
❌ **No rate limiting** - Need quota/throttling
❌ **No streaming support** - Need SSE for real-time responses

---

## OpenAI-Compatible API Design

### Architecture Overview

```
┌──────────────────────────────────────────────────────────┐
│                    FastAPI Server                         │
│                                                            │
│  ┌────────────────────────────────────────────────────┐  │
│  │         OpenAI-Compatible Endpoints                │  │
│  │  POST /v1/chat/completions                         │  │
│  │  POST /v1/chat/completions (streaming)             │  │
│  │  GET  /v1/models                                   │  │
│  └────────────────┬───────────────────────────────────┘  │
│                   │                                        │
│  ┌────────────────▼───────────────────────────────────┐  │
│  │         Authentication Middleware                  │  │
│  │  - API Key validation                              │  │
│  │  - User identification                             │  │
│  │  - Rate limiting                                   │  │
│  └────────────────┬───────────────────────────────────┘  │
│                   │                                        │
│  ┌────────────────▼───────────────────────────────────┐  │
│  │         Session Manager                            │  │
│  │  - Workspace allocation (per-user/session)         │  │
│  │  - Message history persistence                     │  │
│  │  - Agent instance pooling                          │  │
│  └────────────────┬───────────────────────────────────┘  │
│                   │                                        │
│  ┌────────────────▼───────────────────────────────────┐  │
│  │         Agent Wrapper                              │  │
│  │  - Convert OpenAI format ↔ Anthropic format        │  │
│  │  - Execute agent.run()                             │  │
│  │  - Stream responses via SSE                        │  │
│  └────────────────┬───────────────────────────────────┘  │
└───────────────────┼──────────────────────────────────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │   Mini-Agent Core     │
         │   (agent.py)          │
         └──────────────────────┘
```

### OpenAI API Format Mapping

#### Request Format (OpenAI → Mini-Agent)

**OpenAI `/v1/chat/completions` request:**
```json
{
  "model": "mini-agent-v1",
  "messages": [
    {"role": "system", "content": "You are a helpful assistant."},
    {"role": "user", "content": "Hello!"}
  ],
  "tools": [
    {
      "type": "function",
      "function": {
        "name": "read_file",
        "description": "Read file contents",
        "parameters": {...}
      }
    }
  ],
  "stream": false,
  "temperature": 1.0,
  "max_tokens": 4096
}
```

**Maps to Mini-Agent:**
```python
# Messages already in compatible format!
messages = [Message(**msg) for msg in request["messages"]]

# Tools already in compatible format
tools = request.get("tools", [])

# Execute agent
agent = Agent(llm_client, system_prompt, tools)
for msg in messages[1:]:  # Skip system message
    agent.add_user_message(msg.content)
result = await agent.run()
```

#### Response Format (Mini-Agent → OpenAI)

**Mini-Agent output:**
```python
LLMResponse(
    content="Here's the result...",
    thinking="First I'll analyze...",  # Extended thinking
    tool_calls=[...],
    finish_reason="stop"
)
```

**Converts to OpenAI format:**
```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1699000000,
  "model": "mini-agent-v1",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Here's the result...",
        "tool_calls": null
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 20,
    "completion_tokens": 50,
    "total_tokens": 70
  }
}
```

### Implementation Example

**File: `mini_agent/server/api.py`**

```python
"""FastAPI server with OpenAI-compatible endpoints."""

from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import time
import uuid
import json

from ..agent import Agent
from ..llm import LLMClient, Message
from ..config import Config
from .auth import verify_api_key, get_user_id
from .session import SessionManager

app = FastAPI(title="Mini-Agent API", version="0.1.0")

# ============================================================================
# Models
# ============================================================================

class ChatMessage(BaseModel):
    role: str
    content: str
    name: Optional[str] = None

class ToolFunction(BaseModel):
    name: str
    description: Optional[str] = None
    parameters: Dict[str, Any]

class Tool(BaseModel):
    type: str = "function"
    function: ToolFunction

class ChatCompletionRequest(BaseModel):
    model: str
    messages: List[ChatMessage]
    tools: Optional[List[Tool]] = None
    stream: bool = False
    temperature: Optional[float] = 1.0
    max_tokens: Optional[int] = 4096
    user: Optional[str] = None  # For user tracking

class ChatCompletionResponse(BaseModel):
    id: str
    object: str = "chat.completion"
    created: int
    model: str
    choices: List[Dict[str, Any]]
    usage: Dict[str, int]

# ============================================================================
# Dependencies
# ============================================================================

session_manager = SessionManager()

async def get_agent(
    user_id: str = Depends(get_user_id),
    session_id: Optional[str] = None
) -> Agent:
    """Get or create agent instance for user/session."""
    return await session_manager.get_agent(user_id, session_id)

# ============================================================================
# Endpoints
# ============================================================================

@app.post("/v1/chat/completions")
async def create_chat_completion(
    request: ChatCompletionRequest,
    authorization: str = Header(None),
    agent: Agent = Depends(get_agent)
) -> ChatCompletionResponse:
    """OpenAI-compatible chat completion endpoint."""

    # Verify API key
    user_id = await verify_api_key(authorization)

    # Convert messages to Mini-Agent format
    for msg in request.messages:
        if msg.role == "user":
            agent.add_user_message(msg.content)

    # Execute agent (streaming handled separately)
    if request.stream:
        return StreamingResponse(
            stream_agent_response(agent, request),
            media_type="text/event-stream"
        )

    # Non-streaming response
    result = await agent.run()

    # Convert to OpenAI format
    response_id = f"chatcmpl-{uuid.uuid4().hex[:12]}"
    return ChatCompletionResponse(
        id=response_id,
        created=int(time.time()),
        model=request.model,
        choices=[{
            "index": 0,
            "message": {
                "role": "assistant",
                "content": result
            },
            "finish_reason": "stop"
        }],
        usage={
            "prompt_tokens": agent._estimate_tokens(),
            "completion_tokens": 0,  # TODO: Estimate from result
            "total_tokens": agent._estimate_tokens()
        }
    )

async def stream_agent_response(agent: Agent, request: ChatCompletionRequest):
    """Stream agent responses in OpenAI SSE format."""
    response_id = f"chatcmpl-{uuid.uuid4().hex[:12]}"

    # We need to modify agent.run() to support streaming
    # For now, this is a placeholder showing the expected format
    async for chunk in agent.run_streaming():
        data = {
            "id": response_id,
            "object": "chat.completion.chunk",
            "created": int(time.time()),
            "model": request.model,
            "choices": [{
                "index": 0,
                "delta": {"content": chunk},
                "finish_reason": None
            }]
        }
        yield f"data: {json.dumps(data)}\n\n"

    # Final chunk
    yield f"data: [DONE]\n\n"

@app.get("/v1/models")
async def list_models():
    """List available models (OpenAI-compatible)."""
    return {
        "object": "list",
        "data": [
            {
                "id": "mini-agent-v1",
                "object": "model",
                "created": 1699000000,
                "owned_by": "mini-agent"
            }
        ]
    }

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok"}
```

**File: `mini_agent/server/auth.py`**

```python
"""Authentication middleware."""

from fastapi import HTTPException, Header
from typing import Optional
import secrets

# In production, use database
API_KEYS = {
    "sk-mini-agent-test123": "user_001",
}

async def verify_api_key(authorization: Optional[str] = Header(None)) -> str:
    """Verify API key and return user ID."""
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing API key")

    # Extract key from "Bearer sk-..."
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization format")

    api_key = authorization.replace("Bearer ", "")

    if api_key not in API_KEYS:
        raise HTTPException(status_code=401, detail="Invalid API key")

    return API_KEYS[api_key]

async def get_user_id(authorization: str = Header(None)) -> str:
    """Extract user ID from authorization header."""
    return await verify_api_key(authorization)

def generate_api_key() -> str:
    """Generate new API key."""
    return f"sk-mini-agent-{secrets.token_urlsafe(32)}"
```

**File: `mini_agent/server/session.py`**

```python
"""Session management for multi-user support."""

from pathlib import Path
from typing import Dict, Optional
import asyncio

from ..agent import Agent
from ..llm import LLMClient
from ..config import Config
from ..tools import get_base_tools

class SessionManager:
    """Manage agent sessions per user."""

    def __init__(self):
        self.config = Config.from_yaml()
        self.agents: Dict[str, Agent] = {}
        self.locks: Dict[str, asyncio.Lock] = {}

    async def get_agent(self, user_id: str, session_id: Optional[str] = None) -> Agent:
        """Get or create agent for user/session."""
        key = f"{user_id}:{session_id or 'default'}"

        if key not in self.locks:
            self.locks[key] = asyncio.Lock()

        async with self.locks[key]:
            if key not in self.agents:
                self.agents[key] = await self._create_agent(user_id, session_id)

            return self.agents[key]

    async def _create_agent(self, user_id: str, session_id: Optional[str]) -> Agent:
        """Create new agent instance."""
        # User-specific workspace
        workspace_dir = Path(self.config.agent.workspace_dir) / user_id / (session_id or "default")
        workspace_dir.mkdir(parents=True, exist_ok=True)

        # Create LLM client
        llm_client = LLMClient(
            api_key=self.config.llm.api_key,
            api_base=self.config.llm.api_base,
            model=self.config.llm.model,
            retry_config=self.config.llm.retry
        )

        # Load system prompt
        with open(self.config.agent.system_prompt_path) as f:
            system_prompt = f.read()

        # Get tools
        tools = await get_base_tools(self.config, workspace_dir)

        return Agent(
            llm_client=llm_client,
            system_prompt=system_prompt,
            tools=tools,
            max_steps=self.config.agent.max_steps,
            workspace_dir=str(workspace_dir)
        )

    async def cleanup_session(self, user_id: str, session_id: Optional[str] = None):
        """Clean up agent session."""
        key = f"{user_id}:{session_id or 'default'}"
        if key in self.agents:
            del self.agents[key]
```

### Running the Server

**File: `mini_agent/server/__main__.py`**

```python
"""Run the API server."""

import uvicorn

if __name__ == "__main__":
    uvicorn.run(
        "mini_agent.server.api:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
```

**Command:**
```bash
python -m mini_agent.server
# or
uvicorn mini_agent.server.api:app --host 0.0.0.0 --port 8000
```

### Client Usage Example

```python
import openai

# Configure to use Mini-Agent server
openai.api_base = "http://localhost:8000/v1"
openai.api_key = "sk-mini-agent-test123"

response = openai.ChatCompletion.create(
    model="mini-agent-v1",
    messages=[
        {"role": "system", "content": "You are a helpful assistant."},
        {"role": "user", "content": "List files in my workspace"}
    ]
)

print(response.choices[0].message.content)
```

---

## Web UI Integration Options

### Option 1: Open WebUI (Recommended)

**Overview:** OpenAI-compatible web interface with excellent UX

**Pros:**
- ✅ Full OpenAI API compatibility (works out of the box)
- ✅ Beautiful, modern UI with chat interface
- ✅ Multi-user support built-in
- ✅ Document upload, image generation support
- ✅ Model switching, conversation history
- ✅ Active development & community

**Cons:**
- ❌ Additional service to deploy
- ❌ Requires separate authentication system

**Architecture:**
```
┌─────────────┐      ┌──────────────┐      ┌─────────────┐
│  Browser    │─────▶│  Open WebUI  │─────▶│ Mini-Agent  │
│  (User)     │◀─────│  (Port 3000) │◀─────│  API Server │
└─────────────┘      └──────────────┘      │ (Port 8000) │
                                             └─────────────┘
```

**Setup:**
```bash
# Deploy Open WebUI with Docker
docker run -d \
  -p 3000:8080 \
  -e OPENAI_API_BASE=http://mini-agent-api:8000/v1 \
  -e OPENAI_API_KEY=sk-mini-agent-test123 \
  -v open-webui:/app/backend/data \
  --name open-webui \
  ghcr.io/open-webui/open-webui:main
```

**Configuration:**
1. Access http://localhost:3000
2. Sign up (first user becomes admin)
3. Settings → Connections → OpenAI API
   - API Base URL: `http://mini-agent-api:8000/v1`
   - API Key: `sk-mini-agent-test123`
4. Select `mini-agent-v1` model

### Option 2: LibreChat

**Overview:** Enterprise-grade multi-model chat platform

**Pros:**
- ✅ Supports multiple providers (OpenAI, Anthropic, etc.)
- ✅ Advanced features (RAG, plugins, presets)
- ✅ Multi-tenancy with role-based access control
- ✅ Conversation branching, message editing

**Cons:**
- ❌ More complex setup (MongoDB required)
- ❌ Heavier resource usage

**Setup:**
```yaml
# docker-compose.yml for LibreChat
version: "3.8"
services:
  librechat:
    image: ghcr.io/danny-avila/librechat:latest
    ports:
      - "3000:3000"
    environment:
      - OPENAI_API_KEY=sk-mini-agent-test123
      - OPENAI_REVERSE_PROXY=http://mini-agent-api:8000/v1
    depends_on:
      - mongodb

  mongodb:
    image: mongo:6
    volumes:
      - mongodb:/data/db
```

### Option 3: Custom React Frontend

**Overview:** Build custom UI tailored to Mini-Agent features

**Pros:**
- ✅ Full control over UX/UI
- ✅ Expose Mini-Agent-specific features (skills, tools)
- ✅ Lightweight (no unnecessary features)
- ✅ Can integrate tool execution visualizations

**Cons:**
- ❌ Requires frontend development effort
- ❌ Need to build authentication, user management

**Tech Stack:**
- React + TypeScript
- TailwindCSS (matches Mini-Agent's artifacts-builder skill)
- React Query for API calls
- Zustand for state management

**Key Features to Build:**
1. Chat interface with message history
2. Tool execution visualization
3. File/workspace browser
4. Skill selector
5. Settings panel (model, max steps, etc.)

**Example Component:**
```tsx
// components/ChatInterface.tsx
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export function ChatInterface() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');

  const sendMessage = useMutation({
    mutationFn: async (content: string) => {
      const res = await fetch('/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('apiKey')}`
        },
        body: JSON.stringify({
          model: 'mini-agent-v1',
          messages: [...messages, { role: 'user', content }]
        })
      });
      return res.json();
    },
    onSuccess: (data) => {
      setMessages([
        ...messages,
        { role: 'user', content: input },
        { role: 'assistant', content: data.choices[0].message.content }
      ]);
      setInput('');
    }
  });

  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map((msg, i) => (
          <div key={i} className={`mb-4 ${msg.role === 'user' ? 'text-right' : ''}`}>
            <div className={`inline-block p-3 rounded-lg ${
              msg.role === 'user' ? 'bg-blue-500 text-white' : 'bg-gray-200'
            }`}>
              {msg.content}
            </div>
          </div>
        ))}
      </div>
      <div className="border-t p-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage.mutate(input)}
          className="w-full p-2 border rounded"
          placeholder="Type a message..."
        />
      </div>
    </div>
  );
}
```

### Recommendation

**For Individual Use (Phase 1):**
→ **Open WebUI** - Fastest path to production, excellent UX

**For Multi-Tenancy (Phase 3):**
→ **LibreChat** - Better RBAC and enterprise features

**For Custom Features:**
→ **Custom React Frontend** - Full control, can showcase Mini-Agent's unique capabilities

---

## Deployment Architecture

### Development Setup

```
┌─────────────────────────────────────────────────────────┐
│              Development Machine                         │
│                                                           │
│  ┌─────────────────┐        ┌───────────────────┐       │
│  │  Mini-Agent API │        │   Open WebUI      │       │
│  │  (Port 8000)    │◀───────│   (Port 3000)     │       │
│  └─────────────────┘        └───────────────────┘       │
│          │                                                │
│          │                                                │
│          ▼                                                │
│  ┌─────────────────┐                                     │
│  │  MiniMax API    │                                     │
│  │  (External)     │                                     │
│  └─────────────────┘                                     │
└─────────────────────────────────────────────────────────┘
```

**Start Command:**
```bash
# Terminal 1: Start Mini-Agent API
cd /home/user/Mini-Agent
python -m mini_agent.server

# Terminal 2: Start Open WebUI
docker run -d -p 3000:8080 \
  -e OPENAI_API_BASE=http://host.docker.internal:8000/v1 \
  -e OPENAI_API_KEY=sk-mini-agent-test123 \
  ghcr.io/open-webui/open-webui:main
```

### Production Deployment (Docker Compose)

**File: `docker-compose.yml`**

```yaml
version: "3.8"

services:
  # Mini-Agent API Server
  mini-agent-api:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    environment:
      - MINIMAX_API_KEY=${MINIMAX_API_KEY}
      - MINIMAX_API_BASE=https://api.minimax.io/anthropic
    volumes:
      - ./workspace:/app/workspace
      - ./logs:/root/.mini-agent/log
      - ./config:/app/mini_agent/config
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  # Open WebUI (Web Interface)
  webui:
    image: ghcr.io/open-webui/open-webui:main
    ports:
      - "3000:8080"
    environment:
      - OPENAI_API_BASE=http://mini-agent-api:8000/v1
      - OPENAI_API_KEY=${MINI_AGENT_API_KEY}
      - WEBUI_SECRET_KEY=${WEBUI_SECRET_KEY}
    volumes:
      - open-webui-data:/app/backend/data
    depends_on:
      mini-agent-api:
        condition: service_healthy
    restart: unless-stopped

  # Nginx Reverse Proxy (Optional)
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - mini-agent-api
      - webui
    restart: unless-stopped

volumes:
  open-webui-data:
```

**File: `Dockerfile`**

```dockerfile
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    git \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy project files
COPY pyproject.toml .
COPY mini_agent/ mini_agent/

# Install Python dependencies
RUN pip install --no-cache-dir -e .

# Install additional server dependencies
RUN pip install --no-cache-dir \
    fastapi \
    uvicorn[standard] \
    python-multipart

# Expose API port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:8000/health || exit 1

# Run server
CMD ["uvicorn", "mini_agent.server.api:app", "--host", "0.0.0.0", "--port", "8000"]
```

**File: `nginx.conf`**

```nginx
events {
    worker_connections 1024;
}

http {
    upstream mini_agent_api {
        server mini-agent-api:8000;
    }

    upstream webui {
        server webui:8080;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=ui_limit:10m rate=30r/s;

    server {
        listen 80;
        server_name your-domain.com;

        # Redirect to HTTPS
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name your-domain.com;

        ssl_certificate /etc/nginx/ssl/cert.pem;
        ssl_certificate_key /etc/nginx/ssl/key.pem;

        # API endpoints
        location /v1/ {
            limit_req zone=api_limit burst=20 nodelay;
            proxy_pass http://mini_agent_api;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;

            # Timeouts for long-running agent tasks
            proxy_read_timeout 300s;
            proxy_connect_timeout 75s;
        }

        # Web UI
        location / {
            limit_req zone=ui_limit burst=50 nodelay;
            proxy_pass http://webui;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;

            # WebSocket support (for real-time updates)
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
        }

        # Health checks (no rate limit)
        location /health {
            proxy_pass http://mini_agent_api/health;
        }
    }
}
```

**Deployment Steps:**

```bash
# 1. Clone repository
git clone <your-repo> mini-agent-deploy
cd mini-agent-deploy

# 2. Configure environment
cat > .env << EOF
MINIMAX_API_KEY=your_minimax_key_here
MINI_AGENT_API_KEY=sk-mini-agent-$(openssl rand -hex 16)
WEBUI_SECRET_KEY=$(openssl rand -hex 32)
EOF

# 3. Build and start services
docker-compose up -d

# 4. Check logs
docker-compose logs -f

# 5. Access
# - Web UI: https://your-domain.com
# - API: https://your-domain.com/v1/chat/completions
```

### Cloud Deployment Options

#### 1. AWS (EC2 + RDS)

```
┌─────────────────────────────────────────────────────┐
│                    VPC                               │
│                                                       │
│  ┌─────────────────────────────────────────────┐   │
│  │          Application Load Balancer           │   │
│  │              (HTTPS/SSL)                     │   │
│  └──────────────────┬──────────────────────────┘   │
│                     │                               │
│  ┌──────────────────┴──────────────────────────┐   │
│  │                                               │   │
│  │  ┌─────────────┐        ┌─────────────┐     │   │
│  │  │   EC2 #1    │        │   EC2 #2    │     │   │
│  │  │ (Mini-Agent)│        │ (Mini-Agent)│     │   │
│  │  └─────────────┘        └─────────────┘     │   │
│  │         │                       │            │   │
│  └─────────┼───────────────────────┼────────────┘   │
│            │                       │                │
│  ┌─────────▼───────────────────────▼────────────┐   │
│  │         RDS PostgreSQL (User DB)             │   │
│  │         EFS (Shared Workspaces)              │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

**Infrastructure as Code (Terraform):**
```hcl
# main.tf
resource "aws_ecs_cluster" "mini_agent" {
  name = "mini-agent-cluster"
}

resource "aws_ecs_task_definition" "mini_agent_api" {
  family                   = "mini-agent-api"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "1024"
  memory                   = "2048"

  container_definitions = jsonencode([{
    name      = "mini-agent-api"
    image     = "your-ecr-repo/mini-agent:latest"
    essential = true
    portMappings = [{
      containerPort = 8000
      protocol      = "tcp"
    }]
    environment = [
      { name = "MINIMAX_API_KEY", value = var.minimax_api_key }
    ]
  }])
}

resource "aws_lb" "mini_agent" {
  name               = "mini-agent-alb"
  internal           = false
  load_balancer_type = "application"
  subnets            = var.public_subnet_ids
}
```

#### 2. Google Cloud (Cloud Run)

```bash
# Build container
gcloud builds submit --tag gcr.io/your-project/mini-agent

# Deploy to Cloud Run
gcloud run deploy mini-agent-api \
  --image gcr.io/your-project/mini-agent \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars MINIMAX_API_KEY=${MINIMAX_API_KEY} \
  --memory 2Gi \
  --timeout 300s \
  --concurrency 10
```

#### 3. DigitalOcean (App Platform)

```yaml
# .do/app.yaml
name: mini-agent
services:
  - name: api
    github:
      repo: your-username/mini-agent
      branch: main
    dockerfile_path: Dockerfile
    http_port: 8000
    instance_count: 2
    instance_size_slug: professional-s
    envs:
      - key: MINIMAX_API_KEY
        value: ${MINIMAX_API_KEY}
        type: SECRET
    health_check:
      http_path: /health
```

---

## Multi-Tenancy Design

### Architecture

```
┌────────────────────────────────────────────────────────┐
│                   Request Flow                          │
└────────────────────────────────────────────────────────┘

User Request
    │
    ▼
┌─────────────────────┐
│  API Gateway        │  ← API Key: sk-mini-agent-user123
│  (Auth Middleware)  │
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Tenant Resolver    │  → Identifies: user_id = "user123"
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│ Workspace Allocator │  → /workspace/user123/session_abc
└──────────┬──────────┘
           │
           ▼
┌─────────────────────┐
│  Agent Instance     │  ← Isolated agent with user workspace
│  (User-specific)    │
└─────────────────────┘
```

### Key Components

#### 1. User Management

**Database Schema (PostgreSQL):**

```sql
-- users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    api_key VARCHAR(64) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'free',  -- free, pro, enterprise
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- sessions table
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_name VARCHAR(255),
    workspace_path VARCHAR(512) NOT NULL,
    message_count INT DEFAULT 0,
    last_activity TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW()
);

-- usage_tracking table (for rate limiting/billing)
CREATE TABLE usage_tracking (
    id SERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    requests INT DEFAULT 0,
    tokens INT DEFAULT 0,
    tool_executions INT DEFAULT 0,
    UNIQUE(user_id, date)
);

-- api_keys table (for key rotation)
CREATE TABLE api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    key_hash VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255),
    permissions JSONB DEFAULT '{}',
    last_used TIMESTAMP,
    expires_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### 2. Workspace Isolation

**Directory Structure:**
```
/workspace/
├── user_001/
│   ├── session_default/
│   │   ├── files/
│   │   ├── outputs/
│   │   └── .session_state
│   └── session_project_a/
│       └── ...
├── user_002/
│   └── ...
└── shared/  (optional for team workspaces)
```

**Implementation:**

```python
# mini_agent/server/workspace.py
from pathlib import Path
from typing import Optional
import json
import uuid

class WorkspaceManager:
    """Manage per-user workspaces with isolation."""

    def __init__(self, base_dir: str = "/workspace"):
        self.base_dir = Path(base_dir)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def get_workspace(self, user_id: str, session_id: Optional[str] = None) -> Path:
        """Get workspace path for user/session with proper isolation."""
        session = session_id or "default"
        workspace_path = self.base_dir / user_id / session

        # Create with restricted permissions (owner only)
        workspace_path.mkdir(parents=True, exist_ok=True, mode=0o700)

        # Create subdirectories
        (workspace_path / "files").mkdir(exist_ok=True)
        (workspace_path / "outputs").mkdir(exist_ok=True)

        return workspace_path

    def save_session_state(self, user_id: str, session_id: str, messages: list):
        """Persist session state."""
        workspace = self.get_workspace(user_id, session_id)
        state_file = workspace / ".session_state"

        with open(state_file, "w") as f:
            json.dump({
                "messages": [msg.dict() for msg in messages],
                "last_updated": datetime.now().isoformat()
            }, f)

    def load_session_state(self, user_id: str, session_id: str) -> Optional[list]:
        """Load session state."""
        workspace = self.get_workspace(user_id, session_id)
        state_file = workspace / ".session_state"

        if not state_file.exists():
            return None

        with open(state_file) as f:
            data = json.load(f)
            return [Message(**msg) for msg in data["messages"]]

    def get_workspace_quota(self, user_id: str) -> dict:
        """Get workspace usage statistics."""
        user_dir = self.base_dir / user_id
        if not user_dir.exists():
            return {"size": 0, "files": 0}

        total_size = sum(f.stat().st_size for f in user_dir.rglob("*") if f.is_file())
        file_count = sum(1 for _ in user_dir.rglob("*") if _.is_file())

        return {
            "size": total_size,
            "files": file_count,
            "size_mb": total_size / (1024 * 1024)
        }
```

#### 3. Rate Limiting & Quotas

```python
# mini_agent/server/rate_limit.py
from fastapi import HTTPException, Request
from datetime import datetime, timedelta
from typing import Dict
import asyncio

class RateLimiter:
    """Rate limiting for multi-tenant API."""

    # Rate limits by plan
    LIMITS = {
        "free": {
            "requests_per_hour": 60,
            "tokens_per_day": 100_000,
            "concurrent_requests": 1
        },
        "pro": {
            "requests_per_hour": 600,
            "tokens_per_day": 1_000_000,
            "concurrent_requests": 5
        },
        "enterprise": {
            "requests_per_hour": 6000,
            "tokens_per_day": 10_000_000,
            "concurrent_requests": 20
        }
    }

    def __init__(self, db):
        self.db = db
        self.request_counts: Dict[str, list] = {}
        self.active_requests: Dict[str, int] = {}
        self.locks: Dict[str, asyncio.Lock] = {}

    async def check_rate_limit(self, user_id: str, plan: str) -> bool:
        """Check if user is within rate limits."""
        if user_id not in self.locks:
            self.locks[user_id] = asyncio.Lock()

        async with self.locks[user_id]:
            now = datetime.now()

            # Check concurrent requests
            active = self.active_requests.get(user_id, 0)
            if active >= self.LIMITS[plan]["concurrent_requests"]:
                raise HTTPException(
                    status_code=429,
                    detail=f"Too many concurrent requests (limit: {self.LIMITS[plan]['concurrent_requests']})"
                )

            # Check hourly request limit
            if user_id not in self.request_counts:
                self.request_counts[user_id] = []

            # Remove old requests (older than 1 hour)
            cutoff = now - timedelta(hours=1)
            self.request_counts[user_id] = [
                ts for ts in self.request_counts[user_id] if ts > cutoff
            ]

            if len(self.request_counts[user_id]) >= self.LIMITS[plan]["requests_per_hour"]:
                raise HTTPException(
                    status_code=429,
                    detail=f"Hourly request limit exceeded (limit: {self.LIMITS[plan]['requests_per_hour']})"
                )

            # Check daily token limit (from database)
            today_usage = await self.db.get_usage(user_id, now.date())
            if today_usage["tokens"] >= self.LIMITS[plan]["tokens_per_day"]:
                raise HTTPException(
                    status_code=429,
                    detail=f"Daily token limit exceeded (limit: {self.LIMITS[plan]['tokens_per_day']})"
                )

            # Update counters
            self.request_counts[user_id].append(now)
            self.active_requests[user_id] = self.active_requests.get(user_id, 0) + 1

            return True

    async def release(self, user_id: str):
        """Release concurrent request slot."""
        if user_id in self.active_requests:
            self.active_requests[user_id] -= 1
```

#### 4. Enhanced Authentication

```python
# mini_agent/server/auth_advanced.py
from fastapi import Depends, HTTPException, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from datetime import datetime, timedelta
from typing import Optional

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

SECRET_KEY = "your-secret-key-here"  # Use environment variable
ALGORITHM = "HS256"

class AuthManager:
    """Advanced authentication with JWT and API keys."""

    def __init__(self, db):
        self.db = db

    def hash_password(self, password: str) -> str:
        """Hash password."""
        return pwd_context.hash(password)

    def verify_password(self, plain: str, hashed: str) -> bool:
        """Verify password."""
        return pwd_context.verify(plain, hashed)

    async def create_user(self, username: str, email: str, password: str) -> dict:
        """Create new user."""
        # Check if exists
        existing = await self.db.get_user_by_email(email)
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")

        # Create user
        user_id = str(uuid.uuid4())
        api_key = f"sk-mini-agent-{secrets.token_urlsafe(32)}"

        await self.db.create_user({
            "id": user_id,
            "username": username,
            "email": email,
            "password_hash": self.hash_password(password),
            "api_key": api_key,
            "plan": "free"
        })

        return {
            "user_id": user_id,
            "api_key": api_key
        }

    def create_access_token(self, user_id: str, expires_delta: Optional[timedelta] = None) -> str:
        """Create JWT access token."""
        to_encode = {"sub": user_id}

        if expires_delta:
            expire = datetime.utcnow() + expires_delta
        else:
            expire = datetime.utcnow() + timedelta(hours=24)

        to_encode.update({"exp": expire})
        return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

    async def verify_api_key(self, api_key: str) -> dict:
        """Verify API key and return user info."""
        user = await self.db.get_user_by_api_key(api_key)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid API key")

        # Update last used
        await self.db.update_api_key_usage(api_key)

        return user

    async def verify_jwt(self, token: str) -> dict:
        """Verify JWT token."""
        try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            user_id = payload.get("sub")
            if not user_id:
                raise HTTPException(status_code=401, detail="Invalid token")

            user = await self.db.get_user_by_id(user_id)
            if not user:
                raise HTTPException(status_code=401, detail="User not found")

            return user

        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid token")

# Dependency for FastAPI endpoints
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    auth: AuthManager = Depends()
) -> dict:
    """Get current user from Bearer token (JWT or API key)."""
    token = credentials.credentials

    # Try API key first
    if token.startswith("sk-mini-agent-"):
        return await auth.verify_api_key(token)

    # Try JWT
    return await auth.verify_jwt(token)
```

### Multi-Tenancy Checklist

✅ **Workspace Isolation**
- Per-user directories with restricted permissions
- Session-based workspace subdivision
- Quota enforcement (disk space, file count)

✅ **Resource Isolation**
- Separate agent instances per user/session
- Message history isolation
- Tool execution sandboxing

✅ **Rate Limiting**
- Per-plan request limits (hourly, daily)
- Concurrent request limits
- Token usage tracking

✅ **Authentication & Authorization**
- API key authentication
- JWT token support
- Role-based access control (RBAC)

✅ **Data Privacy**
- No cross-user data access
- Encrypted API keys in database
- Audit logging for compliance

✅ **Billing Integration**
- Usage tracking (requests, tokens, tool calls)
- Plan-based quotas
- Ready for Stripe/payment integration

---

## Implementation Roadmap

### Phase 1: OpenAI-Compatible API (Week 1-2)

**Goals:**
- ✅ FastAPI wrapper with `/v1/chat/completions` endpoint
- ✅ Basic authentication (API keys)
- ✅ Single-user support

**Tasks:**
1. Create `mini_agent/server/` module structure
2. Implement `api.py` with OpenAI-compatible endpoints
3. Add basic auth middleware
4. Test with OpenAI Python client
5. Deploy to development server

**Deliverables:**
- Working API server
- Postman/curl examples
- Basic documentation

### Phase 2: Web UI Integration (Week 3)

**Goals:**
- ✅ Deploy Open WebUI
- ✅ Connect to Mini-Agent API
- ✅ User registration/login

**Tasks:**
1. Set up Docker Compose with Open WebUI
2. Configure Open WebUI to use Mini-Agent API
3. Test full chat workflow
4. Add custom branding (optional)

**Deliverables:**
- Docker Compose setup
- Working web interface
- User guide

### Phase 3: Multi-Tenancy (Week 4-5)

**Goals:**
- ✅ User database (PostgreSQL)
- ✅ Workspace isolation
- ✅ Rate limiting by plan

**Tasks:**
1. Set up PostgreSQL database
2. Implement user management system
3. Add workspace manager with per-user isolation
4. Implement rate limiter
5. Add usage tracking for billing

**Deliverables:**
- Multi-user API
- Admin dashboard (basic)
- Billing-ready usage metrics

### Phase 4: Production Deployment (Week 6)

**Goals:**
- ✅ Production-ready deployment
- ✅ Monitoring & logging
- ✅ SSL/HTTPS
- ✅ Backups

**Tasks:**
1. Set up cloud infrastructure (AWS/GCP/DO)
2. Configure Nginx reverse proxy
3. Add SSL certificates (Let's Encrypt)
4. Set up monitoring (Prometheus + Grafana)
5. Configure automated backups

**Deliverables:**
- Production deployment
- Monitoring dashboards
- Backup/restore procedures
- Runbook for operations

### Phase 5: Advanced Features (Week 7+)

**Goals:**
- ✅ Streaming responses (SSE)
- ✅ Webhook integrations
- ✅ Advanced analytics

**Optional Enhancements:**
- Custom tool marketplace
- Team workspaces
- Conversation sharing
- Mobile app (React Native)
- Desktop app (Electron)

---

## Security Considerations

### 1. API Security

**Threats:**
- Unauthorized access
- API key leakage
- DDoS attacks

**Mitigations:**
- ✅ HTTPS only (TLS 1.3)
- ✅ API key rotation support
- ✅ Rate limiting (per-user, per-IP)
- ✅ Request validation (Pydantic)
- ✅ CORS configuration

### 2. Workspace Security

**Threats:**
- Path traversal attacks
- Cross-user data access
- Malicious file uploads

**Mitigations:**
- ✅ Strict path validation (no `../` escapes)
- ✅ Workspace chroot/jail
- ✅ File type validation
- ✅ Size limits (per-file, per-workspace)
- ✅ Antivirus scanning (optional)

### 3. Tool Execution Security

**Threats:**
- Command injection (BashTool)
- Arbitrary code execution
- Resource exhaustion

**Mitigations:**
- ✅ Sandboxed execution (Docker, gVisor)
- ✅ Whitelist allowed commands
- ✅ Timeout enforcement
- ✅ Resource limits (CPU, memory, disk I/O)
- ✅ Network isolation (no outbound by default)

**Example: Sandboxed BashTool**

```python
# mini_agent/tools/bash_tool_secure.py
import docker
from typing import Dict, Any

class SecureBashTool(Tool):
    """Execute bash commands in isolated Docker container."""

    name = "bash"
    description = "Execute bash commands (sandboxed)"

    def __init__(self, workspace_dir: Path):
        self.workspace_dir = workspace_dir
        self.client = docker.from_env()

    async def execute(self, command: str) -> ToolResult:
        """Run command in disposable container."""
        try:
            # Create container with restrictions
            container = self.client.containers.run(
                image="python:3.11-slim",
                command=["bash", "-c", command],
                volumes={
                    str(self.workspace_dir): {
                        "bind": "/workspace",
                        "mode": "rw"
                    }
                },
                working_dir="/workspace",
                network_disabled=True,  # No network access
                mem_limit="512m",
                cpu_quota=50000,  # 50% of one CPU
                remove=True,
                detach=False,
                stdout=True,
                stderr=True
            )

            output = container.decode("utf-8")
            return ToolResult(success=True, content=output)

        except docker.errors.ContainerError as e:
            return ToolResult(
                success=False,
                error=f"Command failed: {e.stderr.decode('utf-8')}"
            )
```

### 4. Data Privacy (GDPR/CCPA)

**Requirements:**
- User data deletion
- Data export
- Audit logging
- Consent management

**Implementation:**

```python
# mini_agent/server/privacy.py
class PrivacyManager:
    """Handle GDPR/CCPA compliance."""

    async def export_user_data(self, user_id: str) -> dict:
        """Export all user data."""
        user = await db.get_user(user_id)
        sessions = await db.get_sessions(user_id)
        usage = await db.get_usage_history(user_id)

        return {
            "user": user,
            "sessions": sessions,
            "usage": usage,
            "workspace_files": self._list_workspace_files(user_id)
        }

    async def delete_user_data(self, user_id: str):
        """Permanently delete all user data."""
        # Delete from database
        await db.delete_user(user_id)
        await db.delete_sessions(user_id)
        await db.delete_usage(user_id)

        # Delete workspace
        user_workspace = Path("/workspace") / user_id
        shutil.rmtree(user_workspace, ignore_errors=True)

        # Log deletion (audit trail)
        await audit_log.log("user_deletion", {"user_id": user_id})
```

### 5. LLM Security

**Threats:**
- Prompt injection
- Jailbreaking
- Data exfiltration via LLM

**Mitigations:**
- ✅ System prompt protection (not user-modifiable)
- ✅ Input sanitization
- ✅ Output filtering (PII detection)
- ✅ Token limits
- ✅ Content policy enforcement

---

## Conclusion

### Summary

This deployment guide provides a complete roadmap for transforming **Mini-Agent** from a CLI tool into a production-ready server deployment with:

1. **OpenAI-compatible API** for programmatic access
2. **Web UI** for interactive use (Open WebUI recommended)
3. **Multi-tenancy** with workspace isolation and rate limiting
4. **Production deployment** with Docker, monitoring, and security

### Quick Start Commands

```bash
# Development (single user)
python -m mini_agent.server &
docker run -p 3000:8080 -e OPENAI_API_BASE=http://localhost:8000/v1 ghcr.io/open-webui/open-webui:main

# Production (multi-user)
docker-compose up -d
# Access: https://your-domain.com
```

### Next Steps

1. **Review this document** with your team
2. **Choose Web UI option** (Open WebUI vs LibreChat vs custom)
3. **Set up development environment** (Phase 1)
4. **Deploy to staging** (Phase 2-3)
5. **Launch production** (Phase 4)

### Support

For questions or issues:
- GitHub Issues: [your-repo]/issues
- Documentation: [your-docs-url]
- Email: [your-email]

---

**Document Version:** 1.0
**Last Updated:** 2025-11-14
**Prepared for:** Individual deployment with multi-tenancy roadmap
