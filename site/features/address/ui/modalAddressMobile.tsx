import AddressForm from './AddressForm';

export default function AddressModalMobile({ city }: { city?: string }) {
  return <AddressForm mobile city={city} />;
}
