# Peta belajar AI Notetaking

Dokumentasi ini adalah panduan belajar backend Go proyek AI Notetaking. Ikuti dari setup server, database, dan route pertama; lanjutkan ke API notebook/note, transaksi, publisher–consumer, embedding, lalu semantic search. Tiap modul menunjuk file kode asli dan menyediakan contoh yang bisa dicoba.

## Urutan belajar

| Urutan | Modul | Yang akan dipelajari | Panduan |
| --- | --- | --- | --- |
| 0 | Setup backend | Go, dependency, PostgreSQL/pgvector, `.env`, server Fiber, dan `GET /` | [mulai-dari-nol.md](setup/mulai-dari-nol.md), [database.md](setup/database.md), [schema.sql](setup/schema.sql) |
| 1 | HTTP dan REST Client | Method, URL, body JSON, controller, serta membuat API notebook dan note | [dasar-http.md](http/dasar-http.md), [membuat-api-notebook.md](http/membuat-api-notebook.md), [membuat-api-note.md](http/membuat-api-note.md), [mencoba-api-notebook-dan-note.md](http/mencoba-api-notebook-dan-note.md) |
| 2 | Repository pattern | Alur controller → service → repository, query database, serta transaksi dan `UsingTx` | [alur-controller-service-repository.md](repository-pattern/alur-controller-service-repository.md), [transaksi-dan-using-tx.md](repository-pattern/transaksi-dan-using-tx.md) |
| 3 | Publisher dan consumer | Pesan, topic, Watermill GoChannel, proses embedding di background, dan batasan antrean dalam memori | [alur-pesan.md](publisher-consumer/alur-pesan.md), [watermill-gochannel.md](publisher-consumer/watermill-gochannel.md), [praktik-publisher-consumer.md](publisher-consumer/praktik-publisher-consumer.md) |
| 4 | Gemini embedding | Cara membuat vector dari note, perbedaan `RETRIEVAL_DOCUMENT` dan `RETRIEVAL_QUERY`, serta menyimpan vector dengan pgvector | [cara-embedding.md](gemini-embedding/cara-embedding.md) |
| 5 | Semantic search | Mengubah pertanyaan menjadi vector, mengurutkan note berdasarkan kemiripan, dan memahami `LIMIT` serta hasil kosong | [cara-semantic-search.md](gemini-embedding/cara-semantic-search.md) |

## Peta alur fitur

```text
Buat/ubah note
  → note_service menyimpan note
  → publisher mengirim ID note
  → consumer mengambil note dan meminta embedding ke Gemini
  → note_embedding_repository menyimpan vector di PostgreSQL

Kirim request pencarian lewat REST Client
  → POST /api/note/v1/semantic-search
  → Gemini membuat vector untuk pertanyaan
  → repository mengurutkan vector note berdasarkan kemiripan
  → API mengembalikan data note sesuai urutan
```

## Bahan praktik yang sudah tersedia

- Request notebook dan note: [`rest-api/notebook`](../rest-api/notebook/) dan [`rest-api/note`](../rest-api/note/).
- Request untuk mengecek API key Gemini: [`rest-api/gemini/test-api-key.http`](../rest-api/gemini/test-api-key.http).
- Request semantic search: [`rest-api/note/semantic-search.http`](../rest-api/note/semantic-search.http).
- Implementasi backend: [`internal/controller`](../ai-notetaking-course-template-be-main/internal/controller/), [`internal/service`](../ai-notetaking-course-template-be-main/internal/service/), [`internal/repository`](../ai-notetaking-course-template-be-main/internal/repository/), dan [`pkg/embedding`](../ai-notetaking-course-template-be-main/pkg/embedding/).

> Mulai dari [setup backend](setup/mulai-dari-nol.md), lalu ikuti tabel dari atas ke bawah. Route pertama yang bisa dipanggil ada di [`rest-api/health.http`](../rest-api/health.http). Dokumentasi ini berfokus pada backend Go.
