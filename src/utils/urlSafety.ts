export function sanitizeExternalUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidHttpUrlOrEmpty(raw: string | undefined | null): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  return sanitizeExternalUrl(trimmed) !== null;
}
