import { Dialog, DialogContent, IconButton, SwipeableDrawer, Typography, useMediaQuery } from '@mui/material';
import { IconClose } from '@/ui/Icons';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import './VkModal.scss';

interface VkModalProps {
  open: boolean;
  onClose: () => void;
  city: string;
}

export function VkModal({ open, onClose, city }: VkModalProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const href = city === 'Самара' ? 'https://vk.com/jacofood_smr' : 'https://vk.ru/club62653794';
  const content = (
    <div className={mobile ? 'ContainerMain' : 'modalCityPC'}>
      <IconButton className="closeButton" aria-label="Закрыть" onClick={onClose}>
        <IconClose aria-hidden="true" />
      </IconButton>
      <div className="loginIMG loginIMG--vk">
        <img alt="" src={mobile ? '/Favikon.png' : '/Favicon_city.png'} width={240} height={240} decoding="async" />
      </div>
      <div className="loginHeader">
        <Typography component="span">
          Подпишитесь на <a href={href} target="_blank" rel="noreferrer">нашу группу ВКонтакте</a>, где мы
          рассказываем о новинках, проводим конкурсы и разыгрываем вкусные призы.
        </Typography>
      </div>
      <a className="buttons" href={href} target="_blank" rel="noreferrer" onClick={onClose}>Жако ВКонтакте</a>
    </div>
  );

  return mobile ? (
    <SwipeableDrawer
      anchor="bottom" open={open} onClose={onClose} onOpen={() => {}} disableSwipeToOpen
      id="modalVKMobileMain" className="home-vk"
      slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-label': 'Жако ВКонтакте' } }}
    >
      {content}
    </SwipeableDrawer>
  ) : (
    <Dialog open={open} onClose={onClose} className="home-vk modalVKPCMain" slotProps={{ paper: { 'aria-label': 'Жако ВКонтакте' } }}>
      <DialogContent>{content}</DialogContent>
    </Dialog>
  );
}
