# Membuat API notebook dari route sampai SQL

Bab ini membedah implementasi `POST /api/notebook/v1` langkah demi langkah. Kode yang ditampilkan adalah bagian inti dari file yang **sudah ada** di backend. Jika sedang mengikuti repo ini, baca dan bandingkan file tersebut; kamu tidak perlu membuat class atau file yang sama untuk kedua kalinya.

Sebelum mulai, pastikan [server dan database](../setup/mulai-dari-nol.md) sudah siap dan `GET /` berhasil.

## 1. Dependency dan bentuk folder

Proyek mencatat Fiber v2, UUID, dan pgx di `go.mod`. Untuk membuat module baru dengan versi yang sama:

```powershell
go mod init ai-notetaking-be
go get github.com/gofiber/fiber/v2@v2.52.8
go get github.com/google/uuid@v1.6.0
go get github.com/jackc/pgx/v5@v5.9.2
```

**Pada repo ini**, cukup `go mod download` karena module dan dependency sudah ada. File yang akan diikuti:

```text
internal/dto/notebook_dto.go
internal/entity/notebook_entity.go
internal/controller/notebook_controller.go
internal/service/notebook_service.go
internal/repository/notebook_repository.go
pkg/database/connection.go
cmd/rest/main.go
```

## 2. Tentukan JSON masuk dan keluar

Di [`internal/dto/notebook_dto.go`](../../ai-notetaking-course-template-be-main/internal/dto/notebook_dto.go):

```go
type CreateNotebookRequest struct {
    Name     string     `json:"name" validate:"required"`
    ParentId *uuid.UUID `json:"parent_id"`
}

type CreateNotebookResponse struct {
    Id uuid.UUID `json:"id"`
}
```

`name` wajib diisi. `parent_id` berbentuk pointer agar JSON `null` dapat berarti tidak punya notebook induk. Respons hanya mengembalikan ID baru. Tipe penyimpanan di [`internal/entity/notebook_entity.go`](../../ai-notetaking-course-template-be-main/internal/entity/notebook_entity.go) punya field tambahan seperti `CreatedAt`, `DeletedAt`, dan `IsDeleted`.

## 3. Terima request di controller

Di [`internal/controller/notebook_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/notebook_controller.go), route dan fungsi `Create` bekerja seperti ini:

```go
func (c *notebookController) RegisterRoutes(r fiber.Router) {
    h := r.Group("/notebook/v1")
    h.Post("", c.Create)
    // Route GET, PUT, DELETE lain didaftarkan di file yang sama.
}

func (c *notebookController) Create(ctx *fiber.Ctx) error {
    var req dto.CreateNotebookRequest
    if err := ctx.BodyParser(&req); err != nil {
        return err
    }
    if err := serverutils.ValidateRequest(req); err != nil {
        return err
    }

    res, err := c.service.Create(ctx.Context(), &req)
    if err != nil {
        return err
    }
    return ctx.JSON(serverutils.SuccessResponse("Success", res))
}
```

`BodyParser` mengisi struct dari body JSON. Validasi membaca tag `validate:"required"`. `ctx.JSON` mengirim hasil ke client. Controller menyerahkan pekerjaan membuat notebook kepada service.

## 4. Jalankan aturan fitur di service

Di [`internal/service/notebook_service.go`](../../ai-notetaking-course-template-be-main/internal/service/notebook_service.go):

```go
func (c *notebookService) Create(
    ctx context.Context, req *dto.CreateNotebookRequest,
) (*dto.CreateNotebookResponse, error) {
    notebook := &entity.Notebook{
        Id:        uuid.New(),
        Name:      req.Name,
        ParentId:  req.ParentId,
        CreatedAt: time.Now(),
        IsDeleted: false,
    }

    if err := c.notebookRepository.Create(ctx, notebook); err != nil {
        return nil, err
    }
    return &dto.CreateNotebookResponse{Id: notebook.Id}, nil
}
```

Service membuat ID dan waktu, lalu meminta repository menyimpan entity. Kalau query gagal, error dikembalikan sehingga controller tidak mengirim respons sukses.

## 5. Simpan dengan repository

Di [`internal/repository/notebook_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/notebook_repository.go):

```go
func (n *notebookRepository) Create(ctx context.Context, notebook *entity.Notebook) error {
    _, err := n.db.Exec(ctx,
        `INSERT INTO notebook
         (id, name, parent_id, created_at, updated_at, deleted_at, is_deleted)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        notebook.Id, notebook.Name, notebook.ParentId, notebook.CreatedAt,
        notebook.UpdatedAt, notebook.DeletedAt, notebook.IsDeleted,
    )
    return err
}
```

`$1` sampai `$7` adalah parameter SQL yang diisi dari argumen setelah query. Tabel `notebook` dibuat pada [schema latihan](../setup/schema.sql). `n.db` berasal dari koneksi PostgreSQL yang diberikan saat repository dibuat.

## 6. Hubungkan semuanya di `main.go`

Di [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go), urutannya adalah membuat pool database, repository, service, controller, lalu route:

```go
db := database.ConnectDB(os.Getenv("DB_CONNECTION_STRING"))
notebookRepository := repository.NewNotebookRepository(db)
noteRepository := repository.NewNoteRepository(db)
noteEmbeddingRepository := repository.NewNoteEmbeddingRepository(db)

// publisherService juga dibuat di main.go sebelum notebookService.
notebookService := service.NewNotebookService(
    notebookRepository, noteRepository, publisherService, noteEmbeddingRepository, db,
)
notebookController := controller.NewNotebookController(notebookService)

api := app.Group("/api")
notebookController.RegisterRoutes(api)
```

Potongan ini menunjukkan lokasi registrasi, bukan seluruh isi `main.go`. Grup `api` menambah awalan `/api`; grup controller menambah `/notebook/v1`; `h.Post("")` menghasilkan `POST /api/notebook/v1`.

## 7. Panggil lewat file `.http`

Jalankan [`rest-api/notebook/create.http`](../../rest-api/notebook/create.http):

```http
POST http://localhost:3000/api/notebook/v1
Content-Type: application/json

{"name":"Latihan API","parent_id":null}
```

Salin `data.id` dari respons. Gunakan ID itu pada [`show.http`](../../rest-api/notebook/show.http) dan [`update.http`](../../rest-api/notebook/update.http). Untuk memahami `GET /api/notebook/v1` yang menampilkan note di dalam tiap notebook, baca [alur controller, service, repository](../repository-pattern/alur-controller-service-repository.md).
