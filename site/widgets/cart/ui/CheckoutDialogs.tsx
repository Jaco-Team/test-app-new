import dynamic from 'next/dynamic';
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
  return (
    <>
      {mail && <MailForm cityName={cityName} />}
      {extras && <DopsForm />}
      <ConfirmForm isCartPage={isCartPage} />
      {schedule && <DataTimePicker />}
      <PayForm />
    </>
  );
}
