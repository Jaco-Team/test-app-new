import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { CatalogPage, CatalogSection } from '@stories/shared/lib/storybook/catalog/Catalog';
import { responsiveStoryGlobals } from '@stories/shared/lib/storybook/responsive';
import { guide } from '../model/guide';
import './Guide.scss';

const total = guide.reduce((size, section) => size + section.examples.length, 0);
const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е');

function Guide() {
  const [query, setQuery] = useState('');
  const term = normalize(query.trim()).replace(/^№\s*/, '');
  const byNumber = /^\d{1,2}$/.test(term);
  const words = term.split(/\s+/);
  const groups = guide.map(({ title, examples }) => ({
    title,
    examples: examples.filter(example => {
      if (byNumber) return example.number === Number(term);
      const text = normalize([title, example.title, example.details].join(' '));
      return words.every(word => text.includes(word));
    }),
  })).filter(group => group.examples.length);
  const count = groups.reduce((size, section) => size + section.examples.length, 0);

  return (
    <CatalogPage title="Элементы и состояния"
      description="Найдите элемент по названию, состоянию или номеру из аудита. Выберите пример, чтобы открыть его в Storybook.">
      <div className="ds-guide-search">
        <input type="search" aria-label="Найти пример" value={query} placeholder="Промокод, фокус, ошибка…"
          onChange={event => setQuery(event.target.value)} />
        <span role="status">{count ? `Найдено ${count} из ${total}` : 'Совпадений нет. Попробуйте другое слово.'}</span>
      </div>
      {groups.map(group =>
        <CatalogSection title={group.title} key={group.title}>
          <ul className="ds-guide">
            {group.examples.map(example => (
              <li key={example.number}>
                <a href={'./?path=/story/дизайн-система-' + example.story} target="_top">
                  <span>{example.number}</span>
                  <span><strong>{example.title}</strong><small>{example.details}</small></span>
                  <span aria-hidden="true">→</span>
                </a>
              </li>
            ))}
          </ul>
        </CatalogSection>
      )}
    </CatalogPage>
  );
}

const meta = {
  title: 'Дизайн-система / Обзор', component: Guide, parameters: { layout: 'fullscreen' }, tags: ['!autodocs'],
} satisfies Meta<typeof Guide>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = { name: 'Элементы и состояния' };

const search: Story['play'] = async ({ canvas, userEvent }) => {
  const field = canvas.getByRole('searchbox', { name: 'Найти пример' });
  await expect(canvas.getAllByRole('link')).toHaveLength(83);
  await userEvent.type(field, 'БЖУ');
  await expect(canvas.getByRole('link')).toHaveAttribute('href', './?path=/story/дизайн-система-каталог--nutrition');
  await userEvent.clear(field);
  await userEvent.type(field, '№ 1');
  await expect(canvas.getByRole('link')).toHaveTextContent('Кнопки и длительное нажатие');
  await userEvent.clear(field);
  await userEvent.type(field, '999');
  await expect(canvas.getByRole('status')).toHaveTextContent('Совпадений нет');
  await userEvent.clear(field);
  await expect(canvas.getByRole('status')).toHaveTextContent('Найдено 83 из 83');
};
export const Mobile: Story = { name: 'Телефон', globals: responsiveStoryGlobals.Mobile, play: search };
export const Tablet: Story = { name: 'Планшет', globals: responsiveStoryGlobals.Tablet, play: search };
export const Desktop: Story = { name: 'Компьютер', globals: responsiveStoryGlobals.Desktop, play: search };
