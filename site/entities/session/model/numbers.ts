// Идентификаторы и цены API приходят числами или строками.
// Сохраняем обработку дробей и суффиксов исходными парсерами.
export function readInteger(
  value: string | number | null | undefined,
  radix?: number
): number {
  if (value == null) return NaN;
  return parseInt(String(value), radix);
}
