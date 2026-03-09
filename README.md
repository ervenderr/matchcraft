# MatchCraft

**Drop your resume, paste a job post — get a match score, a tailored resume, and a ready-to-send cover letter in seconds.**

![MatchCraft Screenshot](matchcraft.png)

---

## What It Does

MatchCraft is an AI-powered job application analyzer that compares your resume against a job posting and generates:

- **Match Score** (0–100) with a verdict (Strong Match, Good Fit, Moderate Fit, or Stretch Role)
- **Strong Matches & Skill Gaps** — see exactly where you align and where you fall short
- **Tailored Resume** — your resume rewritten with job-specific keywords, stronger action verbs, and reordered sections
- **Cover Letter** — a professional, personalized cover letter ready to send

All analysis streams in real-time via Server-Sent Events, so you see progress as it happens.

---

## Tech Stack

| Layer    | Technology                                                       |
| -------- | ---------------------------------------------------------------- |
| Frontend | Next.js 16, React 19, TypeScript 5, Tailwind CSS 4              |
| Backend  | Python, FastAPI, Pydantic                                        |
| LLM      | OpenRouter API (free-tier models with automatic fallback)        |
| Scraping | curl_cffi + nodriver (stealth browser fallback)                  |
| PDF      | ReportLab (generation), PyMuPDF (parsing)                        |

---

## Project Structure

```
matchcraft/
├── backend/
│   ├── main.py              # FastAPI app & routes
│   ├── llm_client.py         # OpenRouter LLM integration with model fallback
│   ├── models.py             # Pydantic request/response models
│   ├── scraper.py            # Job posting scraper with SSRF protection
│   ├── pdf_generator.py      # ReportLab PDF resume generator
│   ├── resume.py             # Base resume template (test data)
│   ├── test_models.py        # LLM model benchmark script
│   └── requirements.txt      # Python dependencies
│
├── frontend/
│   ├── src/app/
│   │   ├── page.tsx           # Main app (client component)
│   │   ├── layout.tsx         # Root layout with metadata
│   │   ├── globals.css        # Tailwind + custom animations
│   │   ├── components/
│   │   │   ├── ResumeUpload.tsx    # PDF upload / text paste
│   │   │   ├── JobInput.tsx        # URL or manual job input
│   │   │   ├── MatchScore.tsx      # Circular score visualization
│   │   │   ├── SkillsList.tsx      # Strong matches & skill gaps
│   │   │   ├── CoverLetter.tsx     # Cover letter display + export
│   │   │   ├── EditableResume.tsx  # Click-to-edit resume + PDF export
│   │   │   ├── ExportButtons.tsx   # Copy / download buttons
│   │   │   └── Toast.tsx           # Toast notifications
│   │   └── utils/
│   │       └── resumeParser.ts     # Plain-text resume parser
│   ├── next.config.ts         # Security headers
│   └── package.json
│
└── matchcraft.png             # Screenshot
```

---

## Quick Start (Docker)

The fastest way to run MatchCraft — no Python or Node.js installation needed.

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) and [Docker Compose](https://docs.docker.com/compose/install/)
- [OpenRouter API key](https://openrouter.ai) (free)

### 1. Clone and configure

```bash
git clone https://github.com/your-username/matchcraft.git
cd matchcraft

# Add your OpenRouter API key
echo "OPENROUTER_API_KEY=your_key_here" > backend/.env
```

### 2. Build and run

```bash
docker compose up --build
```

That's it. Open [http://localhost:3000](http://localhost:3000).

To stop:

```bash
docker compose down
```

---

## Manual Setup (without Docker)

### Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **OpenRouter API key** — get one free at [openrouter.ai](https://openrouter.ai)

### 1. Clone the repository

```bash
git clone https://github.com/your-username/matchcraft.git
cd matchcraft
```

### 2. Backend setup

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure environment
cp .env.example .env
# Edit .env and add your OpenRouter API key
```

Create a `.env` file in `backend/`:

```env
OPENROUTER_API_KEY=your_openrouter_api_key_here
```

Start the backend:

```bash
python main.py
```

The API runs at `http://localhost:8000`.

### 3. Frontend setup

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
echo "NEXT_PUBLIC_API_URL=http://localhost:8000" > .env.local

# Start dev server
npm run dev
```

The app runs at `http://localhost:3000`.

---

## API Endpoints

| Method | Path              | Rate Limit | Description                              |
| ------ | ----------------- | ---------- | ---------------------------------------- |
| GET    | `/`               | —          | Health check                             |
| POST   | `/analyze`        | 10/min     | Synchronous job analysis                 |
| POST   | `/analyze/stream` | 10/min     | Streaming analysis via SSE               |
| POST   | `/resume/parse`   | 20/min     | Extract text from uploaded PDF           |
| POST   | `/resume/pdf`     | 20/min     | Generate PDF from structured resume data |

### POST `/analyze/stream`

**Request:**

```json
{
  "url": "https://example.com/job-posting",
  "resume_text": "ERVEN IDJAD\n..."
}
```

Or with manual text:

```json
{
  "text": "Software Engineer - We are looking for...",
  "resume_text": "ERVEN IDJAD\n..."
}
```

**SSE Events:**

- `event: progress` — status updates ("Scraping job posting...", "Analyzing skills...")
- `event: result` — JSON payload with full analysis
- `event: error` — error message

### POST `/resume/parse`

**Request:** `multipart/form-data` with a `file` field (PDF only, max 10 MB)

**Response:**

```json
{
  "text": "Extracted resume text..."
}
```

### POST `/resume/pdf`

**Request:** JSON with structured resume data (name, contact, sections with entries and bullets)

**Response:** PDF file download

---

## LLM Model Fallback

MatchCraft uses OpenRouter's free-tier models with automatic fallback. If a model is rate-limited (429), it retries twice with backoff, then moves to the next model:

| Priority | Model                                     | Notes                         |
| -------- | ----------------------------------------- | ----------------------------- |
| 1        | meta-llama/llama-3.3-70b-instruct:free    | Best writing quality          |
| 2        | google/gemma-3-27b-it:free                | Best JSON compliance          |
| 3        | mistralai/mistral-small-3.1-24b-instruct:free | Fast and concise          |
| 4        | stepfun/step-3.5-flash:free               | 196B MoE, reliable            |
| 5        | nvidia/nemotron-3-nano-30b-a3b:free       | Good balance                  |
| 6        | nousresearch/hermes-3-llama-3.1-405b:free | Powerful fallback             |
| 7        | arcee-ai/trinity-large-preview:free       | Last resort                   |

Each model gets 2 retry attempts with 2s/5s backoff before falling to the next.

---

## Security

- **SSRF Protection** — URL validation blocks private IP ranges and validates DNS resolution before scraping
- **Rate Limiting** — per-IP rate limits on all endpoints via slowapi
- **Input Validation** — Pydantic validators enforce URL scheme (http/https), max lengths (50K chars), and required fields
- **File Upload Security** — 10 MB size limit, PDF-only content type validation
- **Security Headers** — `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` on both frontend and backend
- **CORS** — configurable allowed origins via `CORS_ORIGINS` env var
- **Error Sanitization** — generic error messages to users, detailed logging server-side only

---

## Environment Variables

### Backend (`backend/.env`)

| Variable           | Required | Description                        |
| ------------------ | -------- | ---------------------------------- |
| `OPENROUTER_API_KEY` | Yes    | Your OpenRouter API key            |
| `CORS_ORIGINS`     | No       | Comma-separated allowed origins (default: `http://localhost:3000`) |

### Frontend (`frontend/.env.local`)

| Variable               | Required | Description                          |
| ---------------------- | -------- | ------------------------------------ |
| `NEXT_PUBLIC_API_URL`  | No       | Backend URL (default: `http://localhost:8000`) |

---

## Scripts

### Backend

```bash
python main.py              # Start the FastAPI server
python test_models.py       # Benchmark all LLM models
```

### Frontend

```bash
npm run dev                 # Start development server
npm run build               # Production build
npm run start               # Start production server
npm run lint                # Run ESLint
```

---

## License

MIT
