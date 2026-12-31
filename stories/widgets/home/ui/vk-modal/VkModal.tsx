import type { NoticeProps } from '../service-notice/NoticeDialog';
import { VkInvite } from './VkInvite';

export function VkModal({ city, ...props }: NoticeProps & { city: string }) {
  const href = city === 'Самара' ? 'https://vk.com/jacofood_smr' : 'https://vk.ru/club62653794';
  return <VkInvite {...props} href={href} />;
}
