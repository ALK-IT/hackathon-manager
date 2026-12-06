import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.articles.models import Article
from src.auth.models import User
from src.hackathons.models import Hackathon
from src.registration.models import Registration, RegistrationStatus


class ArticleRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def list_by_hackathon_id(
        self,
        hackathon_id: int,
        *,
        published_only: bool = False,
    ) -> list[Article]:
        statement = (
            select(Article)
            .where(
                Article.hackathon_id == hackathon_id,
                Article.is_deleted.is_(False),
            )
            .options(selectinload(Article.author))
        )
        if published_only:
            statement = statement.where(Article.is_published.is_(True))
        result = await self.session.scalars(
            statement.order_by(Article.published_at.desc().nulls_last(), Article.id.desc())
        )
        return list(result.unique().all())

    async def get_by_public_id_and_hackathon(
        self,
        article_public_id: uuid.UUID,
        hackathon_public_id: uuid.UUID,
        *,
        published_only: bool = False,
    ) -> Article | None:
        statement = (
            select(Article)
            .join(Article.hackathon)
            .where(
                Article.public_id == article_public_id,
                Hackathon.public_id == hackathon_public_id,
                Hackathon.is_deleted.is_(False),
                Article.is_deleted.is_(False),
            )
            .options(selectinload(Article.author))
        )
        if published_only:
            statement = statement.where(Article.is_published.is_(True))
        result = await self.session.scalars(statement)
        return result.unique().one_or_none()

    async def list_accepted_participant_user_ids(self, hackathon_id: int) -> list[int]:
        result = await self.session.scalars(
            select(Registration.user_id).where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        return list(result.all())

    async def list_accepted_participant_recipients(
        self, hackathon_id: int
    ) -> list[tuple[int, str]]:
        result = await self.session.execute(
            select(Registration.user_id, User.email)
            .join(User, Registration.user_id == User.id)
            .where(
                Registration.hackathon_id == hackathon_id,
                Registration.status == RegistrationStatus.ACCEPTED,
            )
        )
        return list(result.tuples().all())

    async def add(self, article: Article) -> Article:
        self.session.add(article)
        await self.session.flush()
        return article

    async def commit(self) -> None:
        await self.session.commit()

    async def rollback(self) -> None:
        await self.session.rollback()

    async def refresh_updated_at(self, instance: Article) -> None:
        await self.session.refresh(instance, attribute_names=["updated_at"])
