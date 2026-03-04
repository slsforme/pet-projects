from models.models import User
from .base import BaseRepository
from db.db import connection
from sqlalchemy.future import select
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession


class UserRepository(BaseRepository):
    def __init__(self):
        super().__init__(User)

    @connection
    async def get_by_name(self, login: str, session: AsyncSession) -> User:
        result = await session.execute(select(User).where(User.login == login))
        return result.scalars().first()

    @connection
    async def get_by_email(self, email: str, session: AsyncSession) -> User:
        result = await session.execute(select(User).where(User.email == email))
        return result.scalars().first()

    @connection
    async def update_password(self, user_id: int, new_hashed_password: str, session: AsyncSession) -> bool:
        try:
            query = update(User).where(User.id == user_id).values(password=new_hashed_password)
            result = await session.execute(query)
            await session.commit()
            
            return result.rowcount > 0
            
        except Exception as e:
            await session.rollback()
            raise e