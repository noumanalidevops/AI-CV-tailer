# CV Tailor API (FastAPI + PostgreSQL)

SQLAlchemy models: `users`, `cvs` (base CV JSON), `optimized_cvs` (optimized snapshots JSON).

## Run PostgreSQL

```bash
cd backend
docker compose up -d
```

Copy `.env.example` to `.env` and adjust `DATABASE_URL` if needed.

## Install & serve

```bash
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

On first boot, tables are created with `Base.metadata.create_all()`.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/upload-cv` | Multipart file → parsed CV JSON |
| POST | `/analyze-jd` | `{ "text": "..." }` → keywords + `detectedRole` |
| POST | `/optimize-cv` | CV + job + options; optional `persist` + `base_cv_id` |
| POST | `/users` | Create user `{ "email": "..." }` |
| POST | `/cvs` | Store base CV `{ "user_id"?: uuid, "data": { ...CvData } }` |
| POST | `/cvs/{cv_id}/optimized` | Store optimized row `{ "data": { ...CvData } }` |
| POST | `/upload-cv/store` | Form: file + optional `user_id` → parse + insert `cvs` |
| GET | `/health` | Liveness |

## CORS

Set `CORS_ORIGINS` in `.env` (comma-separated). Defaults include Vite `http://localhost:5173`.
