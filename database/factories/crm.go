package factories

import (
	"go.laravel.com/factory"

	"app/models"
)

var Company = factory.New(func(fake *factory.Faker) models.Company {
	return models.Company{
		Name:     fake.Unique().Company(),
		Industry: new("Software"),
		City:     new("Cairo"),
		Country:  new("Egypt"),
	}
})

var Contact = factory.New(func(fake *factory.Faker) models.Contact {
	return models.Contact{
		FirstName: fake.FirstName(),
		LastName:  fake.LastName(),
		Email:     fake.Unique().Email(),
		Status:    "lead",
	}
})

var PipelineStage = factory.New(func(fake *factory.Faker) models.PipelineStage {
	return models.PipelineStage{
		Name:        fake.Unique().Word(),
		Position:    int64(fake.Number(1, 100000)),
		Probability: 10,
		Kind:        models.StageOpen,
	}
})

func WonStage(_ *factory.Faker, stage *models.PipelineStage) {
	stage.Kind = models.StageWon
	stage.Probability = 100
}

func LostStage(_ *factory.Faker, stage *models.PipelineStage) {
	stage.Kind = models.StageLost
	stage.Probability = 0
}

var Deal = factory.New(func(fake *factory.Faker) models.Deal {
	return models.Deal{
		Title:       fake.Sentence(),
		AmountCents: 150000,
		Currency:    "EGP",
	}
})

var Activity = factory.New(func(fake *factory.Faker) models.Activity {
	return models.Activity{Kind: "note", Subject: fake.Sentence()}
})
