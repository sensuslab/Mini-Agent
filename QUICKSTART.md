# Quick Start Guide

This guide will help you get Mini-Agent deployed as an API server with a web UI in minutes.

## Prerequisites

- Python 3.10+
- Docker and Docker Compose (for web UI deployment)
- MiniMax API key ([get one here](https://api.minimax.io))

---

## Option 1: API Server Only (Development)

### 1. Install Dependencies

```bash
cd /home/user/Mini-Agent

# Install with server dependencies
pip install -e ".[server]"
```

### 2. Configure

```bash
# Copy example config
cp mini_agent/config/config-example.yaml mini_agent/config/config.yaml

# Edit config.yaml and add your MiniMax API key
nano mini_agent/config/config.yaml
```

### 3. Run Server

```bash
# Start the API server
python -m mini_agent.server

# Or use the installed command
mini-agent-server
```

The server will start at `http://localhost:8000`

### 4. Test with curl

```bash
# Health check
curl http://localhost:8000/health

# List models
curl http://localhost:8000/v1/models

# Chat completion
curl -X POST http://localhost:8000/v1/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer sk-mini-agent-dev-test123" \
  -d '{
    "model": "mini-agent-v1",
    "messages": [
      {"role": "user", "content": "List files in my workspace"}
    ]
  }'
```

### 5. Test with OpenAI Python Client

```python
import openai

# Configure to use Mini-Agent
openai.api_base = "http://localhost:8000/v1"
openai.api_key = "sk-mini-agent-dev-test123"

# Send a message
response = openai.ChatCompletion.create(
    model="mini-agent-v1",
    messages=[
        {"role": "user", "content": "Hello! Can you help me create a Python file?"}
    ]
)

print(response.choices[0].message.content)
```

---

## Option 2: Full Stack with Web UI (Recommended)

### 1. Clone and Configure

```bash
cd /home/user/Mini-Agent

# Create environment file
cp .env.example .env

# Edit .env and add your keys
nano .env
```

Required environment variables:
- `MINIMAX_API_KEY`: Your MiniMax API key
- `MINI_AGENT_API_KEY`: API key for Mini-Agent (generate with `openssl rand -hex 32`)
- `WEBUI_SECRET_KEY`: Secret for Open WebUI (generate with `openssl rand -hex 32`)

### 2. Start Services

```bash
# Build and start all services
docker-compose up -d

# Check logs
docker-compose logs -f
```

This will start:
- **Mini-Agent API**: `http://localhost:8000`
- **Open WebUI**: `http://localhost:3000`

### 3. Access Web UI

1. Open browser to `http://localhost:3000`
2. Sign up (first user becomes admin)
3. Go to Settings → Connections
4. Select "mini-agent-v1" model
5. Start chatting!

### 4. Stop Services

```bash
docker-compose down

# To also remove volumes
docker-compose down -v
```

---

## API Documentation

Once the server is running, visit:

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

### Available Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/v1/models` | GET | List available models |
| `/v1/chat/completions` | POST | Chat completion (OpenAI-compatible) |
| `/v1/sessions` | GET | List user sessions |
| `/v1/sessions/{id}` | DELETE | Delete a session |

---

## User Management

### Add a New API Key

```python
from mini_agent.server.auth import add_api_key

# Generate new key for user
api_key = add_api_key("user_002")
print(f"New API key: {api_key}")
```

### List All API Keys

```python
from mini_agent.server.auth import list_api_keys

keys = list_api_keys()
for key, user_id in keys.items():
    print(f"{user_id}: {key}")
```

### Revoke API Key

```python
from mini_agent.server.auth import revoke_api_key

revoke_api_key("sk-mini-agent-...")
```

---

## Multi-User Setup

Each user gets:
- Isolated workspace at `/workspace/{user_id}/`
- Separate agent instances
- Independent message history
- Per-session isolation

### Session Management

Users can have multiple sessions:

```bash
# Create chat with specific session
curl -X POST http://localhost:8000/v1/chat/completions \
  -H "Authorization: Bearer sk-mini-agent-dev-test123" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "mini-agent-v1",
    "user": "project-a",
    "messages": [...]
  }'

# List sessions
curl http://localhost:8000/v1/sessions \
  -H "Authorization: Bearer sk-mini-agent-dev-test123"

# Delete session
curl -X DELETE http://localhost:8000/v1/sessions/project-a \
  -H "Authorization: Bearer sk-mini-agent-dev-test123"
```

---

## Configuration

### Agent Settings

Edit `mini_agent/config/config.yaml`:

```yaml
llm:
  api_key: "your_minimax_api_key"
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

### Server Settings

In `mini_agent/server/api.py`, you can configure:

- CORS settings
- Rate limiting
- Timeout values
- Max workspace size

---

## Troubleshooting

### Server won't start

1. Check if port 8000 is available:
   ```bash
   lsof -i :8000
   ```

2. Check logs:
   ```bash
   docker-compose logs mini-agent-api
   ```

### API key not working

1. Verify format: `Bearer sk-mini-agent-...`
2. Check API key in `mini_agent/server/auth.py`
3. Add your own key:
   ```python
   from mini_agent.server.auth import add_api_key
   add_api_key("your_user_id")
   ```

### MiniMax API errors

1. Check API key is valid
2. Verify API base URL (domestic vs overseas):
   - Domestic: `https://api.minimaxi.com/anthropic`
   - Overseas: `https://api.minimax.io/anthropic`
3. Check account balance

### Workspace permissions

If you get permission errors:
```bash
# Fix workspace permissions
chmod -R 755 ./workspace
```

---

## Production Deployment

For production deployment, see:
- **Full guide**: `DEPLOYMENT_GUIDE.md`
- Key considerations:
  - Use HTTPS (nginx + Let's Encrypt)
  - Set up proper authentication (JWT tokens)
  - Configure rate limiting
  - Enable monitoring (Prometheus + Grafana)
  - Set up automated backups
  - Use managed database (PostgreSQL)

Quick production setup:
```bash
# See DEPLOYMENT_GUIDE.md Phase 4
docker-compose -f docker-compose.prod.yml up -d
```

---

## Next Steps

1. **Read the full deployment guide**: `DEPLOYMENT_GUIDE.md`
2. **Customize system prompt**: `mini_agent/config/system_prompt.md`
3. **Add custom tools**: See `mini_agent/tools/`
4. **Explore skills**: `mini_agent/skills/`
5. **Set up monitoring**: See deployment guide Phase 4

---

## Support

- **Documentation**: `DEPLOYMENT_GUIDE.md`
- **API Docs**: `http://localhost:8000/docs`
- **GitHub Issues**: [your-repo]/issues
- **Examples**: See `examples/` directory

Happy building! 🚀
