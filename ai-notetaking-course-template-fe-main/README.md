# Noteworthy frontend

A React workspace for the Go notebook API. It supports nested notebooks, note editing with Markdown preview, and semantic search. The layout is responsive: the library becomes a drawer on narrow screens.

## Start locally

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

`VITE_API_BASE_URL` in `.env` should point to the Go server, normally `http://localhost:3000`. Start the backend first using the [root setup guide](../README.md). The Vite terminal prints the frontend URL.

## Interface scope

| Feature | Data source |
| --- | --- |
| Notebook and note CRUD, moving notes/notebooks | Go HTTP API |
| Semantic search | Go API backed by Gemini embeddings and pgvector |
| Chat dialog | Local UI demo with keyword matching; no chat API |

The search shortcut is **Ctrl+K** on Windows/Linux or **⌘K** on macOS. Notes are saved with the **Save** button or **Ctrl+S** in the editor. The backend learning guide is in [docs/](../docs/README.md).
