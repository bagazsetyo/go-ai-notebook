# Praktik membuat publisher dan consumer

Bab ini membuat contoh kecil Watermill GoChannel yang bisa dijalankan dari module backend. Pesannya berisi `note_id`, seperti implementasi proyek. Consumer contoh hanya mencetak ID agar alur pesan terlihat jelas. Setelah contoh berjalan, bagian terakhir menunjukkan tempat menghubungkannya dengan service note dan proses embedding yang sudah ada.

> File contoh `cmd/watermill-demo` di bawah adalah latihan baru. File `internal/service/publisher_service.go` dan `internal/service/consumer_service.go` pada proyek ini **sudah ada**, jadi tidak perlu membuatnya dua kali.

## 1. Siapkan dependency

Dari terminal, masuk ke folder backend yang berisi `go.mod`:

```powershell
cd ai-notetaking-course-template-be-main
go get github.com/ThreeDotsLabs/watermill@v1.5.3
```

Perintah `go get` menambahkan dependency ke `go.mod` dan `go.sum` jika belum ada. Pada proyek ini Watermill versi `v1.5.3` sudah tercatat, sehingga kamu bisa langsung lanjut. `go mod tidy` dapat dipakai setelah mengubah import untuk merapikan daftar dependency; perintah itu bukan cara menjalankan consumer.

## 2. Buat publisher service

Buat folder `cmd/watermill-demo`, lalu file `cmd/watermill-demo/publisher_service.go`:

```go
package main

import (
    "encoding/json"

    "github.com/ThreeDotsLabs/watermill"
    "github.com/ThreeDotsLabs/watermill/message"
    "github.com/ThreeDotsLabs/watermill/pubsub/gochannel"
)

type EmbedNoteMessage struct {
    NoteID string `json:"note_id"`
}

type PublisherService struct {
    pubSub *gochannel.GoChannel
    topic  string
}

func NewPublisherService(pubSub *gochannel.GoChannel, topic string) *PublisherService {
    return &PublisherService{pubSub: pubSub, topic: topic}
}

func (p *PublisherService) PublishNote(noteID string) error {
    payload, err := json.Marshal(EmbedNoteMessage{NoteID: noteID})
    if err != nil {
        return err
    }

    msg := message.NewMessage(watermill.NewUUID(), payload)
    return p.pubSub.Publish(p.topic, msg)
}
```

`topic` adalah nama jalur pesan. `watermill.NewUUID()` membuat ID untuk **pesan**, sedangkan `noteID` dalam JSON adalah ID data note yang akan diproses.

## 3. Buat consumer service

Buat `cmd/watermill-demo/consumer_service.go`:

```go
package main

import (
    "context"
    "encoding/json"
    "fmt"

    "github.com/ThreeDotsLabs/watermill/pubsub/gochannel"
)

type ConsumerService struct {
    pubSub *gochannel.GoChannel
    topic  string
}

func NewConsumerService(pubSub *gochannel.GoChannel, topic string) *ConsumerService {
    return &ConsumerService{pubSub: pubSub, topic: topic}
}

func (c *ConsumerService) Consume(ctx context.Context, result chan<- error) error {
    messages, err := c.pubSub.Subscribe(ctx, c.topic)
    if err != nil {
        return err
    }

    go func() {
        for msg := range messages {
            var payload EmbedNoteMessage
            if err := json.Unmarshal(msg.Payload, &payload); err != nil {
                msg.Nack()
                result <- err
                return
            }

            fmt.Println("Consumer menerima note_id:", payload.NoteID)
            msg.Ack()
            result <- nil
            return // demo ini memproses satu pesan saja
        }
    }()

    return nil
}
```

`Subscribe` mendaftarkan penerima pada topic. Goroutine membaca pesan yang datang, mengubah JSON menjadi `EmbedNoteMessage`, lalu memanggil `Ack()` setelah berhasil. Jika JSON rusak, contoh ini memanggil `Nack()` dan melaporkan error. `result` hanya dipakai agar program demo tahu kapan satu pesan selesai diproses.

## 4. Registrasikan keduanya di `main.go`

Buat `cmd/watermill-demo/main.go`:

```go
package main

import (
    "context"
    "fmt"
    "time"

    "github.com/ThreeDotsLabs/watermill"
    "github.com/ThreeDotsLabs/watermill/pubsub/gochannel"
)

func main() {
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()

    logger := watermill.NewStdLogger(false, false)
    pubSub := gochannel.NewGoChannel(gochannel.Config{}, logger)
    topic := "embed-note"

    publisher := NewPublisherService(pubSub, topic)
    consumer := NewConsumerService(pubSub, topic)

    result := make(chan error, 1)
    if err := consumer.Consume(ctx, result); err != nil {
        panic(err)
    }

    noteID := "11111111-1111-4111-8111-111111111111"
    if err := publisher.PublishNote(noteID); err != nil {
        panic(err)
    }

    select {
    case err := <-result:
        if err != nil {
            panic(err)
        }
        fmt.Println("Pesan selesai diproses")
    case <-time.After(5 * time.Second):
        panic("consumer belum menerima pesan")
    }
}
```

Publisher dan consumer menerima **objek `pubSub` yang sama** dan nama topic yang sama. Consumer didaftarkan dulu, lalu publisher mengirim pesan. Jalankan dari folder backend:

```powershell
go run ./cmd/watermill-demo
```

Output yang diharapkan memuat `Consumer menerima note_id: 11111111-1111-4111-8111-111111111111` dan `Pesan selesai diproses`. Demo ini tidak memerlukan PostgreSQL, Gemini API key, atau server HTTP.

## 5. Hubungkan pola ini ke backend sebenarnya

Dalam proyek, contoh di atas ditempatkan pada lapisan berikut:

| Di demo | Di backend proyek |
| --- | --- |
| `EmbedNoteMessage` | [`internal/dto/publisher_dto.go`](../../ai-notetaking-course-template-be-main/internal/dto/publisher_dto.go) memakai `uuid.UUID` untuk `note_id`. |
| `PublisherService` | [`internal/service/publisher_service.go`](../../ai-notetaking-course-template-be-main/internal/service/publisher_service.go) menerima payload `[]byte`. |
| `ConsumerService` | [`internal/service/consumer_service.go`](../../ai-notetaking-course-template-be-main/internal/service/consumer_service.go) mengambil note, memanggil Gemini, dan menyimpan embedding. |
| `main.go` demo | [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go) membuat satu GoChannel, mendaftarkan publisher dan consumer, lalu memulai consumer sebelum server HTTP. |

Setelah `noteRepository.Create(ctx, note)` berhasil di [`note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go), service proyek menjalankan inti berikut:

```go
payload, err := json.Marshal(dto.PublishEmbedNoteMessage{NoteId: note.Id})
if err != nil {
    return nil, err
}
if err := c.publisherService.Publish(ctx, payload); err != nil {
    return nil, err
}
```

Di `cmd/rest/main.go`, registrasi intinya seperti ini:

```go
pubSub := gochannel.NewGoChannel(gochannel.Config{}, watermillLogger)
topic := os.Getenv("EMBED_NOTE_CONTENT_TOPIC_NAME")
publisherService := service.NewPublisherService(topic, pubSub)
consumerService := service.NewConsumerService(
    pubSub, topic, noteRepository, noteEmbeddingRepository, notebookRepository, db,
)

noteService := service.NewNoteService(
    noteRepository, publisherService, noteEmbeddingRepository, db,
)
noteController := controller.NewNoteController(noteService)
noteController.RegisterRoutes(api)

if err := consumerService.Consume(context.Background()); err != nil {
    panic(err)
}
```

Potongan terakhir menunjukkan **urutan dan lokasi registrasi**; objek `api`, repository, `db`, dan `watermillLogger` dibuat lebih dulu di `main.go` lengkap. Isi `EMBED_NOTE_CONTENT_TOPIC_NAME` harus tersedia di environment dan dipakai oleh publisher serta consumer. Untuk melihat versi lengkap proses embedding, lanjutkan membaca [`processMessage`](../../ai-notetaking-course-template-be-main/internal/service/consumer_service.go).
