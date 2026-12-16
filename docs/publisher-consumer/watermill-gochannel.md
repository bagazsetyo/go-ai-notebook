# Watermill GoChannel dalam proyek ini

Watermill adalah library Go untuk mengirim dan menerima pesan. Proyek ini memakai implementasi `gochannel.GoChannel`, yang menyalurkan pesan di dalam proses backend yang sedang berjalan. Topic adalah nama jalur pesan; publisher dan consumer harus memakai nama topic yang sama.

## Bagian yang dirakit saat server mulai

Di [`cmd/rest/main.go`](../../ai-notetaking-course-template-be-main/cmd/rest/main.go), server membuat satu objek GoChannel dan memberikannya kepada publisher serta consumer:

```go
pubSub := gochannel.NewGoChannel(gochannel.Config{}, watermillLogger)

publisherService := service.NewPublisherService(
    os.Getenv("EMBED_NOTE_CONTENT_TOPIC_NAME"), pubSub,
)
consumerService := service.NewConsumerService(
    pubSub, os.Getenv("EMBED_NOTE_CONTENT_TOPIC_NAME"),
    noteRepository, noteEmbeddingRepository, notebookRepository, db,
)
```

`EMBED_NOTE_CONTENT_TOPIC_NAME` adalah nama topic yang dibaca dari environment. Karena kedua service menerima `pubSub` yang sama dan nama topic yang sama, pesan dari publisher dapat diterima consumer. `consumerService.Consume(context.Background())` dipanggil sebelum server mulai menerima HTTP request.

## Apa yang dilakukan publisher dan consumer?

[`publisher_service.go`](../../ai-notetaking-course-template-be-main/internal/service/publisher_service.go) membuat `message.NewMessage(watermill.NewUUID(), payload)`, lalu memanggil `Publish(topicName, message)`. ID pesan Watermill berbeda dari `note_id` di payload: ID pesan mengidentifikasi kiriman, sedangkan `note_id` menunjuk baris note di database.

[`consumer_service.go`](../../ai-notetaking-course-template-be-main/internal/service/consumer_service.go) memanggil `Subscribe(ctx, topicName)` dan membaca pesan dari channel dalam goroutine. Karena pembaca pesan berjalan di goroutine, `Consume` dapat kembali dan server melanjutkan startup. Tiap pesan diteruskan ke `processMessage` untuk membuat dan menyimpan embedding.

Setelah pekerjaan selesai, handler memanggil `msg.Ack()`. Fungsi itu juga memasang `defer msg.Nack()` dan memulihkan panic untuk mencatat error. Jadi penting melihat log backend saat embedding tidak muncul; keberhasilan request HTTP saja tidak menunjukkan hasil proses consumer.

## Batasan GoChannel yang dipakai di sini

GoChannel menyimpan pesan di memori proses Go. Jika proses berhenti atau direstart, pesan yang masih berada di memori tidak menjadi antrean permanen. Beberapa instance backend juga tidak otomatis berbagi satu antrean karena masing-masing membuat objek GoChannel sendiri.

Selain itu, penyimpanan note di PostgreSQL dan `Publish` adalah dua langkah terpisah pada [`note_service.go`](../../ai-notetaking-course-template-be-main/internal/service/note_service.go). Jika note sudah tersimpan tetapi publish gagal, perubahan note tidak otomatis di-rollback. `Ack` dan `Nack` pada handler ini juga tidak boleh dianggap sebagai jaminan pemrosesan ulang yang tahan terhadap restart.

Untuk latihan lokal, GoChannel membuat alur publisher–consumer mudah dipahami tanpa menjalankan broker tambahan. Jika nanti butuh antrean yang bertahan saat server restart, diperlukan transport pesan yang persisten beserta strategi agar penyimpanan data dan pengiriman pesan tetap konsisten.

Jika ingin mencoba kodenya langkah demi langkah, buka [praktik publisher dan consumer](praktik-publisher-consumer.md). Lanjut ke [peta belajar](../README.md) untuk modul Gemini embedding.
