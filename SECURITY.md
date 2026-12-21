# Security policy

## Supported versions

Security fixes are applied to the `main` branch and the latest release.

## Reporting a vulnerability

**Please do not open a public issue for a security problem.**

Report it privately through
[GitHub private vulnerability reporting](https://github.com/davidedadde/apprendimy/security/advisories/new).

Include, where possible:

- the affected file, route or feature
- steps to reproduce, or a proof of concept
- the impact you expect
- any suggested fix

Never include real API keys, personal data or production database contents.

You can expect a first reply within 7 days. Once the report is confirmed, we
will agree on a disclosure date with you and credit you in the advisory unless
you prefer to stay anonymous.

Please test only against your own local or self-hosted instance, using accounts
you control.

## How secrets are handled

### User credentials (BYOK)

Users can store two kinds of credentials: an OpenAI API key, used for media
transcription, and S3-compatible storage credentials.

- They are encrypted on the server with AES-256-GCM before being written to the
  database, using a new random IV each time
  ([`@apprendimy/byok`](packages/byok)).
- Each value is bound to its user and purpose, so it cannot be moved to another
  account. Values saved before this was introduced gain it when they are saved
  again or rotated.
- The API returns only a masked version of a stored key.
- They must never be logged, sent to the client, or included in error messages.

### `APP_ENCRYPTION_KEY`

The encryption key is derived from this variable. Anyone who has both this value
and the database can decrypt every stored credential.

- Generate it with `openssl rand -base64 32`. Do not reuse `AUTH_SECRET`.
- Set it explicitly. If it is missing, the app falls back to `AUTH_SECRET`, so
  rotating `AUTH_SECRET` would also make stored credentials unreadable.
- Use a different value for each environment, and store it in your host's secret
  manager. Never commit it or prefix it with `NEXT_PUBLIC_`.

To rotate it:

1. Move the current value to `APP_ENCRYPTION_KEY_PREVIOUS` and set a new
   `APP_ENCRYPTION_KEY`.
2. Deploy. Each credential is encrypted again the next time it is used.
3. Remove `APP_ENCRYPTION_KEY_PREVIOUS` later. Users whose credentials were not
   used in the meantime will have to enter them again.

If you think the key has leaked, rotation is not enough: also ask affected users
to revoke their keys with the original provider.

### Superadmin console

`/superadmin` uses `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD`. Replace the
example values before deploying, or leave both empty to disable the console.

### Outbound requests

The server fetches some user-supplied URLs, such as media links and storage
endpoints. These requests go through
[`lib/net/safe-fetch.ts`](lib/net/safe-fetch.ts), which rejects private network
addresses. Use the same helper for any new feature that fetches a
user-supplied URL. Do not set `ALLOW_PRIVATE_NETWORK_URLS` on a public instance.

## Known limitations

- Rate limits are kept in memory for each server instance, so they are not
  shared across serverless instances.
