# Noteworthy

A full stack note workspace built while learning Go. Notes live in PostgreSQL, and semantic search uses Gemini embeddings stored with pgvector. The interface is built with React and TypeScript.

> This project began from a BWA course template and has been extended as a hands-on learning project. The backend learning notes are written in Indonesian in [docs/](docs/README.md).

## Preview

The recording shows the running React app and Go API: browse a notebook, open a note, then search for "cara memasak nasi goreng" and open the first result.

![Noteworthy notebook and semantic search demo](docs/assets/workspace-demo.gif)

[Watch the short MP4 video](docs/assets/workspace-demo.mp4)

<details>
<summary>View screenshots</summary>

### Workspace

![Noteworthy workspace with notebooks and recent notes](docs/assets/workspace-overview.jpg)

### Note editor

![Go note open in the editor](docs/assets/note-editor.jpg)

### Semantic search

![Search results ranked by vector similarity](docs/assets/semantic-search.jpg)

</details>

## What you can try

| Capability | Status | Where to look |
| --- | --- | --- |
| Nested notebooks, note creation, editing, moving, and soft deletion | Implemented with Go APIs | [Controllers](ai-notetaking-course-template-be-main/internal/controller/) and [services](ai-notetaking-course-template-be-main/internal/service/) |
| Semantic search over notes | Implemented with Gemini embeddings and pgvector | [Search service](ai-notetaking-course-template-be-main/internal/service/note_service.go), [vector query](ai-notetaking-course-template-be-main/internal/repository/note_embedding_repository.go) |
| Background embedding after note changes | Implemented with Watermill GoChannel | [Publisher](ai-notetaking-course-template-be-main/internal/service/publisher_service.go) and [consumer](ai-notetaking-course-template-be-main/internal/service/consumer_service.go) |
| Markdown editor and semantic search interface | Connected to the Go API | [React app](ai-notetaking-course-template-fe-main/src/App.tsx) |
| Chat dialog | Local UI demo using keyword matching | [Chat component](ai-notetaking-course-template-fe-main/src/components/ai-chat-dialog.tsx) |

## Architecture

```mermaid
flowchart LR
    UI[React workspace] --> API[Fiber HTTP API]
    API --> S[Go services]
    S --> R[pgx repositories]
    R --> PG[(PostgreSQL + pgvector)]
    S --> P[Watermill publisher]
    P --> C[GoChannel consumer]
    C --> G[Gemini embedding API]
    C --> R
```

The note service stores the note and publishes its ID. The consumer reads the latest note, builds an embedding document, calls Gemini, and replaces the active vector in a database transaction. Search embeds a query with `RETRIEVAL_QUERY`, orders vectors by cosine similarity, then returns matching notes in that order. See the [walkthrough](docs/gemini-embedding/cara-semantic-search.md) and [REST Client requests](rest-api/README.md).

## Tech stack

- **Backend:** Go 1.25 module, Fiber v2, pgx, Watermill GoChannel.
- **Data and search:** PostgreSQL, pgvector, Gemini `gemini-embedding-001` via the Go HTTP client.
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Radix UI.

## Run locally

1. Prepare PostgreSQL with pgvector. For a **new, empty database**, follow [database setup](docs/setup/database.md) and its example [schema](docs/setup/schema.sql). Keep an existing database and its data intact.
2. In `ai-notetaking-course-template-be-main`, copy `.env.example` to `.env`, then set your database URL, topic name, and Gemini API key. Run `go mod download` and `go run ./cmd/rest`. The API listens on `http://localhost:3000`.
3. In `ai-notetaking-course-template-fe-main`, copy `.env.example` to `.env`, run `npm install`, then `npm run dev`. Open the URL printed by Vite.
4. Try [`GET /`](rest-api/health.http), create a notebook and a note with the [`.http` requests](rest-api/), then search for the note by meaning.

The detailed route-by-route learning path begins at [Start from zero](docs/setup/mulai-dari-nol.md). The frontend has its own [setup notes](ai-notetaking-course-template-fe-main/README.md).

## Engineering notes

- `UsingTx` binds repository calls to a pgx transaction; the transaction itself commits or rolls back. See [the transaction guide](docs/repository-pattern/transaksi-dan-using-tx.md).
- GoChannel is an in-process message transport. Pending messages do not survive a server restart, and storing a note plus publishing a message is not atomic. See [its limits](docs/publisher-consumer/watermill-gochannel.md).
- Search returns up to five active embeddings and currently has no similarity threshold. A small library may therefore return notes that are only loosely related to the query.
- The chat dialog is a UI prototype. Semantic search is the Gemini-backed feature; chat responses are generated locally from matching words in loaded notes.

## Repository map

| Path | Purpose |
| --- | --- |
| [`ai-notetaking-course-template-be-main/`](ai-notetaking-course-template-be-main/) | Go HTTP server, services, repositories, embeddings |
| [`ai-notetaking-course-template-fe-main/`](ai-notetaking-course-template-fe-main/) | React notebook workspace |
| [`rest-api/`](rest-api/) | File-based HTTP requests for VS Code REST Client |
| [`docs/`](docs/README.md) | Practical backend learning guide |
