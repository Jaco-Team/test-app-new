// Предпочтения из старого поля spam не доказывают явное согласие.
export function confirmedMailingConsent(current, next) {
  if (typeof next?.enabled !== 'boolean' || !Number.isSafeInteger(next.revision) ||
      next.revision < 0 || typeof next.document_version !== 'string') return current || null;
  if (current && current.revision > next.revision) return current;
  return next;
}
