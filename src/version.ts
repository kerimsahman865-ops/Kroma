export const APP_VERSION = '2.0.0';
export const REMOTE_VERSION_URL =
  'https://kerimsahman865-ops.github.io/Kroma/version.json';
export const DEFAULT_WINDOWS_DOWNLOAD_URL =
  'https://github.com/kerimsahman865-ops/Kroma/releases/latest/download/Kroma-Studio-Setup.zip';

export interface RemoteVersionInfo {
  version: string;
  title?: string;
  notes?: string;
  mandatory?: boolean;
  downloadUrl?: string;
  webUrl?: string;
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}
