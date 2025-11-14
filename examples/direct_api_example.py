"""Example: Direct API calls using requests library."""

import json

import requests

# API configuration
API_BASE = "http://localhost:8000"
API_KEY = "sk-mini-agent-dev-test123"

# Headers
headers = {
    "Content-Type": "application/json",
    "Authorization": f"Bearer {API_KEY}",
}


def health_check():
    """Check if server is healthy."""
    print("=== Health Check ===")
    response = requests.get(f"{API_BASE}/health")
    print(json.dumps(response.json(), indent=2))
    print()


def list_models():
    """List available models."""
    print("=== List Models ===")
    response = requests.get(f"{API_BASE}/v1/models", headers=headers)
    print(json.dumps(response.json(), indent=2))
    print()


def chat_completion():
    """Create chat completion."""
    print("=== Chat Completion ===")

    payload = {
        "model": "mini-agent-v1",
        "messages": [
            {"role": "user", "content": "Create a Python function to calculate fibonacci"}
        ],
    }

    response = requests.post(
        f"{API_BASE}/v1/chat/completions", headers=headers, json=payload
    )

    result = response.json()
    print("Response:")
    print(json.dumps(result, indent=2))
    print("\nAssistant message:")
    print(result["choices"][0]["message"]["content"])
    print()


def session_management():
    """Manage sessions."""
    print("=== Session Management ===")

    # Create chat in specific session
    payload = {
        "model": "mini-agent-v1",
        "user": "test-session-123",
        "messages": [
            {"role": "user", "content": "Create a file test.txt with 'hello'"}
        ],
    }

    response = requests.post(
        f"{API_BASE}/v1/chat/completions", headers=headers, json=payload
    )
    print("Created session and file")

    # List sessions
    response = requests.get(f"{API_BASE}/v1/sessions", headers=headers)
    print(f"Active sessions: {json.dumps(response.json(), indent=2)}")

    # Delete session
    response = requests.delete(
        f"{API_BASE}/v1/sessions/test-session-123", headers=headers
    )
    print(f"Deleted session: {json.dumps(response.json(), indent=2)}")
    print()


def error_handling():
    """Demonstrate error handling."""
    print("=== Error Handling ===")

    # Missing API key
    try:
        response = requests.post(
            f"{API_BASE}/v1/chat/completions",
            headers={"Content-Type": "application/json"},
            json={"model": "mini-agent-v1", "messages": []},
        )
        print(f"Status: {response.status_code}")
        print(f"Error: {response.json()}")
    except Exception as e:
        print(f"Exception: {e}")

    # Invalid API key
    try:
        response = requests.post(
            f"{API_BASE}/v1/chat/completions",
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer invalid-key",
            },
            json={"model": "mini-agent-v1", "messages": []},
        )
        print(f"Status: {response.status_code}")
        print(f"Error: {response.json()}")
    except Exception as e:
        print(f"Exception: {e}")

    print()


if __name__ == "__main__":
    print("Mini-Agent Direct API Examples\n")

    # Run examples
    health_check()
    list_models()
    chat_completion()
    session_management()
    error_handling()

    print("✓ All examples completed!")
