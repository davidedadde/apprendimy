import assert from "node:assert/strict";
import { test } from "node:test";
import { ByokError, createKeyring, maskSecret } from "../src/index.ts";

const OLD = "old-secret-0123456789-0123456789";
const NEW = "new-secret-0123456789-0123456789";
const CONTEXT = "user:1:openai";

const throwsCode = (code: string, fn: () => unknown) =>
  assert.throws(fn, (e) => e instanceof ByokError && e.code === code);

test("round trip, including unicode and empty values", () => {
  const ring = createKeyring({ secret: NEW });
  for (const value of ["sk-test-123", "", "chiave ✓ 🔑"]) {
    assert.equal(ring.decrypt(ring.encrypt(value, CONTEXT), CONTEXT), value);
  }
});

test("the same value never encrypts to the same payload", () => {
  const ring = createKeyring({ secret: NEW });
  assert.notEqual(ring.encrypt("a", CONTEXT), ring.encrypt("a", CONTEXT));
});

test("a payload cannot be moved to another context", () => {
  const ring = createKeyring({ secret: NEW });
  const payload = ring.encrypt("a", CONTEXT);
  throwsCode("DECRYPTION_FAILED", () => ring.decrypt(payload, "user:2:openai"));
});

test("a modified payload is rejected", () => {
  const ring = createKeyring({ secret: NEW });
  const [version, id, body] = ring.encrypt("secret", CONTEXT).split(".");
  const bytes = Buffer.from(body!, "base64url");
  for (const index of [0, 12, bytes.length - 1]) {
    const copy = Buffer.from(bytes);
    copy[index]! ^= 1;
    throwsCode("DECRYPTION_FAILED", () =>
      ring.decrypt(`${version}.${id}.${copy.toString("base64url")}`, CONTEXT)
    );
  }
});

test("rotation keeps old payloads readable until they are re-encrypted", () => {
  const payload = createKeyring({ secret: OLD }).encrypt("a", CONTEXT);
  const ring = createKeyring({ secret: NEW, previousSecrets: [OLD] });
  assert.equal(ring.needsRotation(payload), true);
  assert.equal(ring.decrypt(payload, CONTEXT), "a");

  const rotated = ring.rotate(payload, CONTEXT);
  const after = createKeyring({ secret: NEW });
  assert.equal(after.needsRotation(rotated), false);
  assert.equal(after.decrypt(rotated, CONTEXT), "a");
  throwsCode("UNKNOWN_KEY", () => after.decrypt(payload, CONTEXT));
});

test("invalid secrets and payloads are reported", () => {
  throwsCode("INVALID_SECRET", () => createKeyring({ secret: "short" }));
  throwsCode("INVALID_SECRET", () =>
    createKeyring({ secret: NEW, previousSecrets: [""] })
  );
  const ring = createKeyring({ secret: NEW });
  for (const bad of ["", "a.b.c", "byok1.x.", "iv:tag:data"]) {
    throwsCode("INVALID_PAYLOAD", () => ring.decrypt(bad, CONTEXT));
  }
});

test("maskSecret never reveals short values", () => {
  assert.equal(maskSecret("sk-abcdefgh1234"), "sk-••••1234");
  assert.equal(maskSecret("short"), "••••");
});
