import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { DocumentReader } from '@stories/widgets/docs/ui/DocumentReader';
import { reminder } from '@stories/widgets/docs/model/documents';

function HealthReminderPreview({ city }: { city: string }) {
  const [slug, select] = useState(reminder);
  return <DocumentReader city={city} slug={slug} onSelect={select} />;
}

const meta = {
  title: 'Страницы/Документы/Памятка по сохранению здоровья',
  component: HealthReminderPreview,
  parameters: { layout: 'fullscreen' },
  args: { city: 'Тольятти' },
  argTypes: { city: { name: 'Город', options: ['Тольятти', 'Самара'], control: 'select' } },
} satisfies Meta<typeof HealthReminderPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet };
export const Desktop: Story = {
  name: 'Компьютер',
  args: { city: 'Самара' },
  globals: responsiveStoryGlobals.Desktop,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const summary = canvas.getByText('Текстовая версия памятки');
    await userEvent.click(summary);
    await expect(summary.closest('details')).toHaveAttribute('open');
    await expect(canvas.getByRole('link', { name: 'Скачать памятку в PDF' })).toHaveAttribute('href', expect.stringContaining('health_reminder_jaco.pdf'));
  },
};
