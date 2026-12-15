/**
 * Saving progress.
 *  - Always keeps a copy in this browser (localStorage), which may be unavailable.
 *  - When the game runs as a Claude artifact and the viewer is signed in, progress is
 *    also kept in the artifact's per-person database, so it follows them across devices.
 *  - When self-hosted, swap CloudSave for your own backend (accounts live there).
 */

import { migrate, type SaveData } from './progression';

const KEY = 'modern-poker/save/v1';

export function loadLocal(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrate(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function saveLocal(save: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* storage full or blocked: the cloud copy (if any) still works */
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

type Snapshot = { exists: boolean; data(): unknown; metadata?: { fromCache?: boolean } };
type DocRef = { get(): Promise<Snapshot>; set(value: unknown): Promise<unknown> };

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

export type CloudStatus = 'off' | 'connecting' | 'on' | 'error';

/** Per-person cloud save through the artifact runtime's `db` capability, if present. */
export class CloudSave {
  private ref: DocRef | null = null;
  private canWrite = false;
  private writing = false;
  private pending: SaveData | null = null;
  status: CloudStatus = 'off';

  async connect(onRemote: (save: SaveData) => void, onStatus: (s: CloudStatus) => void): Promise<void> {
    const claude = (globalThis as { claude?: { use?: (name: string) => Promise<any> } }).claude;
    if (!claude?.use) return;
    this.setStatus('connecting', onStatus);
    try {
      const user = await withTimeout(claude.use('user'), 20000);
      const db = await withTimeout(claude.use('db'), 20000);
      if (!user || !db) return this.setStatus('off', onStatus);
      const id: string | null = await withTimeout(user.id(), 10000);
      if (!id) return this.setStatus('off', onStatus);
      this.ref = db.doc(`data/users/${id}/progress`) as DocRef;
      const snap = await withTimeout(this.ref.get(), 10000);
      if (snap.exists) {
        onRemote(migrate(snap.data()));
        this.canWrite = true;
      } else if (!snap.metadata?.fromCache) {
        this.canWrite = true;
      }
      this.setStatus(this.canWrite ? 'on' : 'error', onStatus);
      if (this.canWrite && this.pending) this.flush();
    } catch {
      this.setStatus('error', onStatus);
    }
  }

  private setStatus(s: CloudStatus, cb: (s: CloudStatus) => void): void {
    this.status = s;
    cb(s);
  }

  /** Queue a write; only one write runs at a time and only the latest value is sent. */
  write(save: SaveData): void {
    this.pending = save;
    if (this.canWrite && !this.writing) this.flush();
  }

  private async flush(): Promise<void> {
    if (!this.ref || !this.pending) return;
    this.writing = true;
    const value = this.pending;
    this.pending = null;
    try {
      await withTimeout(this.ref.set(JSON.parse(JSON.stringify(value))), 15000);
    } catch {
      /* keep playing; the local copy is still there */
    } finally {
      this.writing = false;
      if (this.pending) this.flush();
    }
  }
}
