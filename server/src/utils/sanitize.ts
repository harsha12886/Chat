import sanitizeHtml from 'sanitize-html';

/**
 * Strip all HTML tags, scripts, event handlers, and control characters from text.
 * We decode common HTML entities returned by sanitize-html only for plain characters
 * so stored content remains safe plain text for React to render cleanly without double-escaping.
 */
export function sanitizePlainText(input: string): string {
  const stripped = sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  });

  // Neutralize dangerous URI schemes if passed raw
  const cleaned = stripped
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    // Decode safe punctuation entities only (keep angle brackets escaped if tag-like)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    // Strip ASCII control characters except newline and tab
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  return cleaned;
}

export function sanitizeSingleLine(input: string): string {
  return sanitizePlainText(input).replace(/\s+/g, ' ').trim();
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function slugifyRoomName(name: string): string {
  const base = sanitizeSingleLine(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'room';
}

export function safeAvatarUrl(url: string | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
