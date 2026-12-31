import type { ComponentProps } from 'react';
import { DocumentReader } from '@stories/widgets/docs/ui/DocumentReader';

export { isDocumentPage } from '@stories/widgets/docs/model/documents';

export function DocsContent(props: ComponentProps<typeof DocumentReader>) {
  return <DocumentReader {...props} showAllDocuments={false} />;
}
