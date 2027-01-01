import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { fireEvent, getByRole } from '@testing-library/dom';
import { expect, it, vi } from 'vitest';
import { PromoField } from '@/storefront/widgets/cart/ui/basket/PromoField';

it.each([false, true])(
  'применяет промокод один раз после Enter и ухода из поля, mobile=%s',
  async (mobile) => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const apply = vi.fn();
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    function Basket() {
      const [code, setCode] = useState('');
      return (
        <PromoField
          mobile={mobile}
          code={code}
          onChange={setCode}
          onApply={() => apply(code)}
        />
      );
    }
    try {
      await act(async () => root.render(<Basket />));
      const input = getByRole(host, 'textbox');
      await act(async () => input.focus());
      await act(async () =>
        fireEvent.change(input, { target: { value: 'МАМБО' } })
      );
      await act(async () => {
        fireEvent.keyDown(input, { key: 'Enter' });
        fireEvent.keyDown(input, { key: 'Enter', repeat: true });
        input.blur();
      });
      expect(apply).toHaveBeenCalledExactlyOnceWith('МАМБО');
      await act(async () => input.focus());
      await act(async () =>
        fireEvent.change(input, { target: { value: 'НОВЫЙ' } })
      );
      await act(async () => input.blur());
      expect(apply.mock.calls).toEqual([['МАМБО'], ['НОВЫЙ']]);
    } finally {
      await act(async () => root.unmount());
      host.remove();
      vi.unstubAllGlobals();
    }
  }
);
