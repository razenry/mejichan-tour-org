import crypto from "node:crypto";

/**
 * Production password hashing (Argon2id via @node-rs/argon2) with OWASP defaults
 * and graceful scrypt fallback if native Argon2id is unavailable in an environment.
 */

export interface PasswordValidationResult {
  ok: boolean;
  error?: string;
}

export function validatePasswordStrength(password: string): PasswordValidationResult {
  if (typeof password !== "string" || password.length < 10) {
    return { ok: false, error: "Password minimal 10 karakter." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Password maksimal 128 karakter." };
  }
  if (!/[A-Z]/.test(password)) {
    return { ok: false, error: "Password harus mengandung minimal 1 huruf besar (A-Z)." };
  }
  if (!/[a-z]/.test(password)) {
    return { ok: false, error: "Password harus mengandung minimal 1 huruf kecil (a-z)." };
  }
  if (!/[0-9]/.test(password)) {
    return { ok: false, error: "Password harus mengandung minimal 1 angka (0-9)." };
  }
  return { ok: true };
}

type Argon2Module = {
  hash: (
    password: string,
    options?: {
      algorithm?: number;
      memoryCost?: number;
      timeCost?: number;
      parallelism?: number;
    },
  ) => Promise<string>;
  verify: (hashed: string, password: string) => Promise<boolean>;
  Algorithm?: { Argon2id: number };
};

let argon2Promise: Promise<Argon2Module | null> | null = null;

async function loadArgon2(): Promise<Argon2Module | null> {
  if (!argon2Promise) {
    argon2Promise = import("@node-rs/argon2")
      .then((mod) => mod as unknown as Argon2Module)
      .catch(() => null);
  }
  return argon2Promise;
}

function hashWithScrypt(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    const N = 32768;
    const r = 8;
    const p = 1;
    crypto.scrypt(password, salt, 64, { N, r, p, maxmem: 64 * 1024 * 1024 }, (err, derived) => {
      if (err) return reject(err);
      resolve(`$scrypt$n=${N},r=${r},p=${p}$${salt.toString("base64url")}$${derived.toString("base64url")}`);
    });
  });
}

function verifyWithScrypt(stored: string, password: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const parts = stored.split("$");
      if (parts.length !== 5 || parts[1] !== "scrypt") return resolve(false);
      const params = Object.fromEntries(
        parts[2].split(",").map((kv) => {
          const [k, v] = kv.split("=");
          return [k, Number(v)];
        }),
      );
      const salt = Buffer.from(parts[3], "base64url");
      const expected = Buffer.from(parts[4], "base64url");
      crypto.scrypt(
        password,
        salt,
        expected.length,
        {
          N: params.n || 32768,
          r: params.r || 8,
          p: params.p || 1,
          maxmem: 64 * 1024 * 1024,
        },
        (err, derived) => {
          if (err || derived.length !== expected.length) return resolve(false);
          resolve(crypto.timingSafeEqual(derived, expected));
        },
      );
    } catch {
      resolve(false);
    }
  });
}

export async function hashPassword(password: string): Promise<string> {
  const argon2 = await loadArgon2();
  if (argon2) {
    return argon2.hash(password, {
      algorithm: argon2.Algorithm?.Argon2id ?? 2,
      memoryCost: 19456, // 19 MiB (OWASP Argon2id baseline)
      timeCost: 2,
      parallelism: 1,
    });
  }
  return hashWithScrypt(password);
}

export async function verifyPassword(passwordHash: string, candidate: string): Promise<boolean> {
  if (!passwordHash || !candidate) return false;
  if (passwordHash.startsWith("$scrypt$")) {
    return verifyWithScrypt(passwordHash, candidate);
  }
  if (passwordHash.startsWith("$argon2")) {
    const argon2 = await loadArgon2();
    if (!argon2) return false;
    try {
      return await argon2.verify(passwordHash, candidate);
    } catch {
      return false;
    }
  }
  return false;
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function safeEqualStrings(a: string, b: string): boolean {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}
