export default function DeliveryTitle({ text = '' }: { text?: string }) {
  const title = String(text ?? '').trim();
  if (!title) {
    return null;
  }

  return <h1 className="homeDeliveryTitle">{title}</h1>;
}
