# Alur pesan dari note ke embedding

Setelah [note dibuat lewat API](../http/mencoba-api-notebook-dan-note.md), backend perlu membuat embedding agar note bisa ditemukan melalui semantic search. Di proyek ini, pekerjaan itu dipicu oleh **pesan**. Service yang mengirim pesan disebut **publisher**; service yang menerima dan mengerjakannya disebut **consumer**.

## Mengapa pesannya hanya berisi ID?

Saat `noteService.Create` atau `noteService.Update` berhasil menyimpan note, service membuat `PublishEmbedNoteMessage`:

```json
{
  "note_id": "<uuid-note>"
}
```

Strukturnya ada di [`publisher_dto.go`](../../ai-notetaking-course-template-be-main/internal/dto/publisher_dto.go). Consumer memakai ID tersebut untuk mengambil note terbaru dari database. Setelah itu, consumer mengambil nama notebook, karena nama tersebut juga dimasukkan ke dokumen yang akan di-embedding. Isi note tidak disalin ke payload pesan.

## Ikuti alurnya di kode

```text
POST /api/note/v1 atau PUT /api/note/v1/:id
  → noteService menyimpan note lewat noteRepository
  → noteService membuat JSON {"note_id":"..."}
  → publisherService.Publish mengirim pesan ke topic
  → consumerService menerima pesan
  → consumer mengambil note dan notebook dari database
  → Gemini membuat embedding dokumen
  → embedding lama ditandai terhapus, embedding baru disimpan
```

Di [`note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go), `Create` dan `Update` memanggil `publisherService.Publish` **setelah** operasi repository berhasil. [`publisher_service.go`](../../ai-notetaking-course-template-be-main/internal/service/publisher_service.go) membungkus payload dengan ID pesan Watermill yang baru dan mengirimkannya ke topic.

Di [`consumer_service.go`](../../ai-notetaking-course-template-be-main/internal/service/consumer_service.go), consumer membaca `note_id` dari JSON, mengambil note dan notebook, lalu menyusun teks berisi judul note, nama notebook, isi note, serta waktu pembuatan dan perubahan. Teks inilah yang dikirim ke Gemini dengan task type `RETRIEVAL_DOCUMENT`.

Saat memperbarui embedding, consumer memakai transaksi database: `DeleteByNoteId` menandai embedding lama sebagai terhapus, lalu `Create` menyimpan embedding baru. Keduanya di-commit bersama. Ini memakai pola [`UsingTx`](../repository-pattern/transaksi-dan-using-tx.md) yang sama dengan penghapusan notebook.

## Kapan pesan dikirim?

| Aksi | Mengirim pesan embedding? | Keterangan |
| --- | --- | --- |
| Buat note | Ya | `noteService.Create` mengirim ID note baru. |
| Ubah judul atau isi note | Ya | `noteService.Update` mengirim ID note yang berubah. |
| Ubah nama notebook | Ya, untuk note di notebook itu | `notebookService.Update` mengirim satu pesan per note karena nama notebook ikut dalam dokumen embedding. |
| Hapus note atau notebook | Tidak | Service menandai embedding terkait sebagai terhapus lewat repository. |

## Mencoba alurnya

1. Buat notebook dan note dengan file `.http` seperti pada [latihan API](../http/mencoba-api-notebook-dan-note.md). Gunakan isi note yang mudah dikenali, misalnya resep nasi goreng.
2. Setelah note dibuat, lihat terminal backend. Jika ada masalah dalam proses consumer atau panggilan Gemini, detailnya muncul di sana.
3. Coba [`semantic-search.http`](../../rest-api/note/semantic-search.http) dengan pertanyaan yang sesuai. Pembuatan embedding dikerjakan consumer, sehingga note baru mungkin belum langsung tersedia untuk pencarian saat respons create diterima.

Respons API create yang berhasil menunjukkan note sudah disimpan dan pemanggilan publish tidak mengembalikan error. Itu belum menjadi bukti bahwa embedding sudah tersimpan: proses consumer dan permintaan ke Gemini masih bisa gagal. Untuk membuat contoh kodenya dari awal, ikuti [praktik publisher dan consumer](praktik-publisher-consumer.md). Detail cara pesan dipindahkan dibahas di [Watermill GoChannel](watermill-gochannel.md).
