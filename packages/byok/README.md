# @apprendimy/byok

Encrypt the API keys your users give you (BYOK, "bring your own key") before you
store them.

- **AES-256-GCM** with a random IV for every value
- **Bound to its owner:** a value copied to another user cannot be decrypted
- **Key rotation:** change your secret without asking users for their keys again
- **No dependencies**, typed, synchronous

Works in Node.js 22 or later, including Next.js route handlers and server actions
on the Node.js runtime. It does not run in the browser or on the Edge runtime.

## Install

```bash
npm install @apprendimy/byok
```

Generate a secret and keep it in your environment, never in the database:

```bash
openssl rand -base64 32
```

## Usage

```ts
import { createKeyring, maskSecret } from "@apprendimy/byok";

const keyring = createKeyring({ secret: process.env.APP_ENCRYPTION_KEY! });

// Save
const payload = keyring.encrypt(apiKey, `user:${userId}:openai`);

// Read
const apiKey = keyring.decrypt(payload, `user:${userId}:openai`);

// Show
maskSecret(apiKey); // "sk-••••1234"
```

The second argument is the **context**. Build it from the owner and the purpose of
the value, and pass the same string to decrypt. It is not secret and is not
stored in the payload.

### Next.js route handler

```ts
// app/api/keys/route.ts
import { createKeyring, maskSecret } from "@apprendimy/byok";

export async function POST(req: Request) {
  const user = await requireUser(); // your authentication
  const { apiKey } = await req.json();

  const keyring = createKeyring({ secret: process.env.APP_ENCRYPTION_KEY! });
  await saveKey(user.id, keyring.encrypt(apiKey, `user:${user.id}:openai`));

  return Response.json({ masked: maskSecret(apiKey) });
}
```

## Rotating the secret

1. Set the new secret and keep the old one in `previousSecrets`:

   ```ts
   const keyring = createKeyring({
     secret: process.env.APP_ENCRYPTION_KEY!,
     previousSecrets: [process.env.APP_ENCRYPTION_KEY_PREVIOUS!],
   });
   ```

2. Re-encrypt the stored values, all at once or as you read them:

   ```ts
   if (keyring.needsRotation(payload)) {
     await saveKey(userId, keyring.rotate(payload, context));
   }
   ```

3. When no value needs rotation, remove the old secret.

## API

| Export | Description |
|---|---|
| `createKeyring({ secret, previousSecrets? })` | Creates a keyring. Secrets need at least 16 characters; 32 random bytes are recommended |
| `keyring.encrypt(plaintext, context)` | Returns a URL-safe string |
| `keyring.decrypt(payload, context)` | Returns the original value or throws |
| `keyring.needsRotation(payload)` | `true` if the current secret was not used |
| `keyring.rotate(payload, context)` | Decrypts, then encrypts with the current secret |
| `maskSecret(secret)` | Short form that is safe to display |
| `ByokError` | Error with a `code`, listed below |

| Code | Meaning |
|---|---|
| `INVALID_SECRET` | A secret is missing or too short |
| `INVALID_PAYLOAD` | The value was not created by this library |
| `UNKNOWN_KEY` | It was encrypted with a secret that is not in the keyring |
| `DECRYPTION_FAILED` | The context is wrong, or the value was modified |

## Security notes

- Payload format: `byok1.<key id>.<base64url(iv + tag + ciphertext)>`. The key ID
  is derived from the secret and does not reveal it.
- Encryption keys are derived with HKDF-SHA-256. HKDF does not strengthen weak
  passwords, so use a random secret.
- This protects a leaked database. It does not help if an attacker also has your
  environment variables.
- The library has not had an independent security audit.

Report vulnerabilities privately, as described in the
[security policy](https://github.com/davidedadde/apprendimy/blob/main/SECURITY.md).

## License

MIT
