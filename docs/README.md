# Peta belajar AI Notetaking

Dokumentasi ini akan menjelaskan fitur yang sudah dibuat di proyek, dari request HTTP sampai pencarian note menggunakan embedding. Saat ini baru peta belajar; isi tiap modul akan ditulis bertahap.

## Urutan belajar

| Urutan | Modul | Yang akan dipelajari | Rencana file |
| --- | --- | --- | --- |
| 1 | HTTP dan REST Client | Method, URL, body JSON, respons, dan mencoba API dari file `.http` | `http/dasar-http.md`, `http/mencoba-api-notebook-dan-note.md` |
| 2 | Repository pattern | Alur controller → service → repository, query database, serta transaksi dan `UsingTx` | `repository-pattern/alur-controller-service-repository.md`, `repository-pattern/transaksi-dan-using-tx.md` |
| 3 | Publisher dan consumer | Pesan, topic, Watermill GoChannel, proses embedding di background, dan batasan antrean dalam memori | `publisher-consumer/alur-pesan.md`, `publisher-consumer/watermill-gochannel.md` |
| 4 | Gemini embedding | Cara membuat vector dari note, perbedaan `RETRIEVAL_DOCUMENT` dan `RETRIEVAL_QUERY`, serta menyimpan vector dengan pgvector | `gemini-embedding/cara-embedding.md` |
| 5 | Semantic search | Mengubah pertanyaan menjadi vector, mengurutkan note berdasarkan kemiripan, dan memahami `LIMIT` serta hasil kosong | `gemini-embedding/cara-semantic-search.md` |
| 6 | Integrasi frontend | Memanggil API pencarian dari React, debounce input, membatalkan request lama, dan membuka hasil | `frontend/semantic-search-di-react.md` |

## Peta alur fitur

```text
Buat/ubah note
  → note_service menyimpan note
  → publisher mengirim ID note
  → consumer mengambil note dan meminta embedding ke Gemini
  → note_embedding_repository menyimpan vector di PostgreSQL

Ketik pencarian di frontend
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
- Implementasi frontend: [`App.tsx`](../ai-notetaking-course-template-fe-main/src/App.tsx) dan [`search-dialog.tsx`](../ai-notetaking-course-template-fe-main/src/components/search-dialog.tsx).

> Folder dan file modul pada tabel adalah rencana penulisan berikutnya. Mulai dari modul HTTP, lalu ikuti urutan pada tabel agar konsep berikutnya punya dasar yang jelas.
