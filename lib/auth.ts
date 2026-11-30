// Usa a Web Crypto API (globalThis.crypto) em vez do módulo "crypto" do
// Node, porque este arquivo também é usado pelo middleware, que roda no
// Edge Runtime (não tem o módulo "crypto" do Node, só a Web Crypto API).

export const ADMIN_COOKIE_NAME = "studio_admin_session";

/**
 * Autenticação simples de admin: uma única senha (ADMIN_PASSWORD, no .env).
 * Em vez de guardar a senha no cookie, guardamos um token assinado
 * (HMAC) derivado dela + um segredo, então o cookie nunca expõe a senha.
 */
function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET não configurado no .env");
  }
  return secret;
}

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message)
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function createAdminToken(password: string) {
  return hmacHex(getSecret(), password);
}

export function isValidAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    throw new Error("ADMIN_PASSWORD não configurado no .env");
  }
  return constantTimeEqual(password, expected);
}

export async function isValidAdminToken(token: string | undefined | null) {
  if (!token) return false;
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  const expectedToken = await createAdminToken(expected);
  return constantTimeEqual(token, expectedToken);
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}
