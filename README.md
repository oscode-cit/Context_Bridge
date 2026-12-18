# ContextBridge

**Peer knowledge handoff system for technical clubs.**

ContextBridge is an AI-powered platform that interviews outgoing club members, converts their answers into a searchable semantic knowledge base, and lets incoming members ask questions in plain language and receive answers with source citations.

The MVP has three phases:

1. **Capture** — AI interviews outgoing members.
2. **Structure** — Transcripts are cleaned, chunked, embedded, and stored.
3. **Retrieve** — New members query the knowledge base and get cited answers.

ContextBridge runs on a **free, self-hostable stack** with **$0 recurring API and hosting cost**.

---

## Table of Contents

- [Why ContextBridge](#why-contextbridge)
- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Contracts](#contracts)
- [Team and Ownership](#team-and-ownership)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Security and Privacy](#security-and-privacy)
- [Contributing](#contributing)
- [License](#license)

---

## Why ContextBridge

Technical clubs lose institutional knowledge every year because documentation is inconsistent, onboarding is informal, and senior members graduate with practical knowledge that was never written down. New members repeat mistakes, rebuild workflows, and spend months catching up.

ContextBridge turns informal handover conversations into durable, searchable memory.

---

## Features

- **AI-based adaptive interviews** with a coverage checklist
- **Consent capture and revocation** before any interview
- **Transcript cleaning, PII redaction, semantic chunking, and embedding**
- **Semantic search** over a local vector database
- **Cited answers** with source attribution to chunks and interviews
- **Abstention** when the knowledge base does not contain an answer
- **Admin dashboard** for interviews, chunks, queries, and low-confidence answers
- **Knowledge graph data model** (entities and relations)
- **Open-source, modular, and self-hostable**
- **No paid APIs** in the MVP path

---

## Architecture

```
Next.js Frontend
      |
      | HTTPS / REST
      v
FastAPI Backend
  Auth . Interview . Processing . Query
      |            |             |
      v            v             v
  Ollama       Embedding     PostgreSQL
  Local LLM    Model         + pgvector
```

See `docs/architecture.md` for the full diagram and component responsibilities.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Frontend | Next.js, React, Tailwind CSS |
| Backend | FastAPI (Python) |
| Database | PostgreSQL with pgvector |
| LLM | Ollama with open models (Llama 3.2 3B default; Qwen 2.5 7B upgrade) |
| LLM fallback | Free-tier Gemini or Groq through a router |
| Embeddings | Local sentence-transformers (all-MiniLM-L6-v2, 384 dims) |
| Reranking | Optional local cross-encoder |
| Transcription | Whisper server (post-MVP) |
| Frontend hosting | Cloudflare Pages free tier |
| Backend hosting | Lab machine with Docker Compose; Render free fallback |
| Database hosting | Supabase free tier or self-hosted |
| CI/CD | GitHub Actions |
| Containers | Docker and Docker Compose |
| Knowledge graph | Graphmind or Apache HugeGraph (post-MVP) |

---

## Project Structure

```
contextbridge/
├── docs/                 Project documentation
├── contracts/            Frozen API, schemas, and mock data
├── frontend/             Next.js web app (one codebase, two owners)
├── backend/              FastAPI backend (three domains)
├── evaluation/           Labeled questions and evaluation harness
├── scripts/              Seed, keep-alive, contract-check scripts
├── .github/workflows/    CI/CD pipelines
└── deploy/               Docker and Cloudflare Tunnel configs
```

Empty folders contain a `.gitkeep` file so git tracks them. When you add your first real file to a folder, delete that folder's `.gitkeep` in the same commit.

---

## Contracts

All work is **contract-first**. API, data, and mock contracts live in `contracts/` and are frozen before parallel implementation begins.

| File | Owner | Consumers |
|---|---|---|
| `contracts/openapi.yaml` | M5 | All members |
| `contracts/schemas/consent.json` | M3 | M4, M2 |
| `contracts/schemas/interview.json` | M4 | M2 |
| `contracts/schemas/transcript.json` | M4 | M5, M2 |
| `contracts/schemas/chunk.json` | M4 | M5, M2 |
| `contracts/schemas/embedding.json` | M4 | M5 |
| `contracts/schemas/entity.json` | M4 | M2 |
| `contracts/schemas/query.json` | M5 | M1 |
| `contracts/schemas/answer.json` | M5 | M1, M2 |
| `contracts/schemas/citation.json` | M5 | M1, M2 |
| `contracts/mocks/*.json` | Producers | M1 (mock server) |
| `evaluation/labeled_questions.json` | M5 | M5, M4 |

### Contract rules

- IDs are UUID v4 strings; never integers.
- Timestamps are ISO-8601 UTC.
- Wire format uses `snake_case`; frontend internal variables use `camelCase`.
- Optional fields are omitted unless the schema allows null.
- Enum values are fixed in the schema.
- Mock data must not contain real personal data.
- Any change to `contracts/` requires a PR reviewed by the producing member and every consuming member.
- `scripts/check_contracts.py` validates mock files against schemas in CI.

---

## Team and Ownership

The frontend is **one codebase** owned by **two members**. The backend is split into **three independent domains**. No member owns both a large frontend area and a large backend area.

| Member | Role | Ownership |
|---|---|---|
| **M1** | Frontend Core Lead | App shell, design system, auth, clubs, admin, query UI, API client, mock server, feature flags, frontend setup docs |
| **M2** | Frontend Features Lead | Interview UI, transcript and summary UI, knowledge browser, privacy views, frontend test suite, accessibility |
| **M3** | Backend — Identity, Admin, Privacy | Auth, RBAC, clubs, projects, audit logs, consent, deletion cascade, migrations, privacy docs |
| **M4** | Backend — Interview and Knowledge Structuring | Interview engine, checklist, prompts, transcript, cleaning, chunking, embeddings, entities, async worker |
| **M5** | Backend — Retrieval, Evaluation, DevOps, Integration | Retrieval, citations, abstention, evaluation harness, Docker, CI/CD, staging, integration, security checklist |

### Ownership rules

- M1 and M2 never edit the same file in the same PR.
- M1 owns shared UI components and the API client; M2 consumes them.
- Backend members never edit `frontend/`.
- Frontend members never own backend tables or services.
- Each backend table has exactly one owner; cross-domain access goes through APIs.
- Contract changes require a contract PR reviewed by producer and consumer.

---

## Getting Started

### Current local implementation

The repository now includes a runnable FastAPI API and Next.js web app. The API uses SQLite for local development; Docker Compose stores its database in a named volume.

```powershell
# From the repository root, with Docker Desktop running
docker compose -f deploy/docker-compose.yml up --build
```

Open `http://localhost:3000` for the web app and `http://localhost:8000/docs` for the API. The first account registered is the initial administrator. Create a club from **Clubs & projects** before starting a handover. Invitees must register first; club admins can then add an existing account to a club. For local AI interview prompts and grounded answer generation, install and start Ollama on the host, then pull `llama3.2:3b`; without it, the API uses its scripted interview questions and excerpt based answer fallback.

For separate development servers, install `backend/requirements.txt`, run `uvicorn app.main:app --reload --port 8000` from `backend/`, then run `npm install` and `npm run dev` from `frontend/`. Copy the `.env.example` files when configuring local settings. Set a unique `JWT_SECRET` outside local development.

The local implementation is still an MVP: retrieval uses lexical ranking rather than vector embeddings, entity extraction is rule based, deletion is immediate in the local SQLite store, and the dashboard includes illustrative summary metrics. Review the security, migration, and deployment requirements before using it with real club data.

### Prerequisites

- Git
- Node.js 18+ (for frontend development)
- Python 3.11+ (for backend development)
- Docker and Docker Compose (for running the full stack)
- Ollama (for local LLM inference)

### Clone

```
git clone <repo-url>
cd Context_Bridge
```

### Install Ollama and pull the default model

```
ollama pull llama3.2:3b
ollama serve
```

### Backend

```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

API docs will be available at http://localhost:8000/docs.

### Frontend

```
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Frontend will be available at http://localhost:3000.

### Full stack with Docker

```
docker compose up --build
```

---

## Environment Variables

Each member's `.env.example` will be added when that domain is implemented. Never commit `.env` files. Only `.env.example` belongs in the repo.

Planned shared variables:

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | Backend | PostgreSQL connection string |
| `JWT_SECRET` | Backend | Session token signing |
| `OLLAMA_BASE_URL` | Backend | Local LLM endpoint |
| `OLLAMA_MODEL` | Backend | Default model |
| `EMBEDDING_MODEL` | Backend | Embedding model name |
| `RETRIEVAL_TOP_K` | Backend | Number of chunks to retrieve |
| `ABSTAIN_THRESHOLD` | Backend | Minimum similarity to answer |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend | Backend URL |
| `NEXT_PUBLIC_USE_MOCKS` | Frontend | Switch between mock and real APIs |

---

## Development Workflow

1. Pull latest `main`.
2. Create a feature branch:
   ```
   git checkout -b feat/<area>/<short-description>
   ```
3. Implement, test locally, run linters.
4. Open a pull request.
5. Request review from a member of another workstream.
6. Address feedback, ensure CI is green.
7. Squash merge into `main`.

### Branch naming

- `feat/<area>/<short-description>`
- `fix/<area>/<short-description>`
- `contract/<change>`
- `docs/<area>/<short-description>`

### Definition of Done

A work package is done when:

- It matches the frozen contract.
- Unit and integration tests pass locally.
- It runs in Docker Compose.
- It works against mocks before real dependencies exist.
- It contains no PII in logs.
- It is documented in the relevant README section.
- It is demoed at the weekly sync.
- Another member has reviewed the PR.

---

## Testing

Commands will be added by each member as their test suites are implemented.

Planned commands:

```
# Backend
cd backend
pytest

# Frontend
cd frontend
npm test

# Contract validation
python scripts/check_contracts.py
```

---

## Security and Privacy

- **Consent is mandatory** before an interview starts.
- **PII is redacted** before embedding and before chunks are stored.
- **Consent revocation deletes** transcript, chunks, embeddings, and citations.
- **Past citations to deleted sources** are replaced with `source removed`.
- **Passwords are hashed** and sessions expire.
- **Audit logs** record sensitive actions.
- **No PII in logs.** Logging middleware enforces redaction.

Detailed privacy design lives in `docs/privacy.md`.

---

## Contributing

1. Read the PRD and the relevant contract files.
2. Check the directory ownership tree before creating files.
3. Open an issue or contract PR before making changes that affect other members.
4. Keep PRs small and scoped to one workstream.
5. Include tests for new behavior.
6. Follow the JSON and contract rules.

---

## License

This project is open-source. See `LICENSE` for the full text.

---

## Acknowledgments

ContextBridge is built to solve a problem that every technical club and student-led team faces: the annual loss of institutional knowledge when senior members graduate. It is designed to be free, self-hostable, and easy to contribute to.
