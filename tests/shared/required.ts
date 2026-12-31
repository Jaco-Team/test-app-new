// Отсутствие ожидаемого элемента или обработчика должно сразу завершать тест.
export function required<T>(
  value: T | null | undefined,
  what = 'Ожидаемое значение'
): T {
  if (value == null) throw new Error(what + ' отсутствует');
  return value;
}

export function findElement<T extends Element = HTMLElement>(
  root: ParentNode,
  selector: string
): T {
  return required(root.querySelector<T>(selector), selector);
}
