package feature_test

import (
	"strconv"

	"go.laravel.com/webtest"
)

func itoa(id int64) string {
	return strconv.FormatInt(id, 10)
}

// createdID reads data.id out of a JSON response. Numbers come back from the
// database sequence, which keeps counting across the tests that share a
// PostgreSQL database, so tests name their own records instead of assuming 1.
func createdID(res *webtest.Response) int64 {
	return res.JSON[struct {
		Data struct {
			ID int64 `json:"id"`
		} `json:"data"`
	}]().Data.ID
}
