from typing import Annotated, Literal
from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    EmailStr,
    HttpUrl,
    StringConstraints,
    field_validator,
)

Mode = Literal[
    "quick", "ai", "research", "academic", "code", "news", "images", "shopping", "local"
]
Focus = Literal[
    "web",
    "academic",
    "documentation",
    "news",
    "forums",
    "government",
    "papers",
    "videos",
    "shopping",
]
Lens = Literal[
    "Quick Answer",
    "Beginner Explanation",
    "Expert Explanation",
    "Technical Explanation",
    "Pros and Cons",
    "Historical Context",
    "Future Outlook",
]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Register(StrictModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=80)
    password: Annotated[str, StringConstraints(strip_whitespace=False)] = Field(
        min_length=10, max_length=128
    )


class Login(StrictModel):
    email: EmailStr
    password: Annotated[str, StringConstraints(strip_whitespace=False)] = Field(
        min_length=1, max_length=128
    )


class ProfilePatch(StrictModel):
    name: str = Field(min_length=1, max_length=80)
    remember_history: bool


class PasswordChange(StrictModel):
    current_password: Annotated[str, StringConstraints(strip_whitespace=False)] = Field(
        min_length=1, max_length=128
    )
    new_password: Annotated[str, StringConstraints(strip_whitespace=False)] = Field(
        min_length=10, max_length=128
    )


class SearchInput(StrictModel):
    query: str = Field(min_length=1, max_length=500)
    mode: Mode = "ai"
    focus: Focus = "web"


class FavoriteInput(StrictModel):
    title: str = Field(min_length=1, max_length=500)
    url: HttpUrl
    description: str = Field(default="", max_length=5000)


class NameInput(StrictModel):
    name: str = Field(min_length=1, max_length=120)


class JourneyItemInput(SearchInput):
    parent_id: int | None = Field(default=None, gt=0)


class WorkspaceItemInput(StrictModel):
    kind: Literal["link", "ai_note", "query", "note", "comparison"]
    title: str = Field(min_length=1, max_length=500)
    content: dict

    @field_validator("content")
    @classmethod
    def bounded_content(cls, v):
        import json

        if len(json.dumps(v)) > 30000:
            raise ValueError("Content exceeds 30000 characters")
        if "url" in v:
            from pydantic import TypeAdapter

            v["url"] = str(TypeAdapter(HttpUrl).validate_python(v["url"]))
        return v


class AnswerInput(StrictModel):
    context_id: str = Field(min_length=20, max_length=100)
    lens: Lens = "Quick Answer"
    question: str | None = Field(default=None, min_length=1, max_length=1000)


class CompareInput(StrictModel):
    context_id: str = Field(min_length=20, max_length=100)
    result_ids: list[str] = Field(min_length=2, max_length=5)

    @field_validator("result_ids")
    @classmethod
    def unique(cls, v):
        if len(v) != len(set(v)):
            raise ValueError("Select different sources")
        return v


class SearchResult(BaseModel):
    id: str
    title: str
    url: str
    domain: str
    description: str
    source_type: str
    published_at: str | None = None
    relevance: str = "Provider ranked"
    official: bool = False
    is_demo: bool = False
