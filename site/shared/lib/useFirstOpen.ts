import { useState } from 'react';

// После первого открытия сохраняем черновик и даём диалогам завершить анимацию закрытия.
export function useFirstOpen(open: boolean) {
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  return open || shown;
}
