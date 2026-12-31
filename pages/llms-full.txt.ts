import type { GetServerSidePropsContext } from 'next';
// /llms-full.txt — полное меню всех городов с ценами одним файлом.
import { buildLlmsFull } from '@/site/shared/seo/llmsText';
import {
  loadLlmsCities,
  sendLlmsText,
  sendLlmsUnavailable,
} from '@/site/shared/seo/llmsData';

export async function getServerSideProps({ res }: GetServerSidePropsContext) {
  try {
    sendLlmsText(
      res,
      buildLlmsFull(await loadLlmsCities({ withDetails: false }))
    );
  } catch {
    sendLlmsUnavailable(res);
  }
  return { props: {} };
}

export default function LlmsFullTxt(): null {
  return null;
}
