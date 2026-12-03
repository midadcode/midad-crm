package middleware

import "go.laravel.com/web"

// HardenedHeaders adds defense-in-depth response headers on top of the
// framework's SecurityHeaders: Referrer-Policy and Permissions-Policy on
// every response, and Strict-Transport-Security once the app is served over
// HTTPS (as it is behind Koyeb's proxy, which forwards the scheme).
type HardenedHeaders struct{}

// Handle runs next and sets the headers the response does not already carry.
func (HardenedHeaders) Handle(r *web.Request, next web.Next) *web.Response {
	res := next(r)

	if res.Header.Get("Referrer-Policy") == "" {
		res.Header.Set("Referrer-Policy", "strict-origin-when-cross-origin")
	}
	if res.Header.Get("Permissions-Policy") == "" {
		res.Header.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
	}
	if r.IsSecure() && res.Header.Get("Strict-Transport-Security") == "" {
		res.Header.Set("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
	}

	return res
}
