package repository

import (
	"ai-notetaking-be/internal/entity"
	"ai-notetaking-be/internal/pkg/serverutils"
	"ai-notetaking-be/pkg/database"
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type INotebookRepository interface {
	UsingTx(ctx context.Context, tx database.DatabaseQueryer) INotebookRepository
	Create(ctx context.Context, notebook *entity.Notebook) error
	FindById(ctx context.Context, id uuid.UUID) (*entity.Notebook, error)
	Update(ctx context.Context, notebook *entity.Notebook) error
	DeleteById(ctx context.Context, notebook *entity.Notebook) error
	NullifyParentById(ctx context.Context, parentId uuid.UUID) error
	UpdateParentId(ctx context.Context, id uuid.UUID, parentId *uuid.UUID) error
	GetdAll(ctx context.Context) ([]*entity.Notebook, error)
}

type notebookRepository struct {
	db database.DatabaseQueryer
}

func (n *notebookRepository) UsingTx(ctx context.Context, tx database.DatabaseQueryer) INotebookRepository {
	return &notebookRepository{db: tx}
}

func (n *notebookRepository) FindById(ctx context.Context, id uuid.UUID) (*entity.Notebook, error) {
	row := n.db.QueryRow(
		ctx,
		`SELECT id, name, parent_id, created_at, updated_at, deleted_at, is_deleted FROM notebook WHERE id = $1`,
		id,
	)
	notebook := &entity.Notebook{}
	err := row.Scan(
		&notebook.Id,
		&notebook.Name,
		&notebook.ParentId,
		&notebook.CreatedAt,
		&notebook.UpdatedAt,
		&notebook.DeletedAt,
		&notebook.IsDeleted,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, serverutils.ErrNotFound
		}
		return nil, err
	}
	return notebook, nil
}

func (n *notebookRepository) Create(ctx context.Context, notebook *entity.Notebook) error {
	_, err := n.db.Exec(
		ctx,
		`INSERT INTO notebook (id, name, parent_id, created_at, updated_at, deleted_at, is_deleted) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		notebook.Id,
		notebook.Name,
		notebook.ParentId,
		notebook.CreatedAt,
		notebook.UpdatedAt,
		notebook.DeletedAt,
		notebook.IsDeleted,
	)

	if err != nil {
		return err
	}

	return nil
}

func (n *notebookRepository) Update(ctx context.Context, notebook *entity.Notebook) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE notebook SET name = $1, updated_at = $2 WHERE id = $3`,
		notebook.Name,
		notebook.UpdatedAt,
		notebook.Id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *notebookRepository) DeleteById(ctx context.Context, notebook *entity.Notebook) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE notebook SET deleted_at = $1, is_deleted = $2 WHERE id = $3`,
		notebook.DeletedAt,
		notebook.IsDeleted,
		notebook.Id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *notebookRepository) NullifyParentById(ctx context.Context, parentId uuid.UUID) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE notebook SET parent_id = NULL WHERE parent_id = $1`,
		parentId,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *notebookRepository) UpdateParentId(ctx context.Context, id uuid.UUID, parentId *uuid.UUID) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE notebook SET parent_id = $1, updated_at = $2 WHERE id = $3`,
		parentId,
		time.Now(),
		id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *notebookRepository) GetdAll(ctx context.Context) ([]*entity.Notebook, error) {
	rows, err := n.db.Query(
		ctx,
		`SELECT id, name, parent_id, created_at, updated_at, deleted_at, is_deleted FROM notebook WHERE is_deleted = false ORDER BY name ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	notebooks := make([]*entity.Notebook, 0)
	for rows.Next() {
		notebook := &entity.Notebook{}
		err := rows.Scan(
			&notebook.Id,
			&notebook.Name,
			&notebook.ParentId,
			&notebook.CreatedAt,
			&notebook.UpdatedAt,
			&notebook.DeletedAt,
			&notebook.IsDeleted,
		)
		if err != nil {
			return nil, err
		}
		notebooks = append([]*entity.Notebook{notebook}, notebooks...)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return notebooks, nil
}

func NewNotebookRepository(db *pgxpool.Pool) INotebookRepository {
	return &notebookRepository{
		db: db,
	}
}
