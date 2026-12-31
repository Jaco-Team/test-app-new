import { act } from 'react';
import { fireEvent } from 'storybook/test';

// Enter закрывает поиск и может сразу открыть выбор из нескольких адресов.
export async function confirmInput(input: HTMLElement) {
  const confirm = () => fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' });
  if (import.meta.env.MODE !== 'test') {
    confirm();
    return;
  }
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previous = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  try {
    await act(async () => { confirm(); });
  } finally {
    environment.IS_REACT_ACT_ENVIRONMENT = previous;
  }
}
