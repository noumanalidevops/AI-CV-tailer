from __future__ import annotations

from contextlib import asynccontextmanager
from io import BytesIO
from uuid import UUID

from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.config import get_settings
from app.crud import create_cv, create_optimized_cv, create_user, get_cv, get_optimized_cv, get_user
from app.database import engine, get_db
from app.models import Base
from app.schemas import (
    CvCreate,
    CvData,
    CvOut,
    JobAnalysisOut,
    JobDescriptionIn,
    OptimizationChangeItem,
    OptimizeCvRequest,
    OptimizeCvResponse,
    OptimizedCvCreate,
    OptimizedCvOut,
    RenderCvPdfRequest,
    UserCreate,
    UserOut,
)
from app.services.ai_cv_optimize import optimize_cv as ai_optimize_cv
from app.services.cv_pdf import render_cv_pdf_bytes
from app.services.cv_parse import extract_text_from_upload, parse_cv_heuristic
from app.services.jd_analysis import analyze_job_description

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="CV Tailor API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/upload-cv", response_model=CvData)
async def upload_cv(file: UploadFile = File(...)) -> CvData:
    """Parse uploaded PDF/DOCX into structured CV JSON."""
    raw = await file.read()
    try:
        text = extract_text_from_upload(file.filename or "", raw)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    return CvData.model_validate(parse_cv_heuristic(text))


@app.post("/analyze-jd", response_model=JobAnalysisOut, response_model_by_alias=True)
def analyze_jd(body: JobDescriptionIn) -> JobAnalysisOut:
    """Extract keywords and a best-effort job role line from posting text."""
    result = analyze_job_description(body.text)
    return JobAnalysisOut(
        keywords=result["keywords"],
        detected_role=result["detected_role"],
    )


@app.post("/optimize-cv", response_model=OptimizeCvResponse, response_model_by_alias=True)
def optimize_cv(body: OptimizeCvRequest, db: Session = Depends(get_db)) -> OptimizeCvResponse:
    """Optimize CV for the job (OpenAI when configured; else heuristic). Returns CV + change log."""
    opts = {
        "add_keywords": body.options.add_keywords,
        "improve_descriptions": body.options.improve_descriptions,
        "update_skills": body.options.update_skills,
        "ats_mode": body.options.ats_mode,
    }
    out_dict, changes_raw, used_ai = ai_optimize_cv(
        body.cv.model_dump(mode="json"),
        body.job.text,
        opts,
    )
    optimized = CvData.model_validate(out_dict)
    changes = [OptimizationChangeItem.model_validate(c) for c in changes_raw]
    optimized_cv_id = None
    if body.persist and body.base_cv_id:
        base = get_cv(db, body.base_cv_id)
        if not base:
            raise HTTPException(status_code=404, detail="base_cv_id not found")
        saved = create_optimized_cv(
            db,
            body.base_cv_id,
            OptimizedCvCreate(data=optimized),
        )
        optimized_cv_id = saved.id
    return OptimizeCvResponse(
        cv=optimized,
        changes=changes,
        used_ai=used_ai,
        optimized_cv_id=optimized_cv_id,
    )


# --- Persistence (PostgreSQL JSON) ---


@app.post("/users", response_model=UserOut)
def post_user(body: UserCreate, db: Session = Depends(get_db)) -> UserOut:
    return create_user(db, body)


@app.post("/cvs", response_model=CvOut)
def post_cv(body: CvCreate, db: Session = Depends(get_db)) -> CvOut:
    if body.user_id is not None and get_user(db, body.user_id) is None:
        raise HTTPException(status_code=404, detail="user_id not found")
    return create_cv(db, body)


@app.post("/cvs/{cv_id}/optimized", response_model=OptimizedCvOut)
def post_optimized_cv(
    cv_id: UUID,
    body: OptimizedCvCreate,
    db: Session = Depends(get_db),
) -> OptimizedCvOut:
    if get_cv(db, cv_id) is None:
        raise HTTPException(status_code=404, detail="cv not found")
    return create_optimized_cv(db, cv_id, body)


@app.get("/cvs/{cv_id}/optimized/{optimized_id}/pdf")
def download_optimized_cv_pdf(
    cv_id: UUID,
    optimized_id: UUID,
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """Download PDF for a persisted optimized CV snapshot."""
    row = get_optimized_cv(db, optimized_id)
    if row is None or row.cv_id != cv_id:
        raise HTTPException(status_code=404, detail="Optimized CV not found")
    pdf = render_cv_pdf_bytes(row.data)
    return StreamingResponse(
        BytesIO(pdf),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="optimized-cv-{optimized_id}.pdf"'},
    )


@app.post("/render-cv-pdf")
def render_cv_pdf_endpoint(body: RenderCvPdfRequest) -> StreamingResponse:
    """Generate a PDF from CV JSON (no database row required)."""
    pdf = render_cv_pdf_bytes(body.cv.model_dump(mode="json"))
    return StreamingResponse(
        BytesIO(pdf),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="optimized-cv.pdf"'},
    )


@app.post("/upload-cv/store", response_model=CvOut)
async def upload_cv_store(
    file: UploadFile = File(...),
    user_id: UUID | None = Form(None),
    db: Session = Depends(get_db),
) -> CvOut:
    """Parse upload and persist base CV row."""
    if user_id is not None and get_user(db, user_id) is None:
        raise HTTPException(status_code=404, detail="user_id not found")
    raw = await file.read()
    try:
        text = extract_text_from_upload(file.filename or "", raw)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e
    data = parse_cv_heuristic(text)
    return create_cv(db, CvCreate(user_id=user_id, data=CvData.model_validate(data)))


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
