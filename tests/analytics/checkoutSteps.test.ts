import { afterEach, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/site/shared/api/client', () => ({ api }));
import {
  checkoutStepData,
  trackCheckoutStep,
} from '@/site/shared/analytics/checkoutSteps';

const VID = '6f1c2b3a-1111-4222-8333-944455556666';
afterEach(() => vi.unstubAllGlobals());

it('связывает шаг с визитом и не ломает формат текстом отказа', () => {
  vi.stubGlobal('document', { cookie: `vid=${VID}` });
  expect(
    checkoutStepData('rejected', {
      typeOrder: 'pic',
      payment: 'cash',
      reason: 'Кафе "Жако"\nработает | до 21:30',
    })
  ).toBe(
    `step=rejected|type=pic|pay=cash|reason=Кафе Жако работает до 21:30|vid=${VID}`
  );
  expect(checkoutStepData('opened', { typeOrder: 'dev' })).toBe(
    `step=opened|type=dev|vid=${VID}`
  );
});

it('пишет шаг гостя и не бросает ошибку при сбое', async () => {
  api.mockRejectedValue(new Error('network'));
  await expect(
    trackCheckoutStep('stopped', { city: 'samara', reason: 'auth' })
  ).resolves.toBeUndefined();
  expect(api).toHaveBeenCalledWith(
    'profile',
    expect.objectContaining({
      user_id: '',
      city_id: 'samara',
      event: 'checkout_step',
      data: 'step=stopped|reason=auth',
    })
  );
});
