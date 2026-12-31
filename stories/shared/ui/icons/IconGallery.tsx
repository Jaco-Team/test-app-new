import { memo, useState } from 'react';
import { CatalogPage, CatalogSection, CopyValue } from '@stories/shared/lib/storybook/catalog/Catalog';
import { categories, icons, sources, type IconEntry } from './iconCollection';
import './IconGallery.scss';

const groups = Object.entries(categories);
const activeCount = icons.filter(icon => !icon.unused).length;
const normalize = (text: string) => text.toLowerCase().replace(/ё/g, 'е');

const IconTile = memo(function IconTile({ icon }: { icon: IconEntry }) {
  const [showSource, setShowSource] = useState(false);
  const { source, title, name, copy, preview, wide, dark } = icon;
  const isFile = source === 'Файлы';
  const action = isFile ? (copy.includes('\n') ? 'пути к файлам' : 'путь к файлу') : 'импорт';
  return (
    <li className="ds-icons-tile">
      <div className="ds-icons-preview" data-wide={wide} data-dark={dark} aria-hidden="true">
        {preview}
      </div>
      <strong>{title}</strong>
      <code title={copy}>{showSource ? copy : name}</code>
      <div className="ds-icons-tile__footer">
        <span>{isFile ? nameExtension(copy) : source}{icon.unused && ' · Архив'}</span>
        <CopyValue value={copy} onUnavailable={() => setShowSource(true)}
          label={'Скопировать ' + action + ' ' + name + (source === 'MUI' ? ' из MUI' : '')} />
      </div>
    </li>
  );
});

function nameExtension(paths: string) {
  const files = paths.split('\n');
  const extension = files[0].split('.').pop()?.toUpperCase();
  return files.length > 1 ? extension + ' × ' + files.length : extension;
}

export function IconGallery() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [usage, setUsage] = useState('active');
  const terms = normalize(query).trim().split(/\s+/);
  const matches = icons.filter(icon => {
    if (category && category !== icon.category) return false;
    if (source && source !== icon.source) return false;
    if (usage !== 'all' && !!icon.unused !== (usage === 'unused')) return false;
    const searchText = normalize([icon.name, icon.title, icon.keywords, icon.source, icon.copy,
      categories[icon.category], icon.name.includes('Mobile') ? 'телефон мобильный' : ''].join(' '));
    return terms.every(term => searchText.includes(term));
  });

  function reset() {
    setQuery('');
    setCategory('');
    setSource('');
    setUsage('active');
  }

  return (
    <CatalogPage title="Иконки"
      description="Найдите иконку по назначению или имени. Кнопка в карточке копирует импорт компонента или пути к исходным файлам.">
      <p><a href="./?path=/story/дизайн-система-навигация--default" target="_top">Иконки фильтра, профиля и карты в действии ↗</a></p>
      <div className="ds-icons-filters" role="search" aria-label="Поиск и фильтры">
        <label>
          Поиск иконок
          <input type="search" value={query} placeholder="Корзина или Basket"
            onChange={event => setQuery(event.target.value)} />
        </label>
        <label>
          Категория
          <select value={category} onChange={event => setCategory(event.target.value)}>
            <option value="">Все категории</option>
            {groups.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
          </select>
        </label>
        <label>
          Источник
          <select value={source} onChange={event => setSource(event.target.value)}>
            <option value="">Все источники</option>
            {sources.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>
          Использование
          <select value={usage} onChange={event => setUsage(event.target.value)}>
            <option value="active">В проекте ({activeCount})</option>
            <option value="unused">Без вызовов ({icons.length - activeCount})</option>
            <option value="all">Все ({icons.length})</option>
          </select>
        </label>
      </div>
      <div className="ds-icons-summary">
        <span role="status">{matches.length ? 'Найдено ' + matches.length : 'Иконки не найдены'}</span>
        <button type="button" disabled={!query && !source && !category && usage === 'active'} onClick={reset}>
          Сбросить фильтры
        </button>
      </div>
      {groups.map(([key, title]) => {
        const entries = matches.filter(icon => icon.category === key);
        if (!entries.length) return null;
        return (
          <CatalogSection key={key} title={title} actions={<span className="ds-icons-count">{entries.length}</span>}>
            <ul className="ds-icons-grid" aria-label={title}>
              {entries.map(icon => <IconTile key={icon.source + icon.name} icon={icon} />)}
            </ul>
          </CatalogSection>
        );
      })}
    </CatalogPage>
  );
}
