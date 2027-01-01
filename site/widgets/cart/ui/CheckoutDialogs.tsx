import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@/storefront/shared/ui/PageMaterial';
import { useCartStore } from '@/site/entities/session';
import { useFirstOpen } from '@/site/shared/lib/useFirstOpen';
import ConfirmForm from './confirmForm';
import PayForm from './payForm';

const MailForm = dynamic(() => import('./mailForm'), { ssr: false });
const DopsForm = dynamic(() => import('./dopsForm'), { ssr: false });
const DataTimePicker = dynamic(() => import('./dataTimePicker'), {
  ssr: false,
});

// У корзины в шапке и страницы /cart один стор и один контейнер для виджета ЮKassa.
export default function CheckoutDialogs({
  cityName,
  isCartPage = false,
}: {
  cityName: string;
  isCartPage?: boolean;
}) {
  const mail = useCartStore((state) => state.openMailForm);
  const schedule = useCartStore((state) => state.openDataTimePicker);
  const extras = useFirstOpen(useCartStore((state) => state.openDopsForm));
  const review = useCartStore((state) => state.quoteReview);
  useEffect(
    () => () => {
      useCartStore.getState().quoteReview?.finish(false);
    },
    []
  );
  return (
    <>
      {mail && <MailForm cityName={cityName} />}
      {extras && <DopsForm />}
      <ConfirmForm isCartPage={isCartPage} />
      {schedule && <DataTimePicker />}
      <PayForm />
      {review && (
        <Dialog
          open
          onClose={() => review.finish(false)}
          maxWidth="xs"
          fullWidth
        >
          <DialogTitle>Заказ изменился</DialogTitle>
          <DialogContent>
            {review.changes.map((change, index) => (
              <p key={index}>{change}</p>
            ))}
            <strong>К оплате {review.total.toLocaleString('ru-RU')} ₽</strong>
          </DialogContent>
          <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Button color="inherit" onClick={() => review.finish(false)}>
              Вернуться к заказу
            </Button>
            <Button
              color="error"
              variant="contained"
              onClick={() => review.finish(true)}
            >
              Подтвердить сумму
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
