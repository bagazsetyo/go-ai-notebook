package service

import (
	"ai-notetaking-be/internal/dto"
	"ai-notetaking-be/internal/entity"
	"ai-notetaking-be/internal/repository"
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type INotebookService interface {
	Create(ctx context.Context, req *dto.CreateNotebookRequest) (*dto.CreateNotebookResponse, error)
	Show(ctx context.Context, id uuid.UUID) (*dto.ShowNotebookResponse, error)
	Update(ctx context.Context, req *dto.UpdateNotebookRequest) (*dto.ShowNotebookResponse, error)
	Delete(ctx context.Context, id uuid.UUID) error
	MoveNotebook(ctx context.Context, req *dto.MoveNotebookRequest) (*dto.MoveNotebookResponse, error)
	GetAll(ctx context.Context) ([]*dto.GetAllNotebookResponse, error)
}

type notebookService struct {
	notebookRepository      repository.INotebookRepository
	noteRepository          repository.INoteRepository
	publisherService        IPublisherService
	noteEmbeddingRepository repository.INoteEmbeddingRepository
	db                      *pgxpool.Pool
}

func (c *notebookService) Show(ctx context.Context, id uuid.UUID) (*dto.ShowNotebookResponse, error) {
	notebook, err := c.notebookRepository.FindById(ctx, id)
	if err != nil {
		return nil, err
	}

	return &dto.ShowNotebookResponse{
		Id:        notebook.Id,
		Name:      notebook.Name,
		ParentId:  notebook.ParentId,
		CreatedAt: notebook.CreatedAt,
		UpdatedAt: notebook.UpdatedAt,
		DeletedAt: notebook.DeletedAt,
		IsDeleted: notebook.IsDeleted,
	}, nil
}

func (c *notebookService) Create(ctx context.Context, req *dto.CreateNotebookRequest) (*dto.CreateNotebookResponse, error) {
	notebook := &entity.Notebook{
		Id:        uuid.New(),
		Name:      req.Name,
		ParentId:  req.ParentId,
		CreatedAt: time.Now(),
		IsDeleted: false,
	}

	err := c.notebookRepository.Create(ctx, notebook)
	if err != nil {
		return nil, err
	}

	return &dto.CreateNotebookResponse{
		Id: notebook.Id,
	}, nil
}

func (c *notebookService) Update(ctx context.Context, req *dto.UpdateNotebookRequest) (*dto.ShowNotebookResponse, error) {
	notebook, err := c.notebookRepository.FindById(ctx, req.Id)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	notebook.Name = req.Name
	notebook.UpdatedAt = &now

	res := dto.ShowNotebookResponse{
		Id:        notebook.Id,
		Name:      notebook.Name,
		ParentId:  notebook.ParentId,
		CreatedAt: notebook.CreatedAt,
		UpdatedAt: notebook.UpdatedAt,
	}

	err = c.notebookRepository.Update(ctx, notebook)
	if err != nil {
		return nil, err
	}

	notes, err := c.noteRepository.GetByNotebookIds(ctx, []uuid.UUID{notebook.Id})
	if err != nil {
		return nil, err
	}

	for _, note := range notes {
		msg := dto.PublishEmbedNoteMessage{
			NoteId: note.Id,
		}

		msgJson, err := json.Marshal(msg)
		if err != nil {
			return nil, err
		}
		err = c.publisherService.Publish(ctx, msgJson)
		if err != nil {
			return nil, err
		}
	}

	return &res, nil
}

func (c *notebookService) MoveNotebook(ctx context.Context, req *dto.MoveNotebookRequest) (*dto.MoveNotebookResponse, error) {
	notebook, err := c.notebookRepository.FindById(ctx, req.Id)
	if err != nil {
		return nil, err
	}

	now := time.Now()
	notebook.ParentId = req.ParentId
	notebook.UpdatedAt = &now

	res := dto.MoveNotebookResponse{
		Id: notebook.Id,
	}

	err = c.notebookRepository.UpdateParentId(ctx, notebook.Id, notebook.ParentId)
	if err != nil {
		return nil, err
	}

	return &res, nil
}

func (c *notebookService) Delete(ctx context.Context, id uuid.UUID) error {
	notebook, err := c.notebookRepository.FindById(ctx, id)
	if err != nil {
		return err
	}

	now := time.Now()
	notebook.DeletedAt = &now
	notebook.IsDeleted = true

	tx, err := c.db.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	notebookRepository := c.notebookRepository.UsingTx(ctx, tx)
	noteRepository := c.noteRepository.UsingTx(ctx, tx)
	noteEmbeddingRepository := c.noteEmbeddingRepository.UsingTx(ctx, tx)

	err = noteEmbeddingRepository.DeleteByNotebookId(ctx, notebook.Id)
	if err != nil {
		return err
	}

	err = notebookRepository.DeleteById(ctx, notebook)
	if err != nil {
		return err
	}

	err = noteRepository.DeleteByNotebookId(ctx, notebook.Id)
	if err != nil {
		return err
	}

	err = tx.Commit(ctx)
	if err != nil {
		return err
	}
	return nil
}

func (c *notebookService) GetAll(ctx context.Context) ([]*dto.GetAllNotebookResponse, error) {
	notebooks, err := c.notebookRepository.GetdAll(ctx)
	if err != nil {
		return nil, err
	}

	notebookIds := make([]uuid.UUID, 0, len(notebooks))
	res := make([]*dto.GetAllNotebookResponse, 0, len(notebooks))
	for _, notebook := range notebooks {
		res = append(res, &dto.GetAllNotebookResponse{
			Id:        notebook.Id,
			Name:      notebook.Name,
			ParentId:  notebook.ParentId,
			CreatedAt: notebook.CreatedAt,
			UpdatedAt: notebook.UpdatedAt,
		})
		notebookIds = append(notebookIds, notebook.Id)
	}

	notes, err := c.noteRepository.GetByNotebookIds(ctx, notebookIds)
	if err != nil {
		return nil, err
	}

	notesByNotebookId := make(map[uuid.UUID][]*dto.GetAllNotebookResponseNote)
	for _, note := range notes {
		notesByNotebookId[note.NotebookId] = append(notesByNotebookId[note.NotebookId], &dto.GetAllNotebookResponseNote{
			Id:        note.Id,
			Title:     note.Title,
			Content:   note.Content,
			CreatedAt: note.CreatedAt,
			UpdatedAt: note.UpdatedAt,
		})
	}

	for _, r := range res {
		r.Notes = append([]*dto.GetAllNotebookResponseNote{}, notesByNotebookId[r.Id]...)
	}

	return res, nil
}

func NewNotebookService(
	notebookRepository repository.INotebookRepository,
	noteRepository repository.INoteRepository,
	publisherService IPublisherService,
	noteEmbeddingRepository repository.INoteEmbeddingRepository,
	db *pgxpool.Pool) INotebookService {
	return &notebookService{
		notebookRepository:      notebookRepository,
		noteRepository:          noteRepository,
		publisherService:        publisherService,
		noteEmbeddingRepository: noteEmbeddingRepository,
		db:                      db,
	}
}
