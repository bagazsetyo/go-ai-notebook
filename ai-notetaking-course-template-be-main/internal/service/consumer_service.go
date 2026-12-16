package service

import (
	"ai-notetaking-be/internal/dto"
	"ai-notetaking-be/internal/entity"
	"ai-notetaking-be/internal/repository"
	"ai-notetaking-be/pkg/embedding"
	"context"
	"encoding/json"
	"fmt"
	"os"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ThreeDotsLabs/watermill/message"
	"github.com/ThreeDotsLabs/watermill/pubsub/gochannel"
	"github.com/gofiber/fiber/v2/log"
)

type IConsumerService interface {
	Consume(ctx context.Context) error
}

type consumerService struct {
	notebookRepository      repository.INotebookRepository
	noteRepository          repository.INoteRepository
	noteEmbeddingRepository repository.INoteEmbeddingRepository
	pubSub                  *gochannel.GoChannel
	topicName               string

	db *pgxpool.Pool
}

func (cs *consumerService) Consume(ctx context.Context) error {
	messages, err := cs.pubSub.Subscribe(ctx, cs.topicName)
	if err != nil {
		return err
	}

	go func() {
		for msg := range messages {
			cs.processMessage(ctx, msg)
		}
	}()

	return nil
}

func (cs *consumerService) processMessage(ctx context.Context, msg *message.Message) {
	defer msg.Nack()
	defer func() {
		if r := recover(); r != nil {
			fmt.Println("Recovered from panic:", r)
			log.Error(fmt.Sprintf("Recovered from panic: %v", r))
		}
	}()

	var payload dto.PublishEmbedNoteMessage
	err := json.Unmarshal(msg.Payload, &payload)
	if err != nil {
		panic(err)
	}

	note, err := cs.noteRepository.FindById(ctx, payload.NoteId)
	if err != nil {
		panic(err)
	}

	notebook, err := cs.notebookRepository.FindById(ctx, note.NotebookId)
	if err != nil {
		panic(err)
	}

	noteUpdatedAt := "-"
	if note.UpdatedAt != nil {
		noteUpdatedAt = note.UpdatedAt.Format(time.RFC3339)
	}
	content := fmt.Sprintf(`
	Note Title: %s
	Notebook Title: %s

	%s

	Created At: %s
	Updated At: %s
	`,
		note.Title,
		notebook.Name,
		note.Content,
		note.CreatedAt.Format(time.RFC3339),
		noteUpdatedAt,
	)
	resEmbedding, err := embedding.GetGeminiEmbedding(os.Getenv("GOOGLE_GEMINI_API_KEY"), content, "RETRIEVAL_DOCUMENT")
	if err != nil {
		panic(err)
	}

	noteEmbedding := &entity.NoteEmbedding{
		Id:             uuid.New(),
		Document:       content,
		EmbeddingValue: resEmbedding.Embedding.Values,
		NoteId:         note.Id,
		CreatedAt:      time.Now(),
		IsDeleted:      false,
	}

	tx, err := cs.db.Begin(ctx)
	if err != nil {
		panic(err)
	}
	defer tx.Rollback(ctx)

	notesEmbeddingRepoTx := cs.noteEmbeddingRepository.UsingTx(ctx, tx)
	err = notesEmbeddingRepoTx.DeleteByNoteId(ctx, note.Id)
	if err != nil {
		panic(err)
	}

	err = notesEmbeddingRepoTx.Create(ctx, noteEmbedding)
	if err != nil {
		panic(err)
	}

	err = tx.Commit(ctx)
	if err != nil {
		panic(err)
	}

	msg.Ack()
}

func NewConsumerService(
	pubSub *gochannel.GoChannel,
	topicName string,
	noteRepository repository.INoteRepository,
	noteEmbeddingRepository repository.INoteEmbeddingRepository,
	notebookRepository repository.INotebookRepository,
	db *pgxpool.Pool,
) IConsumerService {
	return &consumerService{
		pubSub:                  pubSub,
		topicName:               topicName,
		noteRepository:          noteRepository,
		noteEmbeddingRepository: noteEmbeddingRepository,
		notebookRepository:      notebookRepository,
		db:                      db,
	}
}
