# Menyiapkan PostgreSQL dan pgvector

Backend membuka koneksi PostgreSQL saat startup melalui [`ConnectDB`](../../ai-notetaking-course-template-be-main/pkg/database/connection.go). Karena itu, server proyek memerlukan database yang dapat diakses meskipun kamu baru akan mencoba `GET /`.

## 1. Pasang PostgreSQL dan pgvector

Siapkan PostgreSQL dan pastikan ekstensi `vector` tersedia pada server PostgreSQL yang sama. Cara memasang pgvector di Windows, Docker, atau layanan PostgreSQL terkelola bergantung pada pilihanmu; ikuti [petunjuk resmi pgvector](https://github.com/pgvector/pgvector#installation). `CREATE EXTENSION vector` hanya bisa berhasil jika ekstensi sudah terpasang pada server.

Jika memakai `psql`, pastikan `psql --version` dapat dijalankan dari terminal. Kamu juga boleh menjalankan perintah SQL di pgAdmin atau query editor database yang dipakai.

## 2. Buat database baru untuk latihan

Contoh dengan user PostgreSQL `postgres`:

```powershell
psql -U postgres -d postgres -c "CREATE DATABASE ai_notetaking;"
```

Ganti user dan nama database sesuai lingkunganmu. Perintah ini hanya untuk database baru; gunakan database yang sudah ada jika proyekmu sebelumnya telah berjalan dan berisi data latihan.

## 3. Buat tabel untuk instalasi baru

File [`schema.sql`](schema.sql) berisi schema **latihan** yang disusun dari entity dan query SQL pada kode Go saat ini: tabel `notebook`, `note`, dan `note_embedding`. File ini **bukan migration historis proyek**. Jalankan hanya pada database kosong, bukan database yang sudah memuat data atau schema sebelumnya.

Dari folder backend:

```powershell
psql -U postgres -d ai_notetaking -f ../docs/setup/schema.sql
```

Tabel `note_embedding` memakai tipe `vector` tanpa ukuran tetap agar sesuai dengan panjang vector yang dikembalikan model saat ini. Pgvector mendukung deklarasi `vector` seperti ini; lihat [dokumentasi pgvector](https://github.com/pgvector/pgvector#can-i-store-vectors-with-different-dimensions-in-the-same-column). Query yang ada menggunakan jarak cosine (`<=>`) dan belum membuat indeks vector.

Kalau muncul `type "vector" does not exist`, pasang ekstensi pgvector pada server yang benar, lalu jalankan `CREATE EXTENSION IF NOT EXISTS vector;` di database tersebut. Kalau muncul `relation ... already exists`, database itu tidak kosong; jangan ulangi schema latihan pada data yang ingin dipertahankan.

## 4. Atur `.env`

Di folder backend, isi `.env` dengan nilai sesuai lingkungan. Contoh ini hanya format, bukan kredensial sungguhan:

```dotenv
DB_CONNECTION_STRING=postgres://postgres:password-lokal@localhost:5432/ai_notetaking?sslmode=disable
EMBED_NOTE_CONTENT_TOPIC_NAME=embed-note
GOOGLE_GEMINI_API_KEY=isi-api-key-milikmu
```

`godotenv.Load()` di `cmd/rest/main.go` membaca file `.env` saat proses dimulai. `ConnectDB` membaca `DB_CONNECTION_STRING`, lalu melakukan `Ping`; kesalahan URL, password, port, atau server database akan menghentikan startup. `EMBED_NOTE_CONTENT_TOPIC_NAME` dipakai bersama oleh publisher dan consumer. `GOOGLE_GEMINI_API_KEY` dipakai saat membuat embedding dan semantic search.

Setelah `.env` dan schema siap, jalankan `go run ./cmd/rest`, lalu kirim request [`GET /`](../../rest-api/health.http). Berikutnya coba [API notebook dan note](../http/mencoba-api-notebook-dan-note.md).
