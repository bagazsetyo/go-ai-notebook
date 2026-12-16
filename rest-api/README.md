# REST API requests

File di folder ini bisa dijalankan langsung dari VS Code dengan extension **REST Client** (Huachao Mao).

Untuk panduan dari instalasi Go, database, route `GET /`, hingga semantic search, mulai dari [`docs/README.md`](../docs/README.md). Request pertama untuk mengecek server ada di [`health.http`](health.http).

## Menjalankan API

1. Pastikan PostgreSQL berjalan dan `DB_CONNECTION_STRING` di `ai-notetaking-course-template-be-main/.env` mengarah ke database yang benar.
2. Jalankan backend dari folder `ai-notetaking-course-template-be-main`:

   ```sh
   go run ./cmd/rest
   ```

   Server mendengarkan di `http://localhost:3000`.
3. Buka salah satu file `.http` dan klik **Send Request** di atas request.

## Urutan mencoba

Mulai dari `notebook/create.http`. Salin `id` dari respons, lalu isi variabel `notebookId` di file `show.http`, `update.http`, `move.http`, atau `delete.http`.

`parentId` pada `create.http` dan `move.http` boleh `null` untuk notebook tanpa parent. Untuk memindahkan notebook ke parent lain, gunakan UUID notebook parent yang sudah ada.

Folder `notebook` mengelompokkan request berdasarkan resource; tiap operasi punya file sendiri agar mudah dijalankan dan diedit AI.
