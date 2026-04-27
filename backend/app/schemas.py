from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ExperienceItem(BaseModel):
    id: str
    company: str = ""
    companyLocked: bool = False
    role: str = ""
    description: str = ""

    model_config = {"extra": "ignore"}


class CvData(BaseModel):
    """Structured CV payload stored as JSON in `cvs` / `optimized_cvs`."""

    name: str = ""
    experience: list[ExperienceItem] = Field(default_factory=list)
    skills: list[str] = Field(default_factory=list)
    rawText: str | None = None

    model_config = {"extra": "allow"}

    def to_storage_dict(self) -> dict[str, Any]:
        return self.model_dump(mode="json", exclude_none=False)


class JobDescriptionIn(BaseModel):
    """Job description text for analysis / optimization context."""

    text: str = Field(..., min_length=1, description="Full job posting body")


class JobAnalysisOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    keywords: list[str] = Field(default_factory=list)
    detected_role: str = Field("", serialization_alias="detectedRole")


class UserCreate(BaseModel):
    email: str | None = Field(None, max_length=255)


class UserOut(BaseModel):
    id: UUID
    email: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class CvCreate(BaseModel):
    """Store a base CV (JSON)."""

    user_id: UUID | None = None
    data: CvData


class CvOut(BaseModel):
    id: UUID
    user_id: UUID | None
    data: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class OptimizedCvCreate(BaseModel):
    """Store an optimized CV snapshot linked to a base `cvs` row."""

    data: CvData


class OptimizedCvOut(BaseModel):
    id: UUID
    cv_id: UUID
    data: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class OptimizationFlags(BaseModel):
    add_keywords: bool = True
    improve_descriptions: bool = True
    update_skills: bool = True
    ats_mode: bool = False


class OptimizeCvRequest(BaseModel):
    cv: CvData
    job: JobDescriptionIn
    options: OptimizationFlags = Field(default_factory=OptimizationFlags)
    persist: bool = Field(
        False,
        description="If true, requires cv_id of stored base CV to attach optimized row",
    )
    base_cv_id: UUID | None = None


class OptimizationChangeItem(BaseModel):
    """One UI step for reviewing edits (matches frontend optimizeCv diff shape)."""

    id: str
    kind: Literal["role", "description", "skills"]
    experienceId: str | None = None
    label: str
    before: str
    after: str
    afterSkills: list[str] | None = None


class OptimizeCvResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    cv: CvData
    changes: list[OptimizationChangeItem]
    used_ai: bool = Field(False, serialization_alias="usedAi")
    optimized_cv_id: UUID | None = Field(
        None,
        description="Set when persist=true and an optimized row was saved.",
        serialization_alias="optimizedCvId",
    )


class RenderCvPdfRequest(BaseModel):
    """Render a PDF from CV JSON without persisting."""

    cv: CvData
