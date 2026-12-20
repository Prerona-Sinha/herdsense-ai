"""Supabase Auth token verification for FastAPI.

The browser sends the Supabase access token as a Bearer token. We ask Supabase Auth
who the token belongs to, so no JWT secret or service-role key is needed here.
"""

import os
from dataclasses import dataclass
from typing import Optional

import httpx
from dotenv import load_dotenv
from fastapi import Depends, Header, HTTPException

load_dotenv()


@dataclass(frozen=True)
class AuthUser:
    id: str
    phone: Optional[str]
    token: str


def _config() -> tuple[str, str]:
    return os.getenv("SUPABASE_URL", "").rstrip("/"), os.getenv("SUPABASE_ANON_KEY", "")


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> AuthUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization[7:].strip()
    url, anon_key = _config()
    if not url or not anon_key:
        raise HTTPException(status_code=503, detail="Authentication is not configured on the server")
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            resp = await client.get(
                f"{url}/auth/v1/user",
                headers={"Authorization": f"Bearer {token}", "apikey": anon_key},
            )
    except httpx.HTTPError:
        raise HTTPException(status_code=503, detail="Authentication service unreachable")
    if resp.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    data = resp.json()
    return AuthUser(id=data["id"], phone=data.get("phone"), token=token)


async def get_profile(user: AuthUser) -> Optional[dict]:
    """Read the caller's own profile with their own token, so Row Level Security applies."""
    url, anon_key = _config()
    async with httpx.AsyncClient(timeout=8) as client:
        resp = await client.get(
            f"{url}/rest/v1/profiles",
            params={"id": f"eq.{user.id}", "select": "*"},
            headers={"Authorization": f"Bearer {user.token}", "apikey": anon_key},
        )
    if resp.status_code != 200:
        return None
    rows = resp.json()
    return rows[0] if rows else None


def require_role(*roles: str):
    async def dependency(user: AuthUser = Depends(get_current_user)) -> AuthUser:
        profile = await get_profile(user)
        if not profile or profile.get("role") not in roles:
            raise HTTPException(status_code=403, detail="Not allowed for your role")
        return user

    return dependency
