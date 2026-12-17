export const SITE_BASE =
  (import.meta.env?.BASE_URL as string | undefined) ??
  "/Big-Data-and-Cloud-Based-Machine-Learning";

export function withBase(path: string): string {
  const cleanBase = SITE_BASE.replace(/\/+$/, "");
  const cleanPath = path.replace(/^\/+/, "");
  if (!cleanPath) {
    return cleanBase ? `${cleanBase}/` : "/";
  }
  return cleanBase ? `${cleanBase}/${cleanPath}` : `/${cleanPath}`;
}

export function normalizeRoute(pathname: string): string {
  const cleanBase = SITE_BASE.replace(/\/+$/, "");
  let stripped = pathname;
  if (cleanBase && stripped.startsWith(cleanBase)) {
    stripped = stripped.slice(cleanBase.length);
  }
  return stripped.replace(/\/+$/, "") || "/";
}
