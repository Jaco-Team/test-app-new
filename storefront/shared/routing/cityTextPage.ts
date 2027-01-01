type TextPagePresentation = {
  classNamePC?: string;
  classNameMobile?: string;
  footerActivePage?: string;
  rewriteCityLinks?: boolean;
  schemaType?: string;
  canonicalCity?: string;
  contentWrapperClass?: string;
  footerWrapperClass?: string;
  rootClass?: string;
};

const TEXT_PAGE_OVERRIDES: Record<string, TextPagePresentation> = {
  jobs: {
    classNamePC: 'PAGEjobs',
    footerActivePage: 'jobs',
    rewriteCityLinks: false,
  },
  legal: {
    classNamePC: 'PAGELegal',
    footerActivePage: 'legal',
    rewriteCityLinks: false,
  },
  muzyka_v_kafe: {
    classNamePC: 'PageTextPC PageTextInfo',
    classNameMobile: 'PageTextMobile PageTextInfo',
  },
  beskontaktnyy_dostup: {
    classNamePC: 'PageTextPC PageTextInfo',
    classNameMobile: 'PageTextMobile PageTextInfo',
  },
  sroki_godnosti_i_usloviia_hraneniia_gotovyh_bliud: {
    classNamePC: 'PageTextPC PageTextInfo PageStorageConditions',
    classNameMobile: 'PageTextMobile PageTextInfo PageStorageConditions',
    schemaType: 'storage',
    canonicalCity: 'togliatti',
  },
  'company-details': {
    contentWrapperClass: 'companyDetailsTabletPageContent',
    footerWrapperClass: 'companyDetailsTabletPageFooter',
    rootClass: 'companyDetailsTabletPage',
  },
  dostavka: { schemaType: 'delivery' },
  pamiatka_po_sohraneniiu_zdorovia: { schemaType: 'article' },
};

export function getCityTextPagePresentation(slug: string) {
  return {
    activePage: slug,
    classNamePC: 'PageTextPC',
    classNameMobile: 'PageTextMobile',
    rewriteCityLinks: true,
    ...TEXT_PAGE_OVERRIDES[slug],
  };
}
