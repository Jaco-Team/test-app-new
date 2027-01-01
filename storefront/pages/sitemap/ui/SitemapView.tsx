import type { ComponentType, ReactNode } from 'react';
import type {
  normalizeSitemap,
  SitemapCategory,
  SitemapLink,
} from '../model/normalizeSitemap';
import styles from './SitemapView.module.scss';

interface SitemapViewProps extends ReturnType<typeof normalizeSitemap> {
  city: string;
  title?: string;
  Link?:
    | 'a'
    | ComponentType<{ className: string; href: string; children: ReactNode }>;
}

export function SitemapView({
  city,
  title,
  pages,
  promotions,
  category,
  menuLink,
  Link = 'a',
}: SitemapViewProps) {
  const base = '/' + city;
  function items(list: SitemapLink[], promotion = false) {
    return list.length ? (
      <ul className="SitemapItemsList">
        {list.map((item) => (
          <li key={item.link} className="SitemapItemLi">
            {promotion ? (
              <a
                className="SitemapItemLink"
                href={base + '/akcii/' + item.link}
              >
                {item.name}
              </a>
            ) : (
              <Link
                className="SitemapItemLink"
                href={base + '?item=' + encodeURIComponent(item.link)}
              >
                {item.name}
              </Link>
            )}
          </li>
        ))}
      </ul>
    ) : null;
  }

  function group(cat: SitemapCategory, nested = false) {
    return (
      <div
        key={cat.link || cat.name}
        className={nested ? 'SitemapSubCategory' : 'SitemapCategory'}
      >
        <div className="SitemapSectionTitle">
          {cat.link ? (
            <Link className="SitemapRootLink" href={base + '/menu/' + cat.link}>
              {cat.name}
            </Link>
          ) : (
            cat.name
          )}
        </div>
        {cat.children.length
          ? cat.children.map((sub) => group(sub, true))
          : items(cat.items)}
      </div>
    );
  }

  return (
    <main className={styles.frame} lang="ru">
      <div className="SitemapWrap SitemapWrapMobile">
        <div className="SitemapInner SitemapInnerMobile">
          <h1 className="SitemapTitle SitemapTitleMobile">
            {title?.trim() || 'Карта сайта'}
          </h1>
          <div className="SitemapTree">
            <section>
              <div className="SitemapSectionTitle">
                <Link className="SitemapRootLink" href={base}>
                  Главная
                </Link>
              </div>
              {!!pages.length && (
                <ul className="SitemapList">
                  {pages.map((page) => (
                    <li key={page.link} className="SitemapLi">
                      <Link
                        className="SitemapLink"
                        href={base + '/' + page.link}
                      >
                        {page.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="SitemapMenuBlock">
              <Link className="SitemapRootLink" href={base + '/akcii'}>
                Акции
              </Link>
              {!!promotions.length && (
                <div className="SitemapCategory">{items(promotions, true)}</div>
              )}
            </section>
            <section className="SitemapMenuBlock">
              <Link className="SitemapRootLink" href={base + '/' + menuLink}>
                Меню
              </Link>
              {category.map((cat) => group(cat))}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
