import { CircularProgress, Modal } from '@/storefront/shared/ui/PageMaterial';

// Подложка из site/app/layout/Header.tsx. Modal блокирует также Tab и возвращает фокус.
export function BlockingLoader({ label = 'Загрузка' }: { label?: string }) {
  return (
    <Modal open sx={{ color: '#fff', zIndex: 5000 }}>
      <div
        role="status"
        aria-busy="true"
        tabIndex={-1}
        style={{
          display: 'grid',
          placeItems: 'center',
          height: '100%',
          outline: 'none',
        }}
      >
        <CircularProgress color="inherit" aria-label={label} />
      </div>
    </Modal>
  );
}
