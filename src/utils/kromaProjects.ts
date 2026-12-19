import { AspectRatio, DrawingStroke, KromaClip } from '../types/kroma';
import { StudioAppId } from '../components/kroma/KromaLauncherModal';

export interface KromaProject {
  id: string;
  appId: Exclude<StudioAppId, 'mobile'>;
  title: string;
  aspectRatio: AspectRatio;
  clips: KromaClip[];
  drawingStrokes: DrawingStroke[];
  createdAt: number;
  updatedAt: number;
}

const PROJECTS_STORAGE_KEY = 'kroma_saved_projects_v1';

export function isElectronApp(): boolean {
  if (typeof navigator === 'undefined') return false;
  return navigator.userAgent.toLowerCase().includes('electron');
}

export function loadAllProjects(): KromaProject[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveAllProjectsToDisk(projects: KromaProject[]): void {
  if (!isElectronApp() || typeof window === 'undefined') return;
  try {
    void fetch('/__kroma/projects', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(projects),
    }).catch(() => undefined);
  } catch {
    // Ignore disk sync errors gracefully
  }
}

export function flushAllProjectsToDiskBeacon(projects: KromaProject[]): void {
  if (!isElectronApp() || typeof navigator === 'undefined' || !navigator.sendBeacon) return;
  try {
    const blob = new Blob([JSON.stringify(projects)], { type: 'application/json' });
    navigator.sendBeacon('/__kroma/projects', blob);
  } catch {
    // Ignore beacon failures
  }
}

export async function loadAllProjectsFromDisk(): Promise<KromaProject[] | null> {
  if (!isElectronApp() || typeof window === 'undefined') return null;
  try {
    const res = await fetch('/__kroma/projects', { cache: 'no-store' });
    if (!res.ok) return null;
    const parsed = await res.json();
    if (!Array.isArray(parsed)) return null;
    return parsed.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  } catch {
    return null;
  }
}

export function mergeProjects(local: KromaProject[], disk: KromaProject[]): KromaProject[] {
  const byId = new Map<string, KromaProject>();
  for (const p of [...local, ...disk]) {
    if (!p || !p.id) continue;
    const existing = byId.get(p.id);
    if (!existing || (p.updatedAt || 0) >= (existing.updatedAt || 0)) {
      byId.set(p.id, p);
    }
  }
  return Array.from(byId.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export function saveAllProjects(projects: KromaProject[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors gracefully
  }
  saveAllProjectsToDisk(projects);
}

export function createNewProject(
  appId: Exclude<StudioAppId, 'mobile'>,
  title = 'Untitled Project'
): KromaProject {
  const now = Date.now();
  return {
    id: `proj-${now}-${Math.random().toString(36).slice(2, 6)}`,
    appId,
    title,
    aspectRatio: appId === 'photo' ? '4:5' : '16:9',
    clips: [],
    drawingStrokes: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function upsertProject(projects: KromaProject[], project: KromaProject): KromaProject[] {
  const idx = projects.findIndex((p) => p.id === project.id);
  const next =
    idx >= 0
      ? projects.map((p) => (p.id === project.id ? project : p))
      : [project, ...projects];
  const sorted = [...next].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  saveAllProjects(sorted);
  return sorted;
}

export function removeProject(projects: KromaProject[], projectId: string): KromaProject[] {
  const next = projects.filter((p) => p.id !== projectId);
  saveAllProjects(next);
  return next;
}

export function formatProjectDate(timestamp: number): string {
  try {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
