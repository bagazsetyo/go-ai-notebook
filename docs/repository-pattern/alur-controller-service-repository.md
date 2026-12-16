# Alur controller, service, dan repository

Sesudah menjalankan request di [latihan API notebook dan note](../http/mencoba-api-notebook-dan-note.md), kita bisa mengikuti perjalanannya di kode Go. Contoh di bab ini adalah `POST /api/notebook/v1`. Untuk petunjuk membuat file, dependency, contoh fungsi Go, dan registrasi route secara berurutan, baca [membuat API notebook](../http/membuat-api-notebook.md).

## Tiga tanggung jawab

| Bagian | Tugas dalam proyek ini | File contoh |
| --- | --- | --- |
| Controller | Membaca request HTTP, memvalidasi input, memanggil service, mengirim respons JSON. | [`notebook_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/notebook_controller.go) |
| Service | Menjalankan langkah fitur: membuat ID dan waktu, menyusun entity, lalu meminta repository menyimpan data. | [`notebook_service.go`](../../ai-notetaking-course-template-be-main/internal/service/notebook_service.go) |
| Repository | Menjalankan SQL dan mengubah baris database menjadi entity Go. | [`notebook_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/notebook_repository.go) |

Alurnya:

```text
POST /api/notebook/v1
  → notebookController.Create
  → notebookService.Create
  → notebookRepository.Create
  → PostgreSQL: INSERT INTO notebook
  → data.id dikirim kembali sebagai JSON
```

## Mengikuti `Create` dari request

Di [`notebook_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/notebook_controller.go), `RegisterRoutes` mendaftarkan `POST /notebook/v1` ke fungsi `Create`. Awalan `/api` ditambahkan di [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go), sehingga URL lengkapnya `/api/notebook/v1`.

Fungsi controller membaca JSON ke `dto.CreateNotebookRequest`, memvalidasi `name`, lalu memanggil `c.service.Create(ctx.Context(), &req)`. Bentuk request dan response ada di [`notebook_dto.go`](../../ai-notetaking-course-template-be-main/internal/dto/notebook_dto.go). DTO adalah bentuk data yang dipakai di batas API; `entity.Notebook` adalah bentuk data yang dipakai saat bekerja dengan database.

Service membuat `uuid.New()`, mengambil waktu `CreatedAt`, menyusun `entity.Notebook`, lalu memanggil `c.notebookRepository.Create(ctx, notebook)`. Jika repository mengembalikan error, service meneruskannya. Jika berhasil, service mengembalikan `CreateNotebookResponse` berisi ID baru.

Repository menjalankan `INSERT INTO notebook (...) VALUES ($1, $2, ...)`. Nilai `notebook.Id`, `notebook.Name`, dan field lain dikirim sebagai parameter query. Repository menerima koneksi database melalui `NewNotebookRepository(db)`; service menerima repository melalui `NewNotebookService(...)`. Perakitan objek tersebut dilakukan di `cmd/rest/main.go`.

## Membaca data dengan `GetAll`

Pada `GET /api/notebook/v1`, controller memanggil `notebookService.GetAll`. Service mengambil daftar notebook lewat `notebookRepository.GetdAll`, mengumpulkan ID-nya, lalu mengambil note lewat `noteRepository.GetByNotebookIds`. Hasil note dikelompokkan berdasarkan `notebook_id` dan dimasukkan ke field `notes` di respons setiap notebook.

Di repository, `GetByNotebookIds` memakai `WHERE notebook_id = ANY($1::uuid[])`. Parameter ID dikonversi menjadi `pgtype.UUID` sebelum dikirim ke `pgx`. Jika daftar ID kosong, repository langsung mengembalikan slice kosong. Inilah alasan satu request `get-all.http` bisa menampilkan notebook beserta note di dalamnya.

## Kenapa dipisah?

Controller tidak perlu menulis SQL, dan repository tidak perlu memahami format respons HTTP. Service menjadi tempat alur fitur yang memakai satu atau lebih repository. Interface seperti `INotebookRepository` menyatakan operasi yang dibutuhkan service; implementasi SQL-nya berada dalam `notebookRepository`.

Untuk latihan membaca kode, jalankan [`notebook/create.http`](../../rest-api/notebook/create.http), lalu telusuri tiga fungsi `Create` dalam urutan pada diagram. Setelah itu, baca [transaksi dan `UsingTx`](transaksi-dan-using-tx.md) untuk melihat alur saat beberapa query harus berhasil bersama.
