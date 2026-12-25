/** Versión publicada de la app Android (GitHub Releases, etiquetas `android-v<versionCode>`). */
const REPOSITORY = "MicaelCedano/SDigitalCore";

export type AndroidRelease = { versionCode: number; versionName: string; url: string; sha256: string | null; notes: string };

type GithubRelease = {
  tag_name: string;
  name: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; digest?: string | null }[];
};

export function pickAndroidRelease(releases: GithubRelease[]): AndroidRelease | null {
  const found: AndroidRelease[] = [];
  for (const release of releases) {
    const code = Number(/^android-v(\d+)$/.exec(release.tag_name)?.[1]);
    const apk = release.assets.find((asset) => asset.name.endsWith(".apk"));
    if (!code || !apk || release.draft || release.prerelease) continue;
    found.push({
      versionCode: code,
      versionName: release.name || release.tag_name,
      url: apk.browser_download_url,
      sha256: apk.digest?.replace(/^sha256:/, "") ?? null,
      notes: (release.body ?? "").slice(0, 2000),
    });
  }
  return found.sort((a, b) => b.versionCode - a.versionCode)[0] ?? null;
}

export async function latestAndroidRelease() {
  const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/releases?per_page=30`, {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "SDigitalCore-updates" },
    next: { revalidate: 300 },
  });
  if (!response.ok) throw new Error(`GitHub respondió ${response.status}`);
  return pickAndroidRelease((await response.json()) as GithubRelease[]);
}
