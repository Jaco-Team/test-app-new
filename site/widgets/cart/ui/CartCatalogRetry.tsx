import { useState } from 'react';
import { useCartStore, useCitiesStore } from '@/site/entities/session';
import { Alert, Button } from '@/storefront/shared/ui/PageMaterial';

export default function CartCatalogRetry() {
  const [loading, setLoading] = useState(false);
  const city = useCitiesStore((state) => state.thisCity);
  const retry = useCartStore((state) => state.getNewPriceItems);

  async function reload() {
    if (!city || loading) return;
    setLoading(true);
    try {
      await retry(city);
    } catch {
      // Сообщение и кнопка остаются до получения полного каталога.
    } finally {
      setLoading(false);
    }
  }

  return (
    <Alert severity="warning">
      Не удалось обновить цены для выбранного города. Повторите загрузку меню.
      <Button color="inherit" disabled={!city || loading} onClick={reload}>
        {loading ? 'Загружаем меню…' : 'Обновить меню'}
      </Button>
    </Alert>
  );
}
