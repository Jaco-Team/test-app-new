import { useMediaQuery } from '@mui/material';
import type { MouseEvent } from 'react';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import data from '../model/sitemap.json';
import './SitemapContent.scss';

interface LinkItem { name: string; link: string }
interface Category extends LinkItem { parent_cat?: Category[]; items?: LinkItem[] }
interface SitemapProps { city: string; onNavigate: (path: string) => void }

export function SitemapContent({ city, onNavigate }: SitemapProps) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  const suffix = mobile ? 'Mobile' : '';
  const slug = ['Самара', 'samara'].includes(city) ? 'samara' : 'togliatti';
  const base = '/' + slug;
  const { pages, promotions } = data[slug];

  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest('a');
    if (!link) return;
    event.preventDefault();
    onNavigate(link.pathname + link.search);
  }

  function items(list: LinkItem[], promotion = false) {
    return list?.length ? (
      <ul className="SitemapItemsList">
        {list.map((item) => (
          <li key={item.link} className="SitemapItemLi">
            <a className="SitemapItemLink" href={promotion ? base + '/akcii/' + item.link : base + '?item=' + encodeURIComponent(item.link)}>
              {item.name || item.link}
            </a>
          </li>
        ))}
      </ul>
    ) : null;
  }

  function group(cat: Category, nested = false) {
    return (
      <div key={cat.link || cat.name} className={nested ? 'SitemapSubCategory' : 'SitemapCategory'}>
        <div className="SitemapSectionTitle">
          {cat.link ? <a className="SitemapRootLink" href={base + '/menu/' + cat.link}>{cat.name}</a> : cat.name}
        </div>
        {cat.parent_cat?.length ? cat.parent_cat.map((sub) => group(sub, true)) : items(cat.items)}
      </div>
    );
  }

  return (
    <div className="store-sitemap" lang="ru" onClick={navigate}>
      <div className={'SitemapWrap' + suffix}>
        <div className={'SitemapInner' + suffix}>
          <h1 className={'SitemapTitle' + suffix}>Карта сайта</h1>
          <div className="SitemapTree">
            <section>
              <div className="SitemapSectionTitle"><a className="SitemapRootLink" href={base}>Главная</a></div>
              <ul className="SitemapList">
                {pages.filter((page) => !['menu', 'akcii'].includes(page.link)).map((page) => (
                  <li key={page.link} className="SitemapLi">
                    <a className="SitemapLink" href={base + '/' + (page.link === 'rolly' ? 'menu/rolly' : page.link)}>{page.name}</a>
                  </li>
                ))}
              </ul>
            </section>
            <section className="SitemapMenuBlock">
              <a className="SitemapRootLink" href={base + '/akcii'}>Акции</a>
              <div className="SitemapCategory">{items(promotions, true)}</div>
            </section>
            <section className="SitemapMenuBlock">
              <a className="SitemapRootLink" href={base + '/menu'}>Меню</a>
              {data.category.map((cat) => group(cat))}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
