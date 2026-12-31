import MailForm from './mailForm';
import DopsForm from './dopsForm';
import ConfirmForm from './confirmForm';
import DataTimePicker from '@/modules/cartForm/dataTimePicker';
import PayForm from './payForm';

// У корзины в шапке и страницы /cart один стор и один контейнер для виджета ЮKassa.
export default function CheckoutDialogs({ cityName }) {
  return (
    <>
      <MailForm cityName={cityName} />
      <DopsForm />
      <ConfirmForm />
      <DataTimePicker />
      <PayForm />
    </>
  );
}
