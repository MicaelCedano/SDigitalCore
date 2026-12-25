import { ORIGIN } from './config';

export type Release = {
  versionCode: number;
  versionName: string;
  url: string;
  sha256: string | null;
  notes: string;
};

export async function availableUpdate(
  installed: number,
): Promise<Release | null> {
  const response = await fetch(`${ORIGIN}/api/movil/version`);
  if (!response.ok) return null;
  const { release } = (await response.json()) as { release: Release | null };
  return release && release.versionCode > installed ? release : null;
}
