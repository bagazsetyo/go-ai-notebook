# Membuat dan menyimpan Gemini embedding

Embedding adalah deretan angka yang mewakili isi teks. Dalam proyek ini, consumer membentuk teks dari note dan notebook, meminta embedding ke Gemini, lalu menyimpan hasilnya ke kolom `vector` PostgreSQL. Bab ini melanjutkan [praktik publisher–consumer](../publisher-consumer/praktik-publisher-consumer.md).

## 1. Siapkan API key dan dependency

Siapkan Gemini API key milikmu melalui [Google AI Studio](https://aistudio.google.com/app/apikey), lalu isi `GOOGLE_GEMINI_API_KEY` pada `.env` backend. File [`test-api-key.http`](../../rest-api/gemini/test-api-key.http) bisa dipakai untuk mengecek key: REST Client akan meminta key saat **Send Request** diklik. Respons daftar model menunjukkan autentikasi diterima; keberhasilan embedding tetap bergantung pada akses model yang dipakai.

Proyek memanggil Gemini menggunakan `net/http` bawaan Go, jadi tidak perlu memasang SDK Gemini. Untuk menyimpan hasilnya sebagai pgvector, dependencynya adalah `github.com/pgvector/pgvector-go`. Di module baru:

```powershell
go get github.com/pgvector/pgvector-go@v0.4.1
```

Pada repo ini dependency tersebut sudah ada. PostgreSQL juga harus memiliki ekstensi `vector`; ikuti [setup database](../setup/database.md).

## 2. Buat fungsi pemanggil Gemini

File proyek: [`pkg/embedding/gemini_embedding.go`](../../ai-notetaking-course-template-be-main/pkg/embedding/gemini_embedding.go). Bentuk data request dan response inti:

```go
type EmbeddingRequest struct {
    Model    string `json:"model"`
    Content  EmbeddingRequestContent `json:"content"`
    TaskType string `json:"task_type"`
}

type EmbeddingRequestContent struct {
    Parts []EmbeddingRequestContentPart `json:"parts"`
}

type EmbeddingRequestContentPart struct {
    Text string `json:"text"`
}

type EmbeddingResponse struct {
    Embedding struct {
        Values []float32 `json:"values"`
    } `json:"embedding"`
}
```

Di file asli, struct response dipecah menjadi `EmbeddingResponseEmbedding`; bentuk JSON-nya sama. Fungsi pemanggil dapat ditulis dengan alur berikut (import `bytes`, `encoding/json`, `fmt`, `io`, dan `net/http`):

```go
func GetGeminiEmbedding(apiKey, content, taskType string) (*EmbeddingResponse, error) {
    body, err := json.Marshal(EmbeddingRequest{
        Model: "models/gemini-embedding-001",
        Content: EmbeddingRequestContent{
            Parts: []EmbeddingRequestContentPart{{Text: content}},
        },
        TaskType: taskType,
    })
    if err != nil {
        return nil, err
    }

    req, err := http.NewRequest(
        http.MethodPost,
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent",
        bytes.NewReader(body),
    )
    if err != nil {
        return nil, err
    }
    req.Header.Set("X-Goog-Api-Key", apiKey)
    req.Header.Set("Content-Type", "application/json")

    res, err := (&http.Client{}).Do(req)
    if err != nil {
        return nil, err
    }
    defer res.Body.Close()

    responseBody, err := io.ReadAll(res.Body)
    if err != nil {
        return nil, err
    }
    if res.StatusCode != http.StatusOK {
        return nil, fmt.Errorf("Gemini HTTP %d: %s", res.StatusCode, responseBody)
    }

    var result EmbeddingResponse
    if err := json.Unmarshal(responseBody, &result); err != nil {
        return nil, err
    }
    return &result, nil
}
```

Ini adalah versi ringkas yang mengikuti fungsi proyek. `X-Goog-Api-Key` membawa key; body JSON membawa `model`, teks, dan `task_type`. Gemini mengembalikan `embedding.values`, lalu Go membacanya sebagai `[]float32`. Lihat [dokumentasi resmi Gemini Embeddings](https://ai.google.dev/gemini-api/docs/embeddings) untuk konsep task type dan model.

## 3. Pilih task type sesuai tujuan

| Teks yang diubah menjadi vector | Task type di kode | Lokasi |
| --- | --- | --- |
| Isi note yang akan disimpan | `RETRIEVAL_DOCUMENT` | `consumerService.processMessage` |
| Kalimat pencarian | `RETRIEVAL_QUERY` | `noteService.SemanticSearch` |

Kedua jalur memakai model `gemini-embedding-001` yang sama agar vector dapat dibandingkan. Perbedaan task type memberi konteks kepada model bahwa satu teks adalah dokumen dan yang lain adalah pertanyaan pencarian.

## 4. Bentuk dokumen dalam consumer

Di [`internal/service/consumer_service.go`](../../ai-notetaking-course-template-be-main/internal/service/consumer_service.go), setelah payload pesan dibaca, consumer mengambil note dan notebook:

```go
note, err := cs.noteRepository.FindById(ctx, payload.NoteId)
if err != nil {
    panic(err)
}
notebook, err := cs.notebookRepository.FindById(ctx, note.NotebookId)
if err != nil {
    panic(err)
}

content := fmt.Sprintf("Note Title: %s\nNotebook Title: %s\n%s",
    note.Title, notebook.Name, note.Content)
resEmbedding, err := embedding.GetGeminiEmbedding(
    os.Getenv("GOOGLE_GEMINI_API_KEY"), content, "RETRIEVAL_DOCUMENT",
)
```

Potongan ini menyederhanakan format `content`; kode asli juga memasukkan `Created At` dan `Updated At`. Karena nama notebook ikut di dalam dokumen, `notebookService.Update` menerbitkan ulang pesan untuk note di notebook tersebut.

## 5. Simpan vector ke PostgreSQL

Di [`internal/repository/note_embedding_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/note_embedding_repository.go), nilai `[]float32` diubah menjadi tipe pgvector saat `INSERT`:

```go
_, err := n.db.Exec(ctx,
    `INSERT INTO note_embedding
     (id, document, embedding_value, note_id, created_at, updated_at, deleted_at, is_deleted)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    noteEmbedding.Id,
    noteEmbedding.Document,
    pgvector.NewVector(noteEmbedding.EmbeddingValue),
    noteEmbedding.NoteId,
    noteEmbedding.CreatedAt,
    noteEmbedding.UpdatedAt,
    noteEmbedding.DeletedAt,
    noteEmbedding.IsDeleted,
)
```

Consumer lebih dulu menandai embedding lama note itu sebagai terhapus, lalu membuat yang baru dalam satu transaksi. Setelah commit, embedding aktif itulah yang dicari oleh semantic search. Field `embedding_value vector` ada pada [schema latihan](../setup/schema.sql).

## 6. Coba alur end to end

1. Jalankan backend dengan `GOOGLE_GEMINI_API_KEY` yang valid.
2. Buat notebook dan note lewat [file `.http`](../http/mencoba-api-notebook-dan-note.md).
3. Lihat log backend jika embedding gagal; request create note bisa selesai sebelum pekerjaan consumer selesai.
4. Di database latihan, lihat status embedding tanpa menampilkan seluruh vector:

```sql
SELECT note_id, vector_dims(embedding_value) AS dimensi, is_deleted, created_at
FROM note_embedding
ORDER BY created_at DESC;
```

Jika belum ada baris aktif, periksa API key, topic Watermill, dan error di terminal. Setelah embedding tersedia, lanjut ke [semantic search](cara-semantic-search.md).
