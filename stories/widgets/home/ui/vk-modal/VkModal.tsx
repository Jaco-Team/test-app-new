import type { NoticeProps } from '@/storefront/widgets/home/ui/service-notice/NoticeDialog';
import { VkInvite } from '@/storefront/widgets/home/ui/vk-modal/VkInvite';

export function VkModal({ city, ...props }: NoticeProps & { city: string }) {
  const href =
    city === 'Самара'
      ? 'https://vk.com/jacofood_smr'
      : 'https://vk.ru/club62653794';
  return <VkInvite {...props} href={href} />;
}
