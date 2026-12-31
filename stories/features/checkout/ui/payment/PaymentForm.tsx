import { Button, Paper, Stack, Typography } from '@mui/material';

// Локальная граница стороннего виджета. Реквизиты не запрашиваем, переходов в банк нет.
export function PaymentForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel?: () => void }) {
  return (
    <Paper id="payment-form" role="group" aria-label="Форма оплаты" variant="outlined"
      sx={{ p: 2, maxWidth: 420, mx: 'auto', borderRadius: 3 }}>
      <Stack gap={2}>
        <Typography variant="h6">ЮKassa</Typography>
        <Typography variant="body2">Тестовая оплата в Storybook. Деньги не списываются.</Typography>
        <Button variant="contained" onClick={onSuccess}>Подтвердить оплату</Button>
        {onCancel && <Button onClick={onCancel}>Отменить оплату</Button>}
      </Stack>
    </Paper>
  );
}
