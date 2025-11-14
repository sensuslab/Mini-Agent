# Mini-Agent Server Implementation

This directory contains the FastAPI server implementation that wraps Mini-Agent with OpenAI-compatible endpoints.

## Quick Start

```bash
# Install with server dependencies
pip install -e ".[server]"

# Run server
python -m mini_agent.server
# or
mini-agent-server

# Server runs at: http://localhost:8000
# API docs at: http://localhost:8000/docs
```

## Architecture

```
mini_agent/server/
├── __init__.py       # Package exports
├── __main__.py       # Entry point (uvicorn runner)
├── api.py            # FastAPI app with OpenAI-compatible endpoints
├── auth.py           # API key authentication
└── session.py        # Multi-user session management
```

## Key Features

### 1. OpenAI-Compatible API

The server implements the OpenAI Chat Completions API format:

**Endpoint:** `POST /v1/chat/completions`

**Request:**
```json
{
  "model": "mini-agent-v1",
  "messages": [
    {"role": "user", "content": "Hello!"}
  ],
  "stream": false
}
```

**Response:**
```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1699000000,
  "model": "mini-agent-v1",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "Hello! How can I help you?"
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 8,
    "total_tokens": 18
  }
}
```

### 2. Authentication

Simple API key-based authentication:

```python
# Default key for development
API_KEY = "sk-mini-agent-dev-test123"

# Add custom keys
from mini_agent.server.auth import add_api_key
api_key = add_api_key("user_id")
```

**Usage:**
```bash
curl -H "Authorization: Bearer sk-mini-agent-dev-test123" \
  http://localhost:8000/v1/chat/completions
```

### 3. Multi-User Sessions

Each user gets:
- Isolated workspace: `/workspace/{user_id}/{session_id}/`
- Separate agent instance
- Independent message history

**Session ID** is passed via the `user` field:

```json
{
  "model": "mini-agent-v1",
  "user": "project-a",
  "messages": [...]
}
```

### 4. Session Management API

```bash
# List sessions
GET /v1/sessions

# Delete session
DELETE /v1/sessions/{session_id}
```

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/v1/models` | GET | List models |
| `/v1/chat/completions` | POST | Chat completion |
| `/v1/sessions` | GET | List user sessions |
| `/v1/sessions/{id}` | DELETE | Delete session |

## Configuration

The server uses the same configuration as Mini-Agent CLI:

**File:** `mini_agent/config/config.yaml`

```yaml
llm:
  api_key: "your_minimax_key"
  api_base: "https://api.minimax.io/anthropic"
  model: "MiniMax-M2"

agent:
  max_steps: 50
  workspace_dir: "./workspace"

tools:
  enable_file_tools: true
  enable_bash: true
  enable_skills: true
  enable_mcp: true
```

## Usage Examples

### Python (OpenAI Client)

```python
import openai

openai.api_base = "http://localhost:8000/v1"
openai.api_key = "sk-mini-agent-dev-test123"

response = openai.ChatCompletion.create(
    model="mini-agent-v1",
    messages=[
        {"role": "user", "content": "Create a Python file"}
    ]
)
```

### Python (Requests)

```python
import requests

response = requests.post(
    "http://localhost:8000/v1/chat/completions",
    headers={
        "Authorization": "Bearer sk-mini-agent-dev-test123",
        "Content-Type": "application/json"
    },
    json={
        "model": "mini-agent-v1",
        "messages": [{"role": "user", "content": "Hello"}]
    }
)
```

### curl

```bash
curl -X POST http://localhost:8000/v1/chat/completions \
  -H "Authorization: Bearer sk-mini-agent-dev-test123" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mini-agent-v1",
    "messages": [
      {"role": "user", "content": "List files"}
    ]
  }'
```

## Development

### Running in Development Mode

```bash
# With auto-reload
uvicorn mini_agent.server.api:app --reload --port 8000

# With custom host/port
uvicorn mini_agent.server.api:app --host 0.0.0.0 --port 8080
```

### Adding Custom Endpoints

Edit `mini_agent/server/api.py`:

```python
@app.get("/v1/custom")
async def custom_endpoint(
    authorization: str = Header(None)
):
    user_id = await verify_api_key(authorization)
    return {"user_id": user_id, "message": "Custom endpoint"}
```

### Customizing Authentication

Edit `mini_agent/server/auth.py`:

```python
# Add JWT support
from jose import jwt

async def verify_jwt(token: str) -> str:
    payload = jwt.decode(token, SECRET_KEY)
    return payload.get("user_id")
```

## Production Deployment

### Option 1: Docker

```bash
# Build
docker build -t mini-agent-api .

# Run
docker run -p 8000:8000 \
  -e MINIMAX_API_KEY=your_key \
  mini-agent-api
```

### Option 2: Docker Compose

```bash
docker-compose up -d
```

See `docker-compose.yml` for full configuration.

### Option 3: Systemd Service

Create `/etc/systemd/system/mini-agent.service`:

```ini
[Unit]
Description=Mini-Agent API Server
After=network.target

[Service]
Type=simple
User=miniagent
WorkingDirectory=/opt/mini-agent
Environment="MINIMAX_API_KEY=your_key"
ExecStart=/opt/mini-agent/venv/bin/uvicorn mini_agent.server.api:app --host 0.0.0.0 --port 8000
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable mini-agent
sudo systemctl start mini-agent
```

## Security Considerations

### Current Implementation (Development)

- ❌ API keys stored in-memory (not persistent)
- ❌ No rate limiting
- ❌ No HTTPS enforcement
- ❌ Basic workspace isolation

### Production Requirements

- ✅ Store API keys in database with hashing
- ✅ Add rate limiting (per-user, per-IP)
- ✅ Use HTTPS (nginx + Let's Encrypt)
- ✅ Implement proper workspace sandboxing
- ✅ Add request validation and sanitization
- ✅ Enable audit logging
- ✅ Configure CORS properly

See `DEPLOYMENT_GUIDE.md` for production security setup.

## Monitoring

### Health Checks

```bash
curl http://localhost:8000/health
```

### Metrics (TODO)

Future implementation:
- Prometheus metrics endpoint (`/metrics`)
- Request latency tracking
- Token usage statistics
- Error rate monitoring

### Logging

Logs are written to:
- `~/.mini-agent/log/agent_run_YYYYMMDD_HHMMSS.log`

Configure logging in `mini_agent/logger.py`.

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 8000
lsof -i :8000

# Kill it
kill -9 <PID>
```

### Import Errors

```bash
# Reinstall with server dependencies
pip install -e ".[server]"
```

### MiniMax API Errors

Check:
1. API key is valid
2. API base URL is correct (domestic vs overseas)
3. Account has sufficient balance

### Workspace Permission Errors

```bash
chmod -R 755 ./workspace
```

## Next Steps

1. **Add streaming support**: Modify `agent.py` to support SSE
2. **Implement rate limiting**: Use `slowapi` or `fastapi-limiter`
3. **Add database**: PostgreSQL for users, sessions, usage tracking
4. **Enable monitoring**: Prometheus + Grafana
5. **Production deployment**: See `DEPLOYMENT_GUIDE.md`

## Resources

- **Quick Start**: `QUICKSTART.md`
- **Full Deployment Guide**: `DEPLOYMENT_GUIDE.md`
- **API Examples**: `examples/`
- **FastAPI Docs**: https://fastapi.tiangolo.com
- **OpenAI API Spec**: https://platform.openai.com/docs/api-reference

---

Built with ❤️ using FastAPI and Mini-Agent
