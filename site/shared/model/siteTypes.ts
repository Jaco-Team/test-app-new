/** Общие поля страниц, приходящие из CMS вместе с городом. */
export interface SitePage {
  title?: string;
  description?: string;
  page_h?: string;
  content?: string;
  robots?: string;
  is_one_actia?: boolean | string | number;
}

export interface SiteCity {
  id?: number | string;
  name: string;
  link: string;
}

export interface SitePageProps<Module extends string = string> {
  page: SitePage;
  city: string;
  this_module?: Module;
}
