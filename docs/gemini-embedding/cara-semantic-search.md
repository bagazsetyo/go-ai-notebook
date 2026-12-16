# Membuat semantic search dari vector

Semantic search mengurutkan note berdasarkan kedekatan makna antara pertanyaan dan dokumen note. Di proyek ini, pertanyaan diubah menjadi vector Gemini, pgvector mencari embedding note terdekat, lalu service mengambil data note untuk respons API. Siapkan embedding note terlebih dahulu melalui [bab embedding](cara-embedding.md).

## 1. Route dan request HTTP

Di [`internal/controller/note_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/note_controller.go), route didaftarkan dalam grup `/note/v1`:

```go
h := r.Group("/note/v1")
h.Post("/semantic-search", c.SemanticSearch)
```

`cmd/rest/main.go` mendaftarkan controller pada grup `/api`, jadi URL lengkapnya `POST /api/note/v1/semantic-search`. Request JSON:

```http
POST http://localhost:3000/api/note/v1/semantic-search
Content-Type: application/json

{"query":"Resep nasi goreng"}
```

File siap pakai ada di [`rest-api/note/semantic-search.http`](../../rest-api/note/semantic-search.http). REST Client meminta isi `query` saat request dikirim.

## 2. Validasi query di controller

Controller membaca `query` dari body JSON (atau parameter URL `q` bila tidak ada body), lalu menghapus spasi tepi. Bagian penting kodenya:

```go
q := ctx.Query("q")
if len(ctx.Body()) > 0 {
    var req dto.SemanticSearchRequest
    if err := ctx.BodyParser(&req); err != nil {
        return err
    }
    q = req.Query
}
q = strings.TrimSpace(q)
if q == "" {
    return fiber.NewError(fiber.StatusBadRequest, "query tidak boleh kosong")
}

res, err := c.service.SemanticSearch(ctx.Context(), q)
if err != nil {
    return err
}
return ctx.JSON(serverutils.SuccessResponse("Success", &res))
```

`&res` menjaga field `data` tetap ada meski hasil kosong. Respons kosong yang diharapkan memiliki `"data": []`.

## 3. Buat vector untuk pertanyaan

Di [`internal/service/note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go):

```go
embeddingRes, err := embedding.GetGeminiEmbedding(
    os.Getenv("GOOGLE_GEMINI_API_KEY"), search, "RETRIEVAL_QUERY",
)
if err != nil {
    return nil, err
}

noteEmbeddings, err := c.noteEmbeddingRepository.SemanticSearch(
    ctx, embeddingRes.Embedding.Values,
)
if err != nil {
    return nil, err
}
```

`RETRIEVAL_QUERY` dipakai karena teks yang masuk adalah pertanyaan. Dokumen note sebelumnya dibuat dengan `RETRIEVAL_DOCUMENT`.

## 4. Urutkan vector di repository

Di [`internal/repository/note_embedding_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/note_embedding_repository.go), SQL intinya:

```go
rows, err := n.db.Query(ctx, `
    SELECT id, note_id
    FROM note_embedding
    WHERE is_deleted = false
    ORDER BY 1 - (embedding_value <=> $1) DESC
    LIMIT 5`,
    pgvector.NewVector(embedding),
)
```

Operator `<=>` menghitung jarak cosine. `1 - jarak` adalah skor kemiripan; urutan `DESC` menaruh skor tertinggi lebih dulu. `LIMIT 5` membatasi jumlah kandidat. **Belum ada ambang kemiripan** pada query ini, jadi bila tabel berisi sedikit embedding aktif, hasil yang kurang relevan tetap dapat muncul sampai batas lima. Lihat [dokumentasi operator pgvector](https://github.com/pgvector/pgvector#querying).

## 5. Ambil note dan jaga urutannya

Repository embedding mengembalikan `note_id`, bukan judul atau isi note. Service mengumpulkan ID tersebut, lalu memanggil `noteRepository.GetByNoteIds(ctx, ids)`. Query `WHERE id = ANY($1::uuid[])` tidak menjamin urutan sama seperti daftar ID. Karena itu service membangun respons dengan mengiterasi **urutan hasil embedding**, lalu mencari note yang cocok:

```go
for _, noteEmbedding := range noteEmbeddings {
    for _, note := range notes {
        if note.Id == noteEmbedding.NoteId {
            response = append(response, &dto.SemanticSearchResponse{
                Id: note.Id, Title: note.Title, Content: note.Content,
                NotebookId: note.NotebookId.String(),
                CreatedAt: note.CreatedAt, UpdatedAt: note.UpdatedAt,
            })
            break
        }
    }
}
```

Dengan cara itu, note pertama di respons mengikuti kandidat vector pertama. Note yang sudah ditandai terhapus tidak dikembalikan oleh `GetByNoteIds` dan akan dilewati.

## 6. Baca hasil dan cari masalah

| Hasil | Arti atau hal yang diperiksa |
| --- | --- |
| `400 query tidak boleh kosong` | Isi `query` dengan teks non-kosong. |
| `"data": []` | Tidak ada embedding aktif yang cocok di database, atau kandidat tidak lagi punya note aktif. Periksa proses consumer dan tabel `note_embedding`. |
| Semua note muncul | Jika embedding aktif berjumlah paling banyak lima, `LIMIT 5` memang dapat mengembalikan semuanya. |
| Urutan terasa aneh | Periksa dokumen yang disimpan, embedding lama yang aktif, dan apakah isi note berubah tetapi consumer gagal membuat embedding baru. |
| Error dari Gemini | Periksa key, akses model, dan detail error di terminal backend. |

Urutan latihan yang disarankan: buat dua atau tiga note dengan topik berbeda, pastikan baris embeddingnya ada, lalu cari dengan kalimat yang dekat dengan salah satu note. Bandingkan urutan hasil. Data latihan boleh tetap disimpan untuk percobaan berikutnya.
