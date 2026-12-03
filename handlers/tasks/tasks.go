package tasks

import (
	"strconv"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
)

var DueFilters = []string{"overdue", "today", "week"}

type Filters struct {
	AssignedTo string `json:"assigned_to"`
	Due        string `json:"due"`
	Done       bool   `json:"done"`
}

type Task struct {
	models.Activity
	Overdue bool `json:"overdue"`
}

func Index(r *web.Request) *web.Response {
	filters, err := r.Query[Filters]()
	if err != nil {
		return web.Fail(err)
	}

	now := date.Now(r)

	query := model.Query[models.Activity]().With("assigned_to").WhereEq("kind", "task")
	if !filters.Done {
		query = query.WhereNull("completed_at")
	}

	switch filters.AssignedTo {
	case "":
	case "me":
		query = query.WhereEq("assigned_to_id", r.User[models.User]().ID)
	default:
		id, err := strconv.ParseInt(filters.AssignedTo, 10, 64)
		if err != nil || id <= 0 {
			return web.Invalid("assigned_to", "Filter by a user id or \"me\".")
		}
		query = query.WhereEq("assigned_to_id", id)
	}

	switch filters.Due {
	case "":
		query = query.WhereNotNull("due_at")
	case "overdue":
		query = query.WhereNotNull("due_at").WhereLt("due_at", now)
	case "today":
		start := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
		query = query.WhereBetween("due_at", start, start.Add(24*time.Hour))
	case "week":
		query = query.WhereNotNull("due_at").WhereLe("due_at", now.Add(7*24*time.Hour))
	default:
		return web.Invalid("due", "Filter by overdue, today, or week.")
	}

	activities, err := query.
		OrderByRaw("due_at IS NULL").
		OrderBy("due_at").
		OrderBy("id").
		Limit(100).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	tasks := make([]Task, 0, len(activities))
	for _, activity := range activities {
		tasks = append(tasks, Task{
			Activity: activity,
			Overdue:  activity.DueAt != nil && activity.DueAt.Before(now) && activity.CompletedAt == nil,
		})
	}

	return web.JSON(map[string]any{"data": tasks})
}
