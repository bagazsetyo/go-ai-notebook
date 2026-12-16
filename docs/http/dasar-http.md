# Dasar HTTP untuk API notebook

HTTP adalah cara client meminta sesuatu kepada backend. Dalam latihan ini, REST Client menjalankan file `.http` untuk mengirim **request** ke server Go, lalu server mengirim **response** berupa JSON.

## 1. Bentuk request

Lihat [`rest-api/notebook/create.http`](../../rest-api/notebook/create.http):

```http
@baseUrl = http://localhost:3000

### Buat notebook tanpa parent
POST {{baseUrl}}/api/notebook/v1
Content-Type: application/json
Accept: application/json

{
  "name": "Notebook parent",
  "parent_id": null
}
```

Bagian-bagiannya:

| Bagian | Artinya |
| --- | --- |
| `POST` | Method: tindakan yang diminta, yaitu membuat data. |
| `http://localhost:3000/api/notebook/v1` | URL endpoint. `localhost:3000` adalah server Go yang berjalan di komputer sendiri. |
| `Content-Type: application/json` | Body request dikirim sebagai JSON. |
| `Accept: application/json` | Client mengharapkan respons JSON. |
| Baris kosong setelah header | Memisahkan header dari body. |
| `{ "name": ..., "parent_id": null }` | Body: data notebook yang ingin dibuat. `null` berarti tanpa notebook induk. |

`@baseUrl` adalah variabel REST Client. `{{baseUrl}}` akan diganti dengan nilainya saat request dijalankan. Jadi alamat server cukup diubah di satu tempat dalam file tersebut. Baris `###` adalah penanda request; baris yang diawali `#` merupakan komentar.

## 2. Method yang dipakai di proyek

| Method | Contoh di proyek | Tujuan |
| --- | --- | --- |
| `GET` | [`notebook/get-all.http`](../../rest-api/notebook/get-all.http) | Mengambil data notebook. |
| `POST` | [`notebook/create.http`](../../rest-api/notebook/create.http) | Membuat notebook. |
| `PUT` | [`notebook/update.http`](../../rest-api/notebook/update.http) | Mengubah notebook yang sudah ada. |
| `DELETE` | [`notebook/delete.http`](../../rest-api/notebook/delete.http) | Menghapus notebook. |

Method dan URL dipakai bersama. `GET /api/notebook/v1` berarti mengambil semua notebook, sedangkan `POST /api/notebook/v1` berarti membuat notebook baru. Walaupun URL-nya sama, tindakan backend berbeda karena method-nya berbeda.

## 3. Membaca response

Setelah request berhasil, responsnya kira-kira seperti ini:

```json
{
  "success": true,
  "code": 200,
  "message": "Success",
  "data": {
    "id": "contoh-uuid-notebook"
  }
}
```

Perhatikan **HTTP status** yang ditampilkan REST Client dan isi JSON. `code` di atas adalah field milik format respons aplikasi ini; pada endpoint create yang sekarang, nilainya `200`. `data.id` adalah ID notebook yang baru dibuat dan dapat dipakai untuk request detail, ubah, atau hapus.

Jika request gagal, periksa HTTP status dan `message` pada respons. Contohnya, semantic search dengan `query` kosong menghasilkan HTTP `400` karena input yang dibutuhkan tidak ada.

## 4. Mencoba sendiri

1. Jalankan backend dari folder `ai-notetaking-course-template-be-main` dengan `go run ./cmd/rest`.
2. Buka [`rest-api/notebook/get-all.http`](../../rest-api/notebook/get-all.http) di VS Code, lalu klik **Send Request**. Perhatikan daftar notebook dalam `data`.
3. Buka [`rest-api/notebook/create.http`](../../rest-api/notebook/create.http), ganti `name`, lalu klik **Send Request**. Salin `data.id` dari respons.
4. Jalankan `get-all.http` lagi. Notebook baru seharusnya muncul dalam daftar.

File `.http` dijalankan dengan extension **REST Client** di VS Code. Membaca file `.http` tidak menjalankan request; request baru dikirim saat **Send Request** diklik.

## 5. Hubungannya dengan kode Go

Di [`notebook_controller.go`](../../ai-notetaking-course-template-be-main/internal/controller/notebook_controller.go), `RegisterRoutes` menghubungkan method dan URL ke fungsi Go. Misalnya, `h.Post("", c.Create)` mengarahkan `POST /api/notebook/v1` ke `Create`. Fungsi `Create` membaca body JSON, memvalidasi input, memanggil service, lalu mengirim respons JSON.

Setelah paham request dan response, lanjutkan ke [latihan API notebook dan note](mencoba-api-notebook-dan-note.md) dan [cara membuat endpoint notebook](membuat-api-notebook.md). Setelah itu, modul **repository pattern** akan membahas bagaimana data dari controller disimpan ke database.
