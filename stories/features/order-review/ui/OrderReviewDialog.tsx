import { useEffect, useRef, useState } from 'react';
import CloseIcon from '@mui/icons-material/Close';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  SwipeableDrawer,
} from '@mui/material';
import {
  OrderReviewForm,
  OrderReviewState,
} from '@/storefront/features/order-review';
import type {
  ProfileOrder,
  ProfileScenario,
} from '@stories/entities/profile/model/demo';
import { orderReviewFixture } from '../model/fixtures';

type Props = {
  mobile: boolean;
  order: ProfileOrder;
  scenario: ProfileScenario;
  onClose: () => void;
  onSubmit: () => void;
};

// Оболочка site/features/order-review/ui/OrderReviewController.tsx с локальной формой.
export function OrderReviewDialog({
  mobile,
  order,
  scenario,
  onClose,
  onSubmit,
}: Props) {
  const [submittedHere, setSubmittedHere] = useState(
    scenario === 'review-success'
  );
  const [dirty, setDirty] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [failed, setFailed] = useState(scenario === 'review-error');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const pending = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(pending.current), []);

  function submit() {
    if (pending.current !== undefined) return;
    const reject = scenario === 'review-submit-error' && !submitError;
    setSubmitting(true);
    setSubmitError('');
    pending.current = window.setTimeout(
      () => {
        pending.current = undefined;
        setSubmitting(false);
        if (reject) {
          setSubmitError('Не удалось отправить отзыв');
          return;
        }
        setSubmittedHere(true);
        onSubmit();
      },
      scenario === 'review-pending' ? 3500 : 350
    );
  }

  function requestClose() {
    if (submitting) return;
    if (dirty && !order.reviewed) setConfirmClose(true);
    else onClose();
  }

  const content = (
    <>
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          justifyContent: 'space-between',
          px: { xs: 2, sm: 3 },
          pt: { xs: 2, sm: 2.5 },
        }}
      >
        <DialogTitle id="review-title" sx={{ p: 0 }}>
          Отзыв о заказе №{order.id}
        </DialogTitle>
        <IconButton
          aria-label="Закрыть форму отзыва"
          disabled={submitting}
          onClick={requestClose}
        >
          <CloseIcon />
        </IconButton>
      </Box>
      <DialogContent dividers sx={{ mt: 2, px: { xs: 2, sm: 3 }, py: 3 }}>
        {order.reviewed ? (
          <OrderReviewState
            kind={submittedHere ? 'submitted' : 'already_existed'}
            onClose={onClose}
          />
        ) : failed ? (
          <OrderReviewState
            kind="error"
            onClose={onClose}
            onRetry={() => setFailed(false)}
          />
        ) : scenario === 'review-empty' ? (
          <OrderReviewState kind="empty" onClose={onClose} />
        ) : scenario === 'review-loading' ? (
          <OrderReviewState kind="loading" />
        ) : (
          <OrderReviewForm
            form={{
              ...orderReviewFixture,
              order: {
                ...orderReviewFixture.order,
                order_id: order.id,
                point_id: order.pointId,
                type_order: order.cafe ? 2 : 1,
              },
              targets:
                scenario === 'review-single'
                  ? orderReviewFixture.targets.slice(0, 1)
                  : orderReviewFixture.targets
                      .map((target) =>
                        target.target_type === 'order_type' && order.cafe
                          ? {
                              ...target,
                              name: 'Самовывоз',
                              elements: [
                                {
                                  ...target.elements[0],
                                  data: { title: 'Оцените самовывоз' },
                                },
                              ],
                            }
                          : target
                      )
                      .flatMap((target) =>
                        target.target_type === 'product'
                          ? order.items.map((item) => ({
                              ...target,
                              target_id: Number(item.id),
                              name: item.name,
                              category_name: '',
                            }))
                          : [target]
                      ),
            }}
            onDirtyChange={setDirty}
            submitting={submitting}
            submitError={submitError}
            onSubmit={submit}
          />
        )}
      </DialogContent>
    </>
  );

  return (
    <>
      {mobile ? (
        <SwipeableDrawer
          anchor="bottom"
          open
          disableSwipeToOpen
          onOpen={() => {}}
          onClose={requestClose}
          slotProps={{
            paper: {
              role: 'dialog',
              'aria-labelledby': 'review-title',
              sx: {
                borderRadius: '20px 20px 0 0',
                height: 'min(540px, 92svh)',
                maxHeight: '92dvh',
              },
            },
          }}
        >
          {content}
        </SwipeableDrawer>
      ) : (
        <Dialog
          open
          fullWidth
          maxWidth="md"
          onClose={requestClose}
          aria-labelledby="review-title"
          slotProps={{
            paper: {
              sx: {
                maxWidth: 760,
                height: 'min(520px, calc(100svh - 64px))',
                borderRadius: 'clamp(12px, 1.4vw, 20px)',
                overflow: 'hidden',
              },
            },
            backdrop: { sx: { backgroundColor: 'rgba(18, 20, 24, 0.38)' } },
          }}
        >
          {content}
        </Dialog>
      )}
      <Dialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        maxWidth="xs"
        aria-labelledby="order-review-close-title"
        aria-describedby="order-review-close-description"
      >
        <DialogTitle id="order-review-close-title">Закрыть форму?</DialogTitle>
        <DialogContent>
          <Box id="order-review-close-description">
            Введённые ответы не сохранятся.
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClose(false)}>Продолжить</Button>
          <Button color="error" onClick={onClose} variant="contained">
            Закрыть без сохранения
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
