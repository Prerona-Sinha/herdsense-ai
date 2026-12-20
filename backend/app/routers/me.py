"""Authenticated identity endpoint."""

from fastapi import APIRouter, Depends

from app.auth import AuthUser, get_current_user, get_profile

router = APIRouter(prefix="/api", tags=["Auth"])


@router.get("/me")
async def read_me(user: AuthUser = Depends(get_current_user)):
    return {"user_id": user.id, "phone": user.phone, "profile": await get_profile(user)}
