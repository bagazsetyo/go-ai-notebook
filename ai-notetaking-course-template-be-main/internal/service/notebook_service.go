package service

import (
	"ai-notetaking-be/internal/dto"
	"ai-notetaking-be/internal/entity"
	"ai-notetaking-be/internal/repository"
	"context"
	"time"

	"github.com/google/uuid"
)

type INotebookService interface {
	Create(ctx context.Context, req *dto.CreateNotebookRequest) (*dto.CreateNotebookResponse, error)
	Show(ctx context.Context, id string) (*dto.ShowNotebookResponse, error)
}

type notebookService struct {
	notebookRepository repository.INotebookRepository
}

func (c *notebookService) Show(ctx context.Context, id string) (*dto.ShowNotebookResponse, error) {
	notebook, err := c.notebookRepository.FindById(ctx, uuid.MustParse(id))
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

	err := c.notebookRepository.Ping(ctx, notebook)
	if err != nil {
		return nil, err
	}

	return &dto.CreateNotebookResponse{
		Id: notebook.Id,
	}, nil
}

func NewNotebookService(notebookRepository repository.INotebookRepository) INotebookService {
	return &notebookService{
		notebookRepository: notebookRepository,
	}
}
