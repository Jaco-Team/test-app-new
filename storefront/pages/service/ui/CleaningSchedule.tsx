import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { roboto } from '@/storefront/shared/ui/Font';
import styles from './Cleaning.module.scss';

export type ViewerState = 'loading' | 'ready' | 'error';

interface CleaningScheduleProps {
  title: string;
  cafeName: string;
  documentUrl: string;
  viewerUrl?: string;
  state?: ViewerState;
}

interface PdfViewport {
  width: number;
  height: number;
}

interface PdfPage {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: {
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
  }) => {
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

function DocumentViewer({
  title,
  cafeName,
  state,
  viewerUrl,
}: Omit<CleaningScheduleProps, 'documentUrl'>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<ViewerState>(
    state === 'error' ? 'error' : 'loading'
  );

  useEffect(() => {
    if (state !== 'ready' || !viewerUrl) return;
    let cancelled = false;
    let loadingTask: ReturnType<PdfViewer['getDocument']> | undefined;
    let renderTask: ReturnType<PdfPage['render']> | undefined;

    async function renderDocument(url: string) {
      try {
        const moduleUrl = new URL(
          '/cleaning/pdfjs/pdf.min.mjs',
          window.location.origin
        );
        const pdfjs: PdfViewer = await import(
          /* webpackIgnore: true */ /* @vite-ignore */ moduleUrl.href
        );
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          './pdf.worker.min.mjs',
          moduleUrl
        ).href;
        loadingTask = pdfjs.getDocument(url);
        const pdf = await loadingTask.promise;
        if (cancelled) return;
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

    void renderDocument(viewerUrl);
    return () => {
      cancelled = true;
      renderTask?.cancel();
      void loadingTask?.destroy();
    };
  }, [state, viewerUrl]);

  return (
    <section
      className={styles.viewer}
      aria-busy={status === 'loading'}
      aria-label={title}
    >
      <canvas
        ref={canvasRef}
        className={styles.canvas}
        role="img"
        aria-label={`${title}, кафе ${cafeName}`}
        aria-hidden={status !== 'ready'}
      />
      {status === 'loading' && (
        <p className={styles.loading} role="status">
          Загружаем график…
        </p>
      )}
      {status === 'error' && (
        <p className={styles.loading} role="alert">
          Не удалось показать документ. Откройте PDF по кнопке выше.
        </p>
      )}
    </section>
  );
}

export function CleaningSchedule({
  title,
  cafeName,
  documentUrl,
  viewerUrl,
  state = 'ready',
}: CleaningScheduleProps) {
  return (
    <main className={`${styles.page} ${roboto.variable}`}>
      <header className={styles.header}>
        <Image
          className={styles.logo}
          src="/Jaco-Logo-PC.png"
          width={250}
          height={60}
          unoptimized
          preload
          alt="Жако"
        />
        <div className={styles.heading}>
          <p className={styles.cafe}>Кафе «{cafeName}»</p>
          <h1>{title}</h1>
        </div>
        <a
          className={styles.openLink}
          href={documentUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Открыть PDF
        </a>
      </header>
      <DocumentViewer
        key={`${state}:${viewerUrl}`}
        title={title}
        cafeName={cafeName}
        state={state}
        viewerUrl={viewerUrl}
      />
      <p className={styles.fallback}>
        Если документ не появился,{' '}
        <a href={documentUrl} target="_blank" rel="noopener noreferrer">
          откройте PDF отдельно
        </a>
        .
      </p>
    </main>
  );
}
