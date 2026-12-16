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
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
)

type INoteRepository interface {
	UsingTx(ctx context.Context, tx database.DatabaseQueryer) INoteRepository
	Create(ctx context.Context, note *entity.Note) error
	FindById(ctx context.Context, id uuid.UUID) (*entity.Note, error)
	Update(ctx context.Context, note *entity.Note) error
	Delete(ctx context.Context, id uuid.UUID) error
	MoveNote(ctx context.Context, id uuid.UUID, notebookId uuid.UUID) error
	DeleteByNotebookId(ctx context.Context, notebookId uuid.UUID) error
	GetByNotebookIds(ctx context.Context, notebookIds []uuid.UUID) ([]*entity.Note, error)
	GetByNoteIds(ctx context.Context, noteIds []uuid.UUID) ([]*entity.Note, error)
}

type noteRepository struct {
	db database.DatabaseQueryer
}

func (n *noteRepository) UsingTx(ctx context.Context, tx database.DatabaseQueryer) INoteRepository {
	return &noteRepository{db: tx}
}

func (n *noteRepository) Create(ctx context.Context, note *entity.Note) error {
	_, err := n.db.Exec(
		ctx,
		`INSERT INTO note (id, title, content, notebook_id, created_at, updated_at, deleted_at, is_deleted) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		note.Id,
		note.Title,
		note.Content,
		note.NotebookId,
		note.CreatedAt,
		note.UpdatedAt,
		note.DeletedAt,
		note.IsDeleted,
	)

	if err != nil {
		return err
	}

	return nil
}

func (n *noteRepository) FindById(ctx context.Context, id uuid.UUID) (*entity.Note, error) {
	row := n.db.QueryRow(
		ctx,
		`SELECT id, title, content, notebook_id, created_at, updated_at, deleted_at, is_deleted FROM note WHERE id = $1 AND is_deleted = false`,
		id,
	)

	note := &entity.Note{}
	err := row.Scan(
		&note.Id,
		&note.Title,
		&note.Content,
		&note.NotebookId,
		&note.CreatedAt,
		&note.UpdatedAt,
		&note.DeletedAt,
		&note.IsDeleted,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, serverutils.ErrNotFound
		}
		return nil, err
	}

	return note, nil
}

func (n *noteRepository) Update(ctx context.Context, note *entity.Note) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE note SET title = $1, content = $2, updated_at = $3, deleted_at = $4, is_deleted = $5 WHERE id = $6`,
		note.Title,
		note.Content,
		note.UpdatedAt,
		note.DeletedAt,
		note.IsDeleted,
		note.Id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *noteRepository) Delete(ctx context.Context, id uuid.UUID) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE note SET deleted_at = $1, is_deleted = $2 WHERE id = $3`,
		&time.Time{},
		true,
		id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *noteRepository) MoveNote(ctx context.Context, id uuid.UUID, notebookId uuid.UUID) error {
	timeNow := time.Now()
	_, err := n.db.Exec(
		ctx,
		`UPDATE note SET notebook_id = $1, updated_at = $2 WHERE id = $3`,
		notebookId,
		&timeNow,
		id,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *noteRepository) DeleteByNotebookId(ctx context.Context, notebookId uuid.UUID) error {
	_, err := n.db.Exec(
		ctx,
		`UPDATE note SET deleted_at = $1, is_deleted = $2 WHERE notebook_id = $3`,
		&time.Time{},
		true,
		notebookId,
	)
	if err != nil {
		return err
	}
	return nil
}

func (n *noteRepository) GetByNotebookIds(ctx context.Context, notebookIds []uuid.UUID) ([]*entity.Note, error) {
	if len(notebookIds) == 0 {
		return []*entity.Note{}, nil
	}

	pgUUIDs := make([]pgtype.UUID, 0, len(notebookIds))
	for _, id := range notebookIds {
		pgUUIDs = append(pgUUIDs, pgtype.UUID{Bytes: [16]byte(id), Valid: true})
	}

	query := `SELECT id, title, content, notebook_id, created_at, updated_at, deleted_at, is_deleted FROM note WHERE notebook_id = ANY($1::uuid[]) AND is_deleted = false`
	rows, err := n.db.Query(ctx, query, pgUUIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	notes := []*entity.Note{}
	for rows.Next() {
		note := &entity.Note{}
		err := rows.Scan(
			&note.Id,
			&note.Title,
			&note.Content,
			&note.NotebookId,
			&note.CreatedAt,
			&note.UpdatedAt,
			&note.DeletedAt,
			&note.IsDeleted,
		)
		if err != nil {
			return nil, err
		}
		notes = append(notes, note)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return notes, nil
}

func (n *noteRepository) GetByNoteIds(ctx context.Context, noteIds []uuid.UUID) ([]*entity.Note, error) {
	if len(noteIds) == 0 {
		return []*entity.Note{}, nil
	}

	pgUUIDs := make([]pgtype.UUID, 0, len(noteIds))
	for _, id := range noteIds {
		pgUUIDs = append(pgUUIDs, pgtype.UUID{Bytes: [16]byte(id), Valid: true})
	}

	query := `SELECT id, title, content, notebook_id, created_at, updated_at, deleted_at, is_deleted FROM note WHERE id = ANY($1::uuid[]) AND is_deleted = false`
	rows, err := n.db.Query(ctx, query, pgUUIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	notes := []*entity.Note{}
	for rows.Next() {
		note := &entity.Note{}
		err := rows.Scan(
			&note.Id,
			&note.Title,
			&note.Content,
			&note.NotebookId,
			&note.CreatedAt,
			&note.UpdatedAt,
			&note.DeletedAt,
			&note.IsDeleted,
		)
		if err != nil {
			return nil, err
		}
		notes = append(notes, note)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	return notes, nil
}

func NewNoteRepository(db *pgxpool.Pool) INoteRepository {
	return &noteRepository{
		db: db,
	}
}
