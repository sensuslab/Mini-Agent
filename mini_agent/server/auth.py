"""Authentication middleware for Mini-Agent API."""

import secrets
from typing import Dict, Optional

from fastapi import HTTPException, Header

# Simple in-memory API key store
# In production, use a database
API_KEYS: Dict[str, str] = {
    # Format: "api_key": "user_id"
    "sk-mini-agent-dev-test123": "user_dev",
}


async def verify_api_key(authorization: Optional[str] = Header(None)) -> str:
    """Verify API key and return user ID.

    Args:
        authorization: Authorization header (Bearer token)

    Returns:
        User ID

    Raises:
        HTTPException: If API key is invalid or missing
    """
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="Missing authorization header. Please provide API key.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Extract key from "Bearer sk-..."
    if not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Invalid authorization format. Use: Bearer sk-mini-agent-...",
        )

    api_key = authorization.replace("Bearer ", "").strip()

    if api_key not in API_KEYS:
        raise HTTPException(
            status_code=401,
            detail="Invalid API key",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return API_KEYS[api_key]


async def get_user_id(authorization: str = Header(None)) -> str:
    """Extract user ID from authorization header.

    This is a convenience function that wraps verify_api_key.
    """
    return await verify_api_key(authorization)


def generate_api_key() -> str:
    """Generate new API key.

    Returns:
        New API key in format: sk-mini-agent-{random}
    """
    return f"sk-mini-agent-{secrets.token_urlsafe(32)}"


def add_api_key(user_id: str) -> str:
    """Add new API key for user.

    Args:
        user_id: User identifier

    Returns:
        Generated API key
    """
    api_key = generate_api_key()
    API_KEYS[api_key] = user_id
    return api_key


def revoke_api_key(api_key: str) -> bool:
    """Revoke API key.

    Args:
        api_key: API key to revoke

    Returns:
        True if key was revoked, False if key didn't exist
    """
    if api_key in API_KEYS:
        del API_KEYS[api_key]
        return True
    return False


def list_api_keys() -> Dict[str, str]:
    """List all API keys (for admin).

    Returns:
        Dictionary of api_key: user_id
    """
    return API_KEYS.copy()
