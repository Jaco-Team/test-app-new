import { CdnImage } from '@/storefront/shared/ui/CdnPicture';
import type { ReactNode } from 'react';
import { IconClose } from '@/storefront/shared/ui/icons/navigation';
import {
  Dialog,
  DialogContent,
  IconButton,
  SwipeableDrawer,
  useMediaQuery,
} from '@/storefront/shared/ui/PageMaterial';
import { BREAKPOINTS } from '@/storefront/shared/lib/layout/breakpoints';
import styles from './NoticeDialog.module.scss';

export interface NoticeProps {
  open: boolean;
  onClose: () => void;
}

interface NoticeDialogProps extends NoticeProps {
  variant: 'vk' | 'point' | 'works';
  label: string;
  children: ReactNode;
}

const sheetIds = {
  vk: 'modalVKMobileMain',
  point: 'modalPointCloseMobile',
  works: 'modalSamaraEntranceWorksMobile',
};

export function NoticeDialog({
  variant,
  open,
  onClose,
  label,
  children,
}: NoticeDialogProps) {
  const mobile = useMediaQuery(`(max-width:${BREAKPOINTS.compactMax}px)`, {
    noSsr: true,
  });
  const works = variant === 'works';
  const vk = variant === 'vk';
  const root = `${styles.notice} ${vk ? 'home-vk' : 'home-notice'}`;
  const close = (
    <IconButton className="closeButton" aria-label="Закрыть" onClick={onClose}>
      <IconClose aria-hidden="true" />
    </IconButton>
  );
  const logo = !works && (
    <div className={vk ? 'loginIMG loginIMG--vk' : 'loginIMG'}>
      <CdnImage
        alt=""
        src={mobile ? '/Favikon.png' : '/Favicon_city.png'}
        width={240}
        height={240}
        decoding="async"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith('/jaco-logo-mobile.png'))
            event.currentTarget.src = '/jaco-logo-mobile.png';
        }}
      />
    </div>
  );

  if (mobile) {
    return (
      <SwipeableDrawer
        anchor="bottom"
        open={open}
        onClose={onClose}
        onOpen={() => {}}
        disableSwipeToOpen
        ModalProps={{ keepMounted: false }}
        id={sheetIds[variant]}
        className={works ? `${root} modalSamaraEntranceWorksMobile` : root}
        slotProps={{
          paper: { role: 'dialog', 'aria-modal': true, 'aria-label': label },
        }}
      >
        {works ? (
          <div className="modalSamaraEntranceWorksSheet">
            <div className="modalSamaraEntranceWorksSheet__header">
              <div className="Line" />
              {close}
            </div>
            <div className="modalSamaraEntranceWorks">{children}</div>
          </div>
        ) : (
          <div className={vk ? 'ContainerMain' : 'ContainerMain_1'}>
            {close}
            {logo}
            {children}
          </div>
        )}
      </SwipeableDrawer>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className={`${root} modalVKPCMain${works ? ' modalSamaraEntranceWorksPC' : ''}`}
      slotProps={{ paper: { 'aria-label': label } }}
    >
      <DialogContent>
        <div
          className={
            vk
              ? 'modalCityPC'
              : works
                ? 'modalCityPC_1 modalSamaraEntranceWorks'
                : 'modalCityPC_1'
          }
        >
          {close}
          {logo}
          {children}
        </div>
      </DialogContent>
    </Dialog>
  );
}
