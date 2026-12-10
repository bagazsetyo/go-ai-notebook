package database

import (
	"context"
	"log"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func ConnectDB(connectionString string) *pgxpool.Pool {
	config, err := pgxpool.ParseConfig(connectionString)
	if err != nil {
		log.Panicf("Unable to parse DB config: %v", err)
	}

	// Gunakan simple protocol agar pgx tidak memakai prepared statement cache.
	// Ini menghindari error "prepared statement already exists" saat koneksi
	// melewati proxy dengan transaction pooling, seperti PgBouncer.
	config.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeSimpleProtocol

	db, err := pgxpool.NewWithConfig(context.Background(), config)
	if err != nil {
		log.Panicf("Unable to connect to DB: %v", err)
	}

	err = db.Ping(context.Background())
	if err != nil {
		log.Panicf("Failed to ping: %v", err)
	}

	return db
}
