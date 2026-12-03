# Web authentication session

1. Store hashed, expiring Google callback exchange codes and refresh tokens in PostgreSQL. Test one-time exchange and refresh rotation.
2. Redirect Google callbacks to the web home and deliver the exchange code in a short-lived HttpOnly cookie. Require the configured web Origin on session endpoints.
3. Issue short-lived Bearer access tokens and rotate an HttpOnly refresh cookie. Restore the browser session on reload and revoke it on logout.
4. Apply the migration and verify the API and web entry points.
