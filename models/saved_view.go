package models

import (
	"time"

	"go.laravel.com/db"
)

type SavedView struct {
	ID        int64                   `json:"id"`
	UserID    int64                   `json:"user_id"`
	Module    string                  `json:"module"`
	Name      string                  `json:"name"`
	Filters   db.JSON[map[string]any] `json:"filters"`
	Sort      *string                 `json:"sort"`
	Shared    bool                    `json:"shared" db:",default"`
	CreatedAt time.Time               `json:"created_at"`
	UpdatedAt time.Time               `json:"updated_at"`

	Owner *User `json:"owner,omitzero" model:"belongs_to,foreign_key=user_id"`
}
