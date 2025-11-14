"""Run the Mini-Agent API server."""

import uvicorn

if __name__ == "__main__":
    print("🚀 Starting Mini-Agent API Server...")
    print("📍 Server will be available at: http://localhost:8000")
    print("📖 API docs: http://localhost:8000/docs")
    print("🔑 Default API key: sk-mini-agent-dev-test123")
    print()

    uvicorn.run(
        "mini_agent.server.api:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
