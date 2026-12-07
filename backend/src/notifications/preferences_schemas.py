from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from src.notifications.preferences_models import NotificationPreference

NOTIFICATION_KINDS = (
    "registration_status_changed",
    "article_published",
    "competition_category_published",
    "team_changed",
    "schedule_item_added",
    "signup_promoted",
)

DEFAULT_PREFERENCES: dict[str, tuple[bool, bool]] = {
    "registration_status_changed": (True, True),
    "article_published": (True, True),
    "competition_category_published": (True, False),
    "team_changed": (True, False),
    "schedule_item_added": (True, False),
    "signup_promoted": (True, False),
}


class NotificationPreferenceInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    kind: str
    in_app: bool
    email: bool

    @field_validator("kind")
    @classmethod
    def validate_kind(cls, kind: str) -> str:
        if kind not in NOTIFICATION_KINDS:
            raise ValueError(f"kind must be one of {list(NOTIFICATION_KINDS)}")
        return kind


class NotificationPreferencesUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    preferences: list[NotificationPreferenceInput] = Field(min_length=1, max_length=20)

    @model_validator(mode="after")
    def validate_kinds(self) -> "NotificationPreferencesUpdate":
        kinds = [item.kind for item in self.preferences]
        if len(set(kinds)) != len(kinds):
            raise ValueError("Duplicate preference kinds are not allowed")
        return self


class NotificationPreferenceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: str
    in_app: bool
    email: bool


class NotificationPreferencesResponse(BaseModel):
    items: list[NotificationPreferenceResponse]

    @classmethod
    def from_preferences(
        cls, preferences: list[NotificationPreference]
    ) -> "NotificationPreferencesResponse":
        by_kind = {preference.kind: preference for preference in preferences}
        items = []
        for kind in NOTIFICATION_KINDS:
            preference = by_kind.get(kind)
            if preference is None:
                in_app, email = DEFAULT_PREFERENCES[kind]
                items.append(NotificationPreferenceResponse(kind=kind, in_app=in_app, email=email))
            else:
                items.append(
                    NotificationPreferenceResponse(
                        kind=preference.kind,
                        in_app=preference.in_app,
                        email=preference.email,
                    )
                )
        return cls(items=items)


def default_preference(kind: str) -> tuple[bool, bool]:
    if kind not in DEFAULT_PREFERENCES:
        return True, True
    return DEFAULT_PREFERENCES[kind]
