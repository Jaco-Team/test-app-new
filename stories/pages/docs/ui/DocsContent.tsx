import { useMediaQuery } from '@mui/material';
import type { ComponentProps } from 'react';
import { BREAKPOINTS } from '@stories/shared/lib/layout/breakpoints';
import { DocumentReader } from '@stories/widgets/docs/ui/DocumentReader';

export { isDocumentPage } from '@stories/widgets/docs/model/documents';

export function DocsContent(props: ComponentProps<typeof DocumentReader>) {
  const mobile = useMediaQuery(`(max-width: ${BREAKPOINTS.compactMax}px)`, { noSsr: true });
  // На сайте у /document есть собственное меню только на телефоне.
  if (!mobile && (!props.slug || props.slug === 'document')) {
    return <div className="store-documents" />;
  }
  return <DocumentReader {...props} />;
}
