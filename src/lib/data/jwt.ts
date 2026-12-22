// 100% offline JWT decoder & HS256/HS384/HS512 signature verifier via Web Crypto.
function utf8ToBytes(str: string): Uint8Array {
  return new TextEncoder().encode(str);
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!cleaned) return new Uint8Array(0);
  const padLen = (4 - (cleaned.length % 4)) % 4;
  const padded = cleaned + "=".repeat(padLen);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded)) {
    throw new Error("Invalid Base64 character sequence.");
  }
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export interface JwtClaimStatus {
  name: "iat" | "nbf" | "exp";
  raw: number;
  iso: string;
  label: string;
  expired?: boolean;
  notYetValid?: boolean;
}

export interface DecodedJwt {
  valid: boolean;
  error?: string;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  signatureB64Url?: string;
  signingInput?: string;
  alg?: string;
  claims: JwtClaimStatus[];
  isExpired: boolean;
}

function toBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function formatDuration(sec: number): string {
  const abs = Math.abs(Math.round(sec));
  if (abs < 60) return `${abs}s`;
  if (abs < 3600) return `${Math.floor(abs / 60)}m ${abs % 60}s`;
  if (abs < 86400) return `${Math.floor(abs / 3600)}h ${Math.floor((abs % 3600) / 60)}m`;
  return `${Math.floor(abs / 86400)}d ${Math.floor((abs % 86400) / 3600)}h`;
}

export function decodeJwt(token: string, nowSec = Math.floor(Date.now() / 1000)): DecodedJwt {
  const cleaned = token.trim().replace(/^Bearer\s+/i, "");
  if (!cleaned) {
    return { valid: false, error: "Paste a JWT token (header.payload.signature).", claims: [], isExpired: false };
  }

  const parts = cleaned.split(".");
  if (parts.length !== 3) {
    return {
      valid: false,
      error: `Expected 3 dot-separated segments, found ${parts.length}.`,
      claims: [],
      isExpired: false,
    };
  }

  const [headerPart, payloadPart, signaturePart] = parts;

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    const parsedHeader = JSON.parse(bytesToUtf8(base64ToBytes(headerPart)));
    if (!parsedHeader || typeof parsedHeader !== "object" || Array.isArray(parsedHeader)) {
      throw new Error("JWT header must be a JSON object.");
    }
    header = parsedHeader as Record<string, unknown>;
  } catch (err) {
    return {
      valid: false,
      error: `Invalid JWT header: ${err instanceof Error ? err.message : String(err)}`,
      claims: [],
      isExpired: false,
    };
  }

  try {
    const parsedPayload = JSON.parse(bytesToUtf8(base64ToBytes(payloadPart)));
    if (!parsedPayload || typeof parsedPayload !== "object" || Array.isArray(parsedPayload)) {
      throw new Error("JWT payload must be a JSON object.");
    }
    payload = parsedPayload as Record<string, unknown>;
  } catch (err) {
    return {
      valid: false,
      error: `Invalid JWT payload: ${err instanceof Error ? err.message : String(err)}`,
      claims: [],
      isExpired: false,
    };
  }

  const claims: JwtClaimStatus[] = [];
  let isExpired = false;

  for (const name of ["iat", "nbf", "exp"] as const) {
    const val = payload[name];
    if (typeof val === "number" && Number.isFinite(val)) {
      const iso = new Date(val * 1000).toISOString();
      const diff = val - nowSec;
      if (name === "exp") {
        const expired = val <= nowSec;
        if (expired) isExpired = true;
        claims.push({
          name,
          raw: val,
          iso,
          expired,
          label: expired ? `Expired ${formatDuration(diff)} ago` : `Expires in ${formatDuration(diff)}`,
        });
      } else if (name === "nbf") {
        const notYetValid = val > nowSec;
        claims.push({
          name,
          raw: val,
          iso,
          notYetValid,
          label: notYetValid ? `Valid in ${formatDuration(diff)}` : `Active since ${formatDuration(diff)} ago`,
        });
      } else {
        claims.push({
          name,
          raw: val,
          iso,
          label: `Issued ${formatDuration(diff)} ${diff >= 0 ? "from now" : "ago"}`,
        });
      }
    }
  }

  return {
    valid: true,
    header,
    payload,
    signatureB64Url: signaturePart,
    signingInput: `${headerPart}.${payloadPart}`,
    alg: typeof header.alg === "string" ? header.alg : undefined,
    claims,
    isExpired,
  };
}

const HMAC_HASH_MAP: Record<string, "SHA-256" | "SHA-384" | "SHA-512"> = {
  HS256: "SHA-256",
  HS384: "SHA-384",
  HS512: "SHA-512",
};

export async function verifyJwtHmac(
  token: string,
  secret: string,
): Promise<{ verified: boolean; reason: string; unsupported?: boolean }> {
  const decoded = decodeJwt(token);
  if (!decoded.valid || !decoded.signingInput || decoded.signatureB64Url === undefined) {
    return { verified: false, reason: decoded.error ?? "Invalid JWT token." };
  }
  const alg = decoded.alg ?? "";
  const hashName = HMAC_HASH_MAP[alg];
  if (!hashName) {
    return {
      verified: false,
      unsupported: true,
      reason: `Offline signature verification supports HS256 / HS384 / HS512 (token uses "${alg || "unknown"}").`,
    };
  }
  if (!secret) {
    return { verified: false, reason: "Enter an HMAC secret to verify the signature." };
  }

  const secretBytes = utf8ToBytes(secret);
  const keyBuf = new Uint8Array(secretBytes.byteLength);
  keyBuf.set(secretBytes);

  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    keyBuf.buffer,
    { name: "HMAC", hash: { name: hashName } },
    false,
    ["sign"],
  );

  const msgBytes = utf8ToBytes(decoded.signingInput);
  const msgBuf = new Uint8Array(msgBytes.byteLength);
  msgBuf.set(msgBytes);

  const sig = new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, msgBuf.buffer));
  const computed = toBase64Url(sig);

  if (computed === decoded.signatureB64Url) {
    return { verified: true, reason: `Valid ${alg} signature (verified locally via Web Crypto).` };
  }
  return { verified: false, reason: `Signature mismatch for ${alg}.` };
}
