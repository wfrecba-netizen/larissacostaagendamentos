// Usa a Web Crypto API (globalThis.crypto) em vez do módulo "crypto" do
// Node, porque este arquivo também é usado pelo middleware, que roda no
// Edge Runtime (não tem o módulo "crypto" do Node, só a Web Crypto API).

export const ADMIN_COOKIE_NAME = "studio_admin_session";

const PBKDF2_ITERATIONS = 100_000;
const HASH_BYTES = 32;

function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET não configurado no .env");
  }
  return secret;
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return bytesToHex(new Uint8Array(signature));
}

/**
 * Deriva um hash de senha com PBKDF2 (SHA-256, 100k iterações). Usado
 * tanto para conferir login quanto para gerar o hash de um usuário novo.
 */
export async function hashPassword(password: string, saltHex: string) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    keyMaterial,
    HASH_BYTES * 8
  );
  return bytesToHex(new Uint8Array(bits));
}

export function randomSaltHex(byteLength = 16) {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(byteLength)));
}

export async function verifyPassword(password: string, saltHex: string, expectedHashHex: string) {
  const computed = await hashPassword(password, saltHex);
  return constantTimeEqual(computed, expectedHashHex);
}

/**
 * Sessão assinada: "username.assinatura". A assinatura garante que o
 * cookie não pode ser forjado sem conhecer o ADMIN_SESSION_SECRET —
 * a validação não precisa consultar o banco a cada requisição.
 */
export async function createSessionToken(username: string) {
  const signature = await hmacHex(getSecret(), username);
  return `${username}.${signature}`;
}

export async function parseSessionToken(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  const separatorIndex = token.lastIndexOf(".");
  if (separatorIndex === -1) return null;

  const username = token.slice(0, separatorIndex);
  const signature = token.slice(separatorIndex + 1);
  const expectedSignature = await hmacHex(getSecret(), username);

  return constantTimeEqual(signature, expectedSignature) ? username : null;
}

export async function isValidAdminToken(token: string | undefined | null) {
  return (await parseSessionToken(token)) !== null;
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}
