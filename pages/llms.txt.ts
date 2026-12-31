import type { GetServerSidePropsContext } from 'next';
// /llms.txt — карта сайта для ИИ-ассистентов (llmstxt.org), собирается из API.
import { buildLlmsIndex } from '@/site/shared/seo/llmsText';
import {
  loadLlmsCities,
  sendLlmsText,
  sendLlmsUnavailable,
} from '@/site/shared/seo/llmsData';

export async function getServerSideProps({ res }: GetServerSidePropsContext) {
  try {
    sendLlmsText(res, buildLlmsIndex(await loadLlmsCities()));
  } catch {
    sendLlmsUnavailable(res);
  }
  return { props: {} };
}

export default function LlmsTxt(): null {
  return null;
}
