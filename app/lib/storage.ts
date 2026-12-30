import type { ProjectSession } from "~/types";
import { api, ApiError } from "./api";
import { parseAIJson } from "./utils";

const LOCAL_STORAGE_PREFIX = "proof:session:";

function getStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  if (typeof globalThis !== "undefined" && "localStorage" in globalThis) {
    return (globalThis as unknown as { localStorage: Storage }).localStorage;
  }
  return null;
}

function getLocalSessionEntries(storage: Storage): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith(LOCAL_STORAGE_PREFIX)) {
      const raw = storage.getItem(key);
      if (raw) entries.push([key, raw]);
    }
  }
  return entries;
}

/**
 * Local-First + Cloud SQLite Storage Adapter for Proof.
 * Guests persist in localStorage; authenticated users sync with `/api/projects`.
 */
export class SessionStorageAdapter {
  static async getSession(
    id: string,
    isAuthenticated = false,
  ): Promise<ProjectSession | null> {
    if (!id || id === "new") return null;

    const storage = getStorage();

    if (isAuthenticated) {
      try {
        const { session } = await api.getProject(id);
        if (session && storage) {
          storage.setItem(`${LOCAL_STORAGE_PREFIX}${id}`, JSON.stringify(session));
        }
        return session;
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          // Fall through to localStorage in case user just created locally before sync
        } else {
          console.warn("Cloud project read error:", err);
        }
      }
    }

    if (storage) {
      try {
        const localRaw = storage.getItem(`${LOCAL_STORAGE_PREFIX}${id}`);
        if (localRaw) {
          const parsed = parseAIJson<ProjectSession>(localRaw);
          if (parsed && parsed.id) return parsed;
        }
      } catch (err) {
        console.warn("LocalStorage read error:", err);
      }
    }

    return null;
  }

  static async saveSession(
    session: ProjectSession,
    isAuthenticated = false,
  ): Promise<void> {
    if (!session || !session.id) return;

    const storage = getStorage();
    if (storage) {
      try {
        storage.setItem(`${LOCAL_STORAGE_PREFIX}${session.id}`, JSON.stringify(session));
      } catch (err) {
        console.warn("LocalStorage write error:", err);
      }
    }

    if (isAuthenticated) {
      const { session: saved } = await api.saveProject(session);
      if (saved && storage) {
        storage.setItem(`${LOCAL_STORAGE_PREFIX}${session.id}`, JSON.stringify(saved));
      }
    }
  }

  static async listSessions(isAuthenticated = false): Promise<ProjectSession[]> {
    const storage = getStorage();

    if (isAuthenticated) {
      try {
        const { sessions } = await api.listProjects();
        return sessions;
      } catch (err) {
        console.warn("Cloud project list error:", err);
      }
    }

    const result: ProjectSession[] = [];
    if (storage) {
      for (const [, raw] of getLocalSessionEntries(storage)) {
        const parsed = parseAIJson<ProjectSession>(raw);
        if (parsed && parsed.id) {
          result.push(parsed);
        }
      }
    }
    result.sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
    return result;
  }

  static async deleteSession(id: string, isAuthenticated = false): Promise<void> {
    if (!id) return;
    const storage = getStorage();

    if (storage) {
      try {
        storage.removeItem(`${LOCAL_STORAGE_PREFIX}${id}`);
      } catch (err) {
        console.warn("LocalStorage delete error:", err);
      }
    }

    if (isAuthenticated) {
      await api.deleteProject(id);
    }
  }

  static async wipeAllSessions(isAuthenticated = false): Promise<number> {
    const storage = getStorage();
    let count = 0;

    if (storage) {
      const keys = getLocalSessionEntries(storage).map(([k]) => k);
      for (const k of keys) {
        storage.removeItem(k);
        count++;
      }
    }

    if (isAuthenticated) {
      const { deleted } = await api.wipeProjects();
      return Math.max(count, deleted);
    }

    return count;
  }

  static async syncLocalToCloud(): Promise<number> {
    const storage = getStorage();
    if (!storage) return 0;

    const sessions: ProjectSession[] = [];
    for (const [, raw] of getLocalSessionEntries(storage)) {
      const parsed = parseAIJson<ProjectSession>(raw);
      if (parsed && parsed.id) {
        sessions.push(parsed);
      }
    }

    if (sessions.length === 0) return 0;
    const { synced } = await api.syncProjects(sessions);
    return synced;
  }
}
