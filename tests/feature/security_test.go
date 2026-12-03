package feature_test

import (
	"testing"

	"go.laravel.com/laraveltest"

	"app/tests"
)

func TestHardenedHeadersRideOnEveryResponse(t *testing.T) {
	client := tests.New(t)

	res := client.Get("/login").AssertOK().
		AssertHeader("Referrer-Policy", "strict-origin-when-cross-origin").
		AssertHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()").
		AssertHeader("X-Frame-Options", "SAMEORIGIN").
		AssertHeader("X-Content-Type-Options", "nosniff")

	// Plain HTTP responses never tell browsers to pin HTTPS.
	res.AssertHeaderMissing("Strict-Transport-Security")
}

func TestHardenedHeadersRideOnAPIResponses(t *testing.T) {
	client := tests.New(t)

	client.GetJSON("/api/v1/version").AssertOK().
		AssertHeader("Referrer-Policy", "strict-origin-when-cross-origin").
		AssertHeaderMissing("Strict-Transport-Security")
}

func TestForwardedHeadersAreIgnoredOutsideProduction(t *testing.T) {
	client := tests.New(t)

	// APP_ENV=testing trusts no proxies, so a spoofed X-Forwarded-Proto
	// must not turn the request secure or add HSTS.
	client.WithIP("203.0.113.10").WithHeader("X-Forwarded-Proto", "https").
		Get("/login").AssertOK().
		AssertHeaderMissing("Strict-Transport-Security")
}

func TestProductionTrustsTheProxyAndPinsHTTPS(t *testing.T) {
	// Pin the session cookie name: it is derived from APP_NAME, which differs
	// between .env files (CI copies .env.example, a local clone may not).
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_ENV":        "production",
		"APP_URL":        "http://example.com",
		"SESSION_COOKIE": "midad_test_session",
	}))

	res := client.WithIP("203.0.113.10").WithHeader("X-Forwarded-Proto", "https").
		Get("/login").AssertOK().
		AssertHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains")

	if cookie := res.Cookie("midad_test_session"); cookie == nil {
		t.Fatal("expected the session cookie on the login page")
	} else if !cookie.Secure {
		t.Error("the session cookie must carry the Secure attribute over HTTPS")
	} else if !cookie.HttpOnly {
		t.Error("the session cookie must carry the HttpOnly attribute")
	}
}

func TestProductionWithoutHTTPSStaysQuiet(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{"APP_ENV": "production", "APP_URL": "http://example.com"}))

	client.Get("/login").AssertOK().
		AssertHeader("Referrer-Policy", "strict-origin-when-cross-origin").
		AssertHeaderMissing("Strict-Transport-Security")
}
