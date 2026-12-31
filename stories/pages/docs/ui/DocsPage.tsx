import { useState } from 'react';
import { DocumentReader } from '@stories/widgets/docs/ui/DocumentReader';
import type { DocsPageProps } from './model/types';

export function DocsPage({ city, slug }: DocsPageProps) {
  const [selected, setSelected] = useState(slug);
  return <DocumentReader city={city} slug={selected} onSelect={setSelected} />;
}
