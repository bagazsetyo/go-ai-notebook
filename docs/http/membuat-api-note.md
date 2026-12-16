# Membuat API note dan menghubungkannya ke publisher

Setelah memahami [API notebook](membuat-api-notebook.md), API note memakai pola controller → service → repository yang sama. Perbedaannya: sebuah note memiliki `notebook_id`, dan create/update note menerbitkan pesan agar embedding dibuat ulang. File yang dibahas di bawah sudah ada di proyek; potongan kode menunjukkan bagian penting dari masing-masing file.

## 1. Bentuk request dan entity

Di [`internal/dto/note_dto.go`](../../ai-notetaking-course-template-be-main/internal/dto/note_dto.go):

```go
type CreateNoteRequest struct {
    Title      string    `json:"title" validate:"required"`
    Content    string    `json:"content"`
    NotebookId uuid.UUID `json:"notebook_id" validate:"required"`
}

type CreateNoteResponse struct {
    Id uuid.UUID `json:"id"`
}
```

ID notebook berasal dari respons `POST /api/notebook/v1`. Entity di [`internal/entity/note_entity.go`](../../ai-notetaking-course-template-be-main/internal/entity/note_entity.go) menyimpan field tambahan seperti waktu dan `IsDeleted`.

## 2. Daftarkan route dan baca body

Di [`internal/controller/note_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/note_controller.go):

```go
func (c *noteController) RegisterRoutes(r fiber.Router) {
    h := r.Group("/note/v1")
    h.Post("", c.Create)
    h.Get("/:id", c.Show)
    h.Put("/:id", c.Update)
    h.Delete("/:id", c.Delete)
    h.Post("/semantic-search", c.SemanticSearch)
}

func (c *noteController) Create(ctx *fiber.Ctx) error {
    var req dto.CreateNoteRequest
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

File asli juga mendaftarkan route `PUT /:id/move`. Grup `/api` di `cmd/rest/main.go` memberi awalan pada semua route di atas.

## 3. Simpan di repository

Di [`internal/repository/note_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/note_repository.go), fungsi `Create` menjalankan `INSERT` berparameter:

```go
_, err := n.db.Exec(ctx,
    `INSERT INTO note
     (id, title, content, notebook_id, created_at, updated_at, deleted_at, is_deleted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    note.Id, note.Title, note.Content, note.NotebookId,
    note.CreatedAt, note.UpdatedAt, note.DeletedAt, note.IsDeleted,
)
```

Kolom `notebook_id` menghubungkan note ke notebook. [Schema latihan](../setup/schema.sql) memberi foreign key ke tabel `notebook`.

## 4. Service menyimpan lalu menerbitkan pesan

Di [`internal/service/note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go), inti `Create`:

```go
note := &entity.Note{
    Id: uuid.New(), Title: req.Title, Content: req.Content,
    NotebookId: req.NotebookId, CreatedAt: time.Now(), IsDeleted: false,
}
if err := c.noteRepository.Create(ctx, note); err != nil {
    return nil, err
}

payload, err := json.Marshal(dto.PublishEmbedNoteMessage{NoteId: note.Id})
if err != nil {
    return nil, err
}
if err := c.publisherService.Publish(ctx, payload); err != nil {
    return nil, err
}
return &dto.CreateNoteResponse{Id: note.Id}, nil
```

Publisher menerima ID note saja. Consumer mengambil isi note dari database dan membuat embedding. Alur ini dijelaskan lengkap di [publisher dan consumer](../publisher-consumer/alur-pesan.md).

## 5. Registrasikan komponen di `main.go`

Setelah `db`, `noteRepository`, `noteEmbeddingRepository`, dan `publisherService` dibuat di [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go):

```go
noteService := service.NewNoteService(
    noteRepository, publisherService, noteEmbeddingRepository, db,
)
noteController := controller.NewNoteController(noteService)

api := app.Group("/api")
noteController.RegisterRoutes(api)
```

Potongan tersebut menunjukkan hubungan antarobjek. Pada `main.go` asli, variabel `api` dibuat sekali lalu dipakai oleh controller notebook dan note.

## 6. Coba API

1. Buat notebook lewat [`notebook/create.http`](../../rest-api/notebook/create.http).
2. Salin `data.id` notebook ke `notebook_id` pada [`note/create.http`](../../rest-api/note/create.http), lalu kirim.
3. Salin `data.id` note ke `@noteId` pada [`note/show.http`](../../rest-api/note/show.http) dan [`note/update.http`](../../rest-api/note/update.http).
4. Jalankan [`notebook/get-all.http`](../../rest-api/notebook/get-all.http) untuk melihat note dalam field `notes` notebook.

Saat `note/create.http` berhasil, note sudah ada di database. Embedding diproses oleh consumer; lihat [bab Gemini embedding](../gemini-embedding/cara-embedding.md) untuk proses lanjutannya.
