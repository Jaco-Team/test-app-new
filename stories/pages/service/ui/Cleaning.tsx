import Image from 'next/image';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getCleaningSchedule } from '@/utils/cleaningSchedules';
import styles from '@/pages/cleaning/cleaning.module.scss';

type ViewerState = 'loading' | 'ready' | 'error';

interface CleaningProps {
  location: string;
  documentSlug: string;
  state?: ViewerState;
}

interface PdfViewport {
  width: number;
  height: number;
}

interface PdfPage {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }) => {
    promise: Promise<void>;
    cancel: () => void;
  };
}

interface PdfViewer {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (url: string) => {
    promise: Promise<{ getPage: (index: number) => Promise<PdfPage> }>;
    destroy: () => Promise<void>;
  };
}

// В Storybook и просмотр, и отдельная вкладка используют один обезличенный образец.
const sample = new URL('./cleaning-example.pdf', import.meta.url).href;
const documentUrl = sample + '#view=FitH';

function DocumentViewer({ title, cafeName, state }: { title: string; cafeName: string; state: ViewerState }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<ViewerState>(state === 'error' ? 'error' : 'loading');

  useEffect(() => {
    if (state !== 'ready') return;
    let cancelled = false;
    let loadingTask: ReturnType<PdfViewer['getDocument']> | undefined;
    let renderTask: ReturnType<PdfPage['render']> | undefined;

    async function renderDocument() {
      try {
        const moduleUrl = new URL('/cleaning/pdfjs/pdf.min.mjs', window.location.origin);
        const pdfjs: PdfViewer = await import(/* @vite-ignore */ moduleUrl.href);
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', moduleUrl).href;
        loadingTask = pdfjs.getDocument(sample);
        const pdf = await loadingTask.promise;
        const page = await pdf.getPage(1);
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;

        const viewport = page.getViewport({ scale: 2 });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const canvasContext = canvas.getContext('2d', { alpha: false });
        if (!canvasContext) {
          setStatus('error');
          return;
        }
        renderTask = page.render({ canvasContext, viewport });
        await renderTask.promise;
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    }

    void renderDocument();
    return () => {
      cancelled = true;
      renderTask?.cancel();
      void loadingTask?.destroy();
    };
  }, [state]);

  return (
    <section className={styles.viewer} aria-busy={status === 'loading'} aria-label={title}>
      <canvas ref={canvasRef} className={styles.canvas} role="img"
        aria-label={`${title}, кафе ${cafeName}`} aria-hidden={status !== 'ready'} />
      {status === 'loading' && <p className={styles.loading} role="status">Загружаем график…</p>}
      {status === 'error' && (
        <p className={styles.loading} role="alert">
          Не удалось показать документ. Откройте PDF по кнопке выше.
        </p>
      )}
    </section>
  );
}

export function Cleaning({ location, documentSlug, state = 'ready' }: CleaningProps) {
  const schedule = getCleaningSchedule(location, documentSlug);
  if (!schedule) return <p role="alert">График не найден.</p>;

  const { title, cafeName } = schedule;
  return (
    <main className={styles.page} style={{ '--inter-font': 'Roboto, Arial, sans-serif' } as CSSProperties}>
      <header className={styles.header}>
        <Image className={styles.logo} src="/Jaco-Logo-PC.png" width={250} height={60}
          unoptimized loading="eager" alt="Жако" />
        <div className={styles.heading}>
          <p className={styles.cafe}>Кафе «{cafeName}»</p>
          <h1>{title}</h1>
        </div>
        <a className={styles.openLink} href={documentUrl} target="_blank" rel="noopener noreferrer">
          Открыть PDF
        </a>
      </header>
      <DocumentViewer key={state} title={title} cafeName={cafeName} state={state} />
      <p className={styles.fallback}>
        Если документ не появился,{' '}
        <a href={documentUrl} target="_blank" rel="noopener noreferrer">откройте PDF отдельно</a>.
      </p>
    </main>
  );
}
