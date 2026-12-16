# Transaksi database dan `UsingTx`

Transaksi membuat beberapa perubahan database menjadi satu kesatuan: seluruh perubahan disimpan saat `Commit` berhasil, atau dibatalkan saat `Rollback`. Contohnya ada pada `notebookService.Delete` di [`notebook_service.go`](../../ai-notetaking-course-template-be-main/internal/service/notebook_service.go).

## Kenapa penghapusan notebook memakai transaksi?

Saat notebook dihapus, service menjalankan tiga perubahan:

1. Menandai embedding note di notebook tersebut sebagai terhapus.
2. Menandai notebook sebagai terhapus.
3. Menandai note di dalam notebook sebagai terhapus.

Ketiganya memakai `UPDATE` dan field seperti `is_deleted`, jadi ini adalah *soft delete*. Tanpa transaksi, error pada langkah terakhir bisa meninggalkan sebagian data dengan status terhapus dan sebagian lain masih aktif.

## Siapa yang melakukan rollback?

Urutan penting di `notebookService.Delete`:

```go
tx, err := c.db.BeginTx(ctx, pgx.TxOptions{})
if err != nil {
    return err
}
defer tx.Rollback(ctx)

notebookRepository := c.notebookRepository.UsingTx(ctx, tx)
noteRepository := c.noteRepository.UsingTx(ctx, tx)
noteEmbeddingRepository := c.noteEmbeddingRepository.UsingTx(ctx, tx)

if err := noteEmbeddingRepository.DeleteByNotebookId(ctx, notebook.Id); err != nil {
    return err
}
if err := notebookRepository.DeleteById(ctx, notebook); err != nil {
    return err
}
if err := noteRepository.DeleteByNotebookId(ctx, notebook.Id); err != nil {
    return err
}

if err := tx.Commit(ctx); err != nil {
    return err
}
```

`BeginTx` membuka transaksi. `defer tx.Rollback(ctx)` memastikan transaksi yang belum di-commit dibatalkan ketika fungsi selesai, termasuk ketika salah satu operasi mengembalikan error. Setelah `Commit` berhasil, pemanggilan `Rollback` dari `defer` tidak membatalkan hasil commit.

Sebelum kode transaksi tersebut, service mengambil notebook lewat `FindById`, lalu mengisi `DeletedAt` dan `IsDeleted` pada entity. Read awal itu terjadi di luar transaksi; ketiga query perubahan di atas memakai repository hasil `UsingTx` dan masuk ke transaksi.

**`UsingTx` tidak menjalankan rollback.** Di [`notebook_repository.go`](../../ai-notetaking-course-template-be-main/internal/repository/notebook_repository.go), fungsi itu hanya membuat repository baru yang memakai `tx` sebagai `db`:

```go
func (n *notebookRepository) UsingTx(ctx context.Context, tx database.DatabaseQueryer) INotebookRepository {
    return &notebookRepository{db: tx}
}
```

Ketika `DeleteById` dipanggil melalui repository baru ini, SQL dijalankan oleh transaksi. Memanggil `c.notebookRepository.DeleteById(...)` yang lama akan memakai pool biasa dan berada di luar transaksi. Karena itu, semua query yang ingin ikut di-rollback harus memakai repository hasil `UsingTx`.

## Mengapa repository bisa menerima pool atau transaksi?

Field `db` pada repository bertipe [`database.DatabaseQueryer`](../../ai-notetaking-course-template-be-main/pkg/database/queryer.go), sebuah interface dengan `Exec`, `Query`, dan `QueryRow`. Baik pool `pgx` maupun transaksi `pgx` menyediakan operasi tersebut. Jadi kode SQL di repository tetap sama; yang berubah hanya objek yang menjalankan query.

Pola yang sama dipakai di `noteService.Delete` pada [`note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go): perubahan note dan embedding note dijalankan dalam satu transaksi.

## Hal yang perlu diingat

| Pertanyaan | Jawaban |
| --- | --- |
| Apa fungsi `BeginTx`? | Membuka transaksi database. |
| Apa fungsi `UsingTx`? | Membuat repository yang mengirim query lewat transaksi tersebut. |
| Kapan perubahan permanen? | Setelah `Commit` berhasil. |
| Kapan perubahan dibatalkan? | Ketika fungsi selesai tanpa commit yang berhasil dan `Rollback` dipanggil. |

Untuk mengikuti kode, baca `notebookService.Delete` dari `BeginTx` sampai `Commit`, lalu buka tiga fungsi repository yang dipanggilnya: `DeleteByNotebookId` di repository embedding, `DeleteById` di repository notebook, dan `DeleteByNotebookId` di repository note. Jangan jalankan request `DELETE` pada data yang ingin kamu simpan untuk latihan berikutnya.

Kembali ke [peta belajar](../README.md) untuk modul publisher dan consumer.
