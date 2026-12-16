# Mulai dari nol: server Go sampai `GET /`

Panduan ini menggunakan PowerShell di Windows dan folder backend `ai-notetaking-course-template-be-main`. Kita akan menyiapkan Go, menjalankan server, lalu memanggil route `/`. Setelah itu, bab berikutnya menyiapkan database dan fitur notebook.

## 1. Siapkan alat

| Alat | Kegunaan | Cara mengecek |
| --- | --- | --- |
| Go sesuai `go.mod` (proyek ini menyatakan `go 1.25.0`) | Menjalankan dan membangun backend | `go version` |
| PostgreSQL dengan ekstensi pgvector | Menyimpan notebook, note, dan embedding | `psql --version`; detail di [setup database](database.md) |
| VS Code + extension REST Client | Menjalankan file `.http` | Buka file `.http`, cari tombol **Send Request** |
| Gemini API key | Membuat embedding saat note dibuat dan saat semantic search | Diisi ke `.env` sebelum memakai fitur embedding |

Jika Go belum tersedia, pasang dari [panduan resmi Go](https://go.dev/doc/install). Proyek ini memakai **Fiber v2** (`github.com/gofiber/fiber/v2`); jangan mengganti import contoh menjadi `/v3` karena API keduanya berbeda.

## 2. Kenali module dan dependency

Buka terminal di akar workspace, lalu:

```powershell
cd ai-notetaking-course-template-be-main
go version
go mod download
```

`go.mod` sudah ada dan nama module-nya `ai-notetaking-be`, jadi **jangan** menjalankan `go mod init` lagi di folder ini. `go mod download` mengambil versi dependency yang dicatat oleh `go.mod`/`go.sum`. Untuk proyek Go yang benar-benar kosong, urutannya adalah `go mod init nama-module`, lalu `go get github.com/gofiber/fiber/v2@v2.52.8`; pada repo ini langkah itu sudah dilakukan.

Struktur yang akan sering dibaca:

```text
ai-notetaking-course-template-be-main/
├── cmd/rest/main.go          # titik masuk, koneksi, registrasi route
├── internal/controller/      # menerima HTTP request
├── internal/dto/             # bentuk request dan response
├── internal/service/         # alur fitur
├── internal/repository/      # query SQL
├── internal/entity/          # bentuk data yang disimpan
├── pkg/database/             # koneksi PostgreSQL
└── pkg/embedding/            # HTTP request ke Gemini
```

## 3. Pahami kode server paling kecil

Untuk mencoba pola Fiber v2 tanpa database, buat folder `cmd/hello` di dalam backend, lalu buat file `cmd/hello/main.go` dengan kode berikut. Ini latihan terpisah; server proyek sebenarnya ada di [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go).

```go
package main

import (
    "log"

    "github.com/gofiber/fiber/v2"
)

func main() {
    app := fiber.New()

    app.Get("/", func(c *fiber.Ctx) error {
        return c.JSON(fiber.Map{"message": "AI Notetaking API"})
    })

    log.Fatal(app.Listen(":3000"))
}
```

`fiber.New()` membuat aplikasi. `app.Get("/", handler)` mendaftarkan handler untuk method GET pada path `/`. `c.JSON(...)` mengirim respons JSON. `app.Listen(":3000")` membuka port 3000. Proyek ini memakai handler `*fiber.Ctx`, sesuai Fiber v2 yang tercatat di `go.mod`.

Jalankan latihan dari folder backend dengan `go run ./cmd/hello`, lalu buka `http://localhost:3000/` atau kirim [`health.http`](../../rest-api/health.http). Hentikan proses dengan **Ctrl+C** sebelum menjalankan server proyek di port yang sama. Folder latihan itu bersifat opsional dan tidak dibuat otomatis oleh dokumentasi.

Route dengan respons yang sama sudah ditambahkan pada `cmd/rest/main.go` proyek ini. Karena server aslinya juga membuat koneksi PostgreSQL sebelum `Listen`, lanjutkan [setup database](database.md) sebelum menjalankannya.

## 4. Isi environment, jalankan server, panggil `/`

Di folder backend, salin contoh environment:

```powershell
Copy-Item .env.example .env
```

Ubah nilai `DB_CONNECTION_STRING` dan `GOOGLE_GEMINI_API_KEY` pada `.env` agar sesuai dengan milikmu. `EMBED_NOTE_CONTENT_TOPIC_NAME` sudah dicontohkan sebagai `embed-note`. Lihat cara menyiapkan database di [bab database](database.md). `.env` berisi rahasia lokal; jangan masukkan API key ke file `.http` atau dokumentasi.

Jalankan dari folder backend:

```powershell
go run ./cmd/rest
```

Jika berhasil, server mendengarkan pada `http://localhost:3000`. Buka [`rest-api/health.http`](../../rest-api/health.http) di VS Code, klik **Send Request**, atau buka `http://localhost:3000/` di browser. Respons yang diharapkan:

```json
{"message":"AI Notetaking API"}
```

GET `/` berbeda dari GET `/api/notebook/v1`: route pertama didaftarkan langsung ke `app`, sedangkan route notebook didaftarkan melalui grup `/api` di `main.go` dan grup `/notebook/v1` di controller.

## Jika belum berhasil

| Gejala | Periksa |
| --- | --- |
| `go` tidak dikenali | Instalasi Go dan terminal baru setelah instalasi. |
| Gagal mengunduh module | Koneksi jaringan; jalankan kembali `go mod download` dari folder backend. |
| Backend gagal sebelum mencetak pesan server berjalan | Nilai `DB_CONNECTION_STRING`, PostgreSQL aktif, nama database, dan izin koneksi. |
| `GET /` tidak terhubung | Proses `go run` masih berjalan dan port di `.http` sama dengan port server. |
| Port 3000 sudah dipakai | Hentikan proses lain di port tersebut atau ubah port pada `main.go` dan `@baseUrl` file `.http`. |

Sesudah `/` dapat dipanggil, lanjut ke [database dan schema](database.md), lalu [membuat API notebook](../http/membuat-api-notebook.md).
