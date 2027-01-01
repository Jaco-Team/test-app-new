import sanitize from 'sanitize-html';

// Единая очистка HTML из админки перед dangerouslySetInnerHTML.
// Список шире базового форматирования: таблицы есть в оферте и сроках годности,
// img/article/details — в памятке о здоровье, классы нужны её стилям.

const CACHE_LIMIT = 50;
const cache = new Map<string, string>();

// Без url(), expression() и экранирования: только простые значения.
const SAFE_STYLE_VALUE =
  /^(?!.*(?:url|expression|image-set|var)\s*\()[\w\s.,#%()'"/+-]+$/i;

const ALLOWED_STYLE_PROPERTIES = [
  'aspect-ratio',
  'background-color',
  'border',
  'border-bottom',
  'border-bottom-color',
  'border-bottom-style',
  'border-bottom-width',
  'border-collapse',
  'border-color',
  'border-left',
  'border-radius',
  'border-right',
  'border-spacing',
  'border-style',
  'border-top',
  'border-top-color',
  'border-top-style',
  'border-top-width',
  'border-width',
  'color',
  'display',
  'float',
  'font-family',
  'font-size',
  'font-style',
  'font-weight',
  'height',
  'line-height',
  'list-style-type',
  'margin',
  'margin-bottom',
  'margin-left',
  'margin-right',
  'margin-top',
  'max-width',
  'min-width',
  'padding',
  'padding-bottom',
  'padding-left',
  'padding-right',
  'padding-top',
  'text-align',
  'text-decoration',
  'text-indent',
  'vertical-align',
  'white-space',
  'width',
];

const CELL_ATTRIBUTES = [
  'align',
  'colspan',
  'height',
  'rowspan',
  'scope',
  'valign',
  'width',
];

function secureLink(tagName: string, attribs: Record<string, string>) {
  const target = String(attribs.target || '')
    .trim()
    .toLowerCase();

  if (!target) return { tagName, attribs };
  if (['_self', '_parent', '_top'].includes(target)) {
    return { tagName, attribs: { ...attribs, target } };
  }

  const rel = new Set(
    String(attribs.rel || '')
      .toLowerCase()
      .split(/\s+/)
      .filter((value) => value && value !== 'opener')
  );
  rel.add('noopener').add('noreferrer');

  return {
    tagName,
    attribs: { ...attribs, target: '_blank', rel: [...rel].join(' ') },
  };
}

const OPTIONS = {
  allowedTags: [
    'a',
    'article',
    'b',
    'blockquote',
    'br',
    'caption',
    'col',
    'colgroup',
    'details',
    'div',
    'em',
    'figcaption',
    'figure',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'img',
    'li',
    'ol',
    'p',
    's',
    'section',
    'small',
    'span',
    'strong',
    'sub',
    'summary',
    'sup',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
  ],
  allowedAttributes: {
    '*': ['align', 'aria-*', 'class', 'dir', 'lang', 'role', 'style', 'title'],
    a: ['href', 'rel', 'target'],
    col: ['span', 'width'],
    colgroup: ['span', 'width'],
    details: ['open'],
    img: ['alt', 'height', 'loading', 'src', 'width'],
    li: ['value'],
    ol: ['reversed', 'start', 'type'],
    table: ['border', 'cellpadding', 'cellspacing', 'width'],
    td: CELL_ATTRIBUTES,
    th: CELL_ATTRIBUTES,
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowedStyles: {
    '*': Object.fromEntries(
      ALLOWED_STYLE_PROPERTIES.map((property) => [property, [SAFE_STYLE_VALUE]])
    ),
  },
  transformTags: { a: secureLink },
};

export function sanitizeHtml(html: string | null | undefined) {
  const source = String(html ?? '');
  if (!source) return '';

  const cached = cache.get(source);
  if (cached !== undefined) return cached;

  const result = sanitize(source, OPTIONS);
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(source, result);

  return result;
}
