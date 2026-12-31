import { useEffect, useRef, useState } from 'react';
import {
  useCartStore,
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import type { CartState } from '@/site/entities/session/model/cart';
import { checkoutAmounts } from '@/site/entities/session/model/cartTotals';
import { trackCheckoutStep } from '@/site/shared/analytics/checkoutSteps';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@/site/shared/ui/PageMaterial';

// Пересчёт промокода заменяет строки и цены. Проверяем исходный выбор покупателя.
function selection(cart: CartState) {
  return JSON.stringify([
    cart.items.map((item) => [
      String(item.item_id ?? item.id),
      Number(item.count),
    ]),
    cart.typeOrder,
    cart.typePay?.id,
    cart.orderAddr,
    cart.orderPic,
    cart.dateTimeOrder,
    cart.comment,
    cart.sdacha,
  ]);
}

type Review = {
  kind: 'unavailable' | 'rejected' | 'changed';
  reason: string;
  amount: number;
  original: number;
  appliedCode: string;
  code: string;
  selection: string;
  revision: number;
  extras: boolean;
};

function appliedCode(cart: CartState) {
  return cart.promoInfo?.promo_name ?? cart.checkPromo?.code ?? '';
}

// Одинаковая проверка на странице, в боковой корзине и после выбора соусов.
export function useCheckedOrder(
  token: string,
  city: string | null,
  choosingExtras = false
) {
  const revision = useProfileStore((state) => state.sessionRevision);
  const [review, setReview] = useState<Review | null>(null);
  const active = useRef<symbol | null>(null);
  useEffect(
    () => () => {
      if (active.current) useHeaderStoreNew.getState().showLoad(false);
      active.current = null;
    },
    [token, city, revision]
  );

  if (review && review.revision !== revision) setReview(null);

  async function submit(code: string, extras: boolean, approval?: Review) {
    const cart = useCartStore.getState();
    const header = useHeaderStoreNew.getState();
    const current = () =>
      token &&
      token === useHeaderStoreNew.getState().token &&
      city === useCitiesStore.getState().thisCity &&
      revision === useProfileStore.getState().sessionRevision;
    if (
      !city ||
      !current() ||
      active.current ||
      cart.DBClick ||
      cart.orderCreationInFlight
    )
      return;
    if (approval) setReview(null);
    const selected = selection(cart);
    const previous = checkoutAmounts(cart).total;
    if (
      (approval &&
        (approval.selection !== selected ||
          approval.amount !== previous ||
          approval.revision !== revision ||
          approval.appliedCode !== appliedCode(cart) ||
          cart.promoRequest)) ||
      (!code && (cart.promoRequest || appliedCode(cart)))
    ) {
      header.setActiveModalAlert(
        true,
        'Проверьте состав заказа и итоговую сумму ещё раз.',
        false
      );
      return;
    }

    const request = Symbol();
    active.current = request;
    header.showLoad(true);
    try {
      if (code) {
        const remove = approval?.kind === 'rejected';
        const result = await cart
          .getInfoPromo(remove ? '' : code, city)
          .catch(() => null);
        const updated = useCartStore.getState();
        if (
          !current() ||
          active.current !== request ||
          result?.reason === 'stale' ||
          (choosingExtras && !updated.openDopsForm)
        )
          return;
        if (updated.promoRequest || selected !== selection(updated)) {
          header.setActiveModalAlert(
            true,
            'Заказ изменился. Проверьте состав и итоговую сумму ещё раз.',
            false
          );
          return;
        }
        const { total } = checkoutAmounts(updated);
        const original =
          approval?.kind === 'unavailable' ? approval.original : previous;
        const details = {
          code,
          extras,
          revision,
          selection: selected,
          amount: total,
          original,
          appliedCode: appliedCode(updated),
        };
        if (!result || result.reason === 'unavailable') {
          setReview({
            ...details,
            kind: 'unavailable',
            reason: 'Не удалось проверить промокод. Попробуйте ещё раз.',
          });
          return;
        }
        if (!remove && !result.st) {
          setReview({
            ...details,
            kind: 'rejected',
            reason: result.text || 'Промокод больше не действует.',
          });
          return;
        }
        if (original !== total) {
          setReview({
            ...details,
            code: remove ? '' : code,
            kind: 'changed',
            reason: 'Итоговая сумма изменилась.',
          });
          return;
        }
      }

      if (extras) {
        void trackCheckoutStep('stopped', {
          token,
          city,
          typeOrder: cart.typeOrder,
          payment: cart.typePay?.id,
          reason: 'sauces',
        });
        cart.setDopsForm(true);
        return;
      }
      if (choosingExtras) cart.setDopsForm(false);
      const result = await cart.createOrder(token, city);
      if (!current() || active.current !== request) return;
      if (result === 'to_cart' || result === 'wait_payment') {
        cart.setActiveModalBasket(false);
        cart.setConfirmForm(true);
      }
    } finally {
      if (active.current === request) {
        active.current = null;
        header.showLoad(false);
      }
    }
  }

  const cancel = () => {
    setReview(null);
    if (choosingExtras) useCartStore.getState().setDopsForm(false);
  };
  const promoDialog = review && (
    <Dialog open onClose={cancel} maxWidth="xs" fullWidth>
      <DialogTitle>Проверка промокода</DialogTitle>
      <DialogContent>
        <div role="alert">{review.reason}</div>
        {review.kind !== 'unavailable' && (
          <p>
            К оплате{review.kind === 'rejected' ? ' без промокода' : ''} —{' '}
            <strong>{review.amount.toLocaleString('ru-RU')} ₽</strong>
          </p>
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" onClick={cancel}>
          Вернуться к заказу
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={() => submit(review.code, review.extras, review)}
        >
          {review.kind === 'unavailable'
            ? 'Повторить проверку'
            : review.kind === 'rejected'
              ? 'Продолжить без промокода'
              : 'Подтвердить сумму'}
        </Button>
      </DialogActions>
    </Dialog>
  );

  return { submit, promoDialog };
}
