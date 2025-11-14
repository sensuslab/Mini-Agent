"""Example: Using Mini-Agent API with OpenAI Python client."""

import openai

# Configure OpenAI client to use Mini-Agent server
openai.api_base = "http://localhost:8000/v1"
openai.api_key = "sk-mini-agent-dev-test123"


def simple_chat():
    """Simple chat example."""
    print("=== Simple Chat ===")

    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        messages=[
            {"role": "user", "content": "Hello! What tools do you have available?"}
        ],
    )

    print(response.choices[0].message.content)
    print()


def file_operations():
    """Example with file operations."""
    print("=== File Operations ===")

    # Create a file
    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        messages=[
            {
                "role": "user",
                "content": 'Create a file called hello.py with print("Hello World!")',
            }
        ],
    )

    print("Agent:", response.choices[0].message.content)

    # List files
    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        messages=[{"role": "user", "content": "What files are in my workspace?"}],
    )

    print("Agent:", response.choices[0].message.content)
    print()


def multi_session():
    """Example with multiple sessions."""
    print("=== Multi-Session ===")

    # Session 1: Project A
    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        user="project-a",  # Session ID
        messages=[
            {"role": "user", "content": "Create a file called project_a.txt with 'A'"}
        ],
    )
    print("Project A:", response.choices[0].message.content)

    # Session 2: Project B
    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        user="project-b",  # Different session
        messages=[
            {"role": "user", "content": "Create a file called project_b.txt with 'B'"}
        ],
    )
    print("Project B:", response.choices[0].message.content)

    # Check isolation: Session A shouldn't see Session B's files
    response = openai.ChatCompletion.create(
        model="mini-agent-v1",
        user="project-a",
        messages=[{"role": "user", "content": "List all files in my workspace"}],
    )
    print("Project A files:", response.choices[0].message.content)
    print()


def error_handling():
    """Example with error handling."""
    print("=== Error Handling ===")

    try:
        response = openai.ChatCompletion.create(
            model="mini-agent-v1",
            messages=[
                {"role": "user", "content": "Read a file that doesn't exist: xyz.txt"}
            ],
        )
        print(response.choices[0].message.content)
    except openai.error.OpenAIError as e:
        print(f"API Error: {e}")
    print()


def list_models():
    """List available models."""
    print("=== Available Models ===")

    models = openai.Model.list()
    for model in models["data"]:
        print(f"- {model['id']} (owned by: {model['owned_by']})")
    print()


if __name__ == "__main__":
    print("Mini-Agent API Examples\n")

    # Run examples
    list_models()
    simple_chat()
    file_operations()
    multi_session()
    error_handling()

    print("✓ All examples completed!")
