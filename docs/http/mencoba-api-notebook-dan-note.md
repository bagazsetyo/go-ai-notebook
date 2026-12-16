# Mencoba API notebook dan note

Latihan ini memakai file `.http` di folder [`rest-api`](../../rest-api/) untuk membuat satu notebook dan satu note, lalu melihat hasilnya dari API. Setiap file bisa dijalankan lewat tombol **Send Request** milik extension REST Client di VS Code.

## Persiapan

1. Jalankan PostgreSQL dan backend Go sesuai konfigurasi proyek. Dari folder `ai-notetaking-course-template-be-main`, jalankan `go run ./cmd/rest`.
2. Pastikan server memakai `http://localhost:3000`, sesuai `@baseUrl` di file `.http`. Jika port server berbeda, ubah `@baseUrl` pada file yang akan dipakai.
3. Buka [`notebook/get-all.http`](../../rest-api/notebook/get-all.http), lalu klik **Send Request**. Ini memastikan API bisa diakses sebelum membuat data.

Jika server belum berjalan, REST Client akan gagal terhubung. Jika konfigurasi database belum siap, server atau request dapat menghasilkan error; periksa terminal Go untuk detailnya.

## 1. Buat notebook

Buka [`notebook/create.http`](../../rest-api/notebook/create.http). Ganti `name` agar mudah dikenali, misalnya `Latihan API`, lalu klik **Send Request**. `parent_id: null` berarti notebook ini tidak berada di dalam notebook lain.

Respons berhasil berisi ID notebook baru:

```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "id": "<uuid-notebook-baru>"
  }
}
```

Salin nilai `data.id` yang asli dari respons. Teks `<uuid-notebook-baru>` di atas hanya penanda, bukan UUID yang bisa dikirim ke API.

## 2. Lihat notebook yang dibuat

Buka [`notebook/show.http`](../../rest-api/notebook/show.http), ganti nilai `@notebookId` dengan ID dari langkah 1, lalu klik **Send Request**. REST Client mengganti `{{notebookId}}` pada URL dengan nilai variabel tersebut.

Kamu juga bisa menjalankan [`notebook/get-all.http`](../../rest-api/notebook/get-all.http) lagi. Cari notebook baru pada `data`. Endpoint ini menampilkan daftar notebook beserta field `notes`; untuk notebook yang baru dibuat, daftar note masih kosong.

## 3. Buat note di notebook tadi

Buka [`note/create.http`](../../rest-api/note/create.http). Ganti `notebook_id` pada body dengan ID notebook dari langkah 1. Ubah `title` dan `content`, misalnya:

```json
{
  "title": "Belajar HTTP",
  "content": "POST membuat data baru; GET membaca data yang sudah ada.",
  "notebook_id": "<uuid-notebook-baru>"
}
```

Di file yang dijalankan, isi `notebook_id` dengan UUID asli tanpa tanda `<` dan `>`. Klik **Send Request**, lalu salin `data.id` dari respons. Itu adalah **ID note**, berbeda dari ID notebook.

## 4. Lihat dan ubah note

1. Buka [`note/show.http`](../../rest-api/note/show.http). Ganti `@noteId` dengan ID note dari langkah 3, lalu jalankan. Periksa `title`, `content`, dan `notebook_id` dalam `data`.
2. Buka [`note/update.http`](../../rest-api/note/update.http). Ganti `@noteId` dengan ID yang sama, ubah `title` atau `content`, lalu jalankan request `PUT`.
3. Jalankan `note/show.http` lagi untuk memastikan isi note sudah berubah.

## 5. Periksa hubungan notebook dan note

Jalankan lagi [`notebook/get-all.http`](../../rest-api/notebook/get-all.http). Temukan notebook latihanmu di `data`, lalu lihat `notes` di dalamnya. Note yang dibuat pada langkah 3 seharusnya muncul di sana dengan judul terbaru.

Alur ID dalam latihan ini:

```text
POST /api/notebook/v1
  → data.id notebook
  → dipakai sebagai notebook_id saat POST /api/note/v1
  → data.id note
  → dipakai sebagai noteId saat GET/PUT /api/note/v1/:id
```

UUID yang sudah tertulis di beberapa file `.http` adalah contoh dari data sebelumnya. Agar latihan ini konsisten, selalu ganti dengan ID dari respons request yang baru kamu jalankan. Data latihan dapat dibiarkan tersimpan untuk mencoba semantic search pada modul berikutnya.

Setelah mengikuti alur request ini, kembali ke [peta belajar](../README.md) untuk melihat modul backend berikutnya.
