import type { Test, AppUser, AttemptResult } from "../types";
import { seedTests } from "./seed";

const TESTS_KEY = "smartmock_tests_v2";
const USER_KEY = "smartmock_currentuser_v2";
const ATTEMPTS_KEY = "smartmock_attempts_v2";
const SEED_KEY = "smartmock_seeded_v2";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write<T>(key: string, val: T) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch (e) {
    console.warn("storage write failed", e);
  }
}

export function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ---- Tests ---- */
export function loadTests(): Test[] {
  if (!localStorage.getItem(SEED_KEY)) {
    write(TESTS_KEY, seedTests());
    localStorage.setItem(SEED_KEY, "1");
  }
  return read<Test[]>(TESTS_KEY, []);
}
export function saveTests(tests: Test[]) {
  write(TESTS_KEY, tests);
}
export function upsertTest(test: Test): Test[] {
  const tests = loadTests();
  const i = tests.findIndex((t) => t.id === test.id);
  if (i >= 0) tests[i] = test;
  else tests.unshift(test);
  saveTests(tests);
  return tests;
}
export function deleteTest(id: string): Test[] {
  const tests = loadTests().filter((t) => t.id !== id);
  saveTests(tests);
  return tests;
}

/* ---- Current user ---- */
export function loadUser(): AppUser | null {
  return read<AppUser | null>(USER_KEY, null);
}
export function saveUser(u: AppUser | null) {
  write(USER_KEY, u);
}

/* ---- Attempt history ---- */
export function loadAttempts(): AttemptResult[] {
  return read<AttemptResult[]>(ATTEMPTS_KEY, []);
}
export function addAttempt(a: AttemptResult): AttemptResult[] {
  const all = loadAttempts();
  all.unshift(a);
  write(ATTEMPTS_KEY, all);
  return all;
}
