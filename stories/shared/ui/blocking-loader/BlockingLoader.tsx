import { CircularProgress, Modal } from '@mui/material';

// Подложка из components/header.js. Modal блокирует также Tab и возвращает фокус.
export function BlockingLoader({ label = 'Загрузка' }: { label?: string }) {
  return (
    <Modal open disableEscapeKeyDown sx={{ color: '#fff', zIndex: 5000 }}>
      <div role="status" aria-busy="true" tabIndex={-1}
        style={{ display: 'grid', placeItems: 'center', height: '100%', outline: 'none' }}>
        <CircularProgress color="inherit" aria-label={label} />
      </div>
    </Modal>
  );
}
