import type { AppUser, Role } from "../types";
import { makeId } from "./storage";

/**
 * Lightweight credential store (demo / client-side only).
 * Passwords are lightly obfuscated — NOT real security, just to avoid
 * plain-text in localStorage for this demo platform.
 */

export interface Account extends AppUser {
  passwordHash: string;
}

const ACCOUNTS_KEY = "smartmock_accounts_v1";
const SEEDED_KEY = "smartmock_accounts_seeded_v1";

function hash(pw: string): string {
  // simple deterministic obfuscation (djb2) — demo only
  let h = 5381;
  for (let i = 0; i < pw.length; i++) h = (h * 33) ^ pw.charCodeAt(i);
  return (h >>> 0).toString(36);
}

function read(): Account[] {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "[]") as Account[];
  } catch {
    return [];
  }
}
function write(list: Account[]) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
}

/** Pre-seeded role-bearing accounts so admins exist from day one. */
const SEED: { name: string; email: string; password: string; role: Role }[] = [
  { name: "Super Admin", email: "super@smartmock.ai", password: "super123", role: "super" },
  { name: "Sub Admin", email: "sub@smartmock.ai", password: "sub123", role: "sub" },
  { name: "Demo User", email: "user@smartmock.ai", password: "user123", role: "user" },
];

export function ensureSeeded() {
  if (localStorage.getItem(SEEDED_KEY)) return;
  const list = read();
  for (const s of SEED) {
    if (!list.some((a) => a.email === s.email)) {
      list.push({
        id: makeId(),
        name: s.name,
        email: s.email,
        role: s.role,
        passwordHash: hash(s.password),
      });
    }
  }
  write(list);
  localStorage.setItem(SEEDED_KEY, "1");
}

export interface AuthResult {
  ok: boolean;
  user?: AppUser;
  error?: string;
}

/** Role is derived from stored credentials, never chosen by the user. */
function roleForEmail(email: string): Role {
  const e = email.toLowerCase();
  if (e.endsWith("@admin.smartmock.ai") || e.startsWith("super@")) return "super";
  if (e.startsWith("sub@") || e.endsWith("@sub.smartmock.ai")) return "sub";
  return "user";
}

export function signIn(email: string, password: string): AuthResult {
  ensureSeeded();
  const e = email.trim().toLowerCase();
  if (!e || !password) return { ok: false, error: "Enter email and password." };
  const acc = read().find((a) => a.email.toLowerCase() === e);
  if (!acc) return { ok: false, error: "No account found with this email." };
  if (acc.passwordHash !== hash(password))
    return { ok: false, error: "Incorrect password." };
  const { passwordHash: _ph, ...user } = acc;
  return { ok: true, user };
}

export function signUp(
  name: string,
  email: string,
  password: string
): AuthResult {
  ensureSeeded();
  const e = email.trim().toLowerCase();
  if (!name.trim()) return { ok: false, error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    return { ok: false, error: "Enter a valid email address." };
  if (password.length < 5)
    return { ok: false, error: "Password must be at least 5 characters." };
  const list = read();
  if (list.some((a) => a.email.toLowerCase() === e))
    return { ok: false, error: "An account with this email already exists." };

  // Role is automatically determined from the email pattern.
  const role = roleForEmail(e);
  const acc: Account = {
    id: makeId(),
    name: name.trim(),
    email: e,
    role,
    passwordHash: hash(password),
  };
  list.push(acc);
  write(list);
  const { passwordHash: _ph, ...user } = acc;
  return { ok: true, user };
}

/* ----------------------------------------------------------------
 * Account management (Super Admin)
 * ---------------------------------------------------------------- */

/** All accounts without password hashes. */
export function listAccounts(): AppUser[] {
  ensureSeeded();
  return read().map(({ passwordHash: _ph, ...u }) => u);
}

export interface AdminResult {
  ok: boolean;
  error?: string;
}

/** Super Admin creates an account with an explicit role. */
export function adminCreateAccount(
  name: string,
  email: string,
  password: string,
  role: Role
): AdminResult {
  ensureSeeded();
  const e = email.trim().toLowerCase();
  if (!name.trim()) return { ok: false, error: "Name is required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))
    return { ok: false, error: "Enter a valid email." };
  if (password.length < 5)
    return { ok: false, error: "Password must be at least 5 characters." };
  const list = read();
  if (list.some((a) => a.email.toLowerCase() === e))
    return { ok: false, error: "Email already exists." };
  list.push({
    id: makeId(),
    name: name.trim(),
    email: e,
    role,
    passwordHash: hash(password),
  });
  write(list);
  return { ok: true };
}

export function adminSetRole(id: string, role: Role): AdminResult {
  const list = read();
  const acc = list.find((a) => a.id === id);
  if (!acc) return { ok: false, error: "Account not found." };
  acc.role = role;
  write(list);
  return { ok: true };
}

export function adminResetPassword(id: string, password: string): AdminResult {
  if (password.length < 5)
    return { ok: false, error: "Password must be at least 5 characters." };
  const list = read();
  const acc = list.find((a) => a.id === id);
  if (!acc) return { ok: false, error: "Account not found." };
  acc.passwordHash = hash(password);
  write(list);
  return { ok: true };
}

export function adminDeleteAccount(id: string): AdminResult {
  write(read().filter((a) => a.id !== id));
  return { ok: true };
}
