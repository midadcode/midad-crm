package models

import "time"

const (
	StageOpen = "open"
	StageWon  = "won"
	StageLost = "lost"
)

var StageKinds = []string{StageOpen, StageWon, StageLost}

type PipelineStage struct {
	ID          int64     `json:"id"`
	Name        string    `json:"name"`
	Position    int64     `json:"position"`
	Probability int64     `json:"probability"`
	Kind        string    `json:"kind"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

func (s PipelineStage) Closed() bool {
	return s.Kind != StageOpen
}
