import React, {
  Children,
  cloneElement,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { useForkRef } from '@mui/material/utils';
import { useHydrated } from '@/storefront/shared/lib/useHydrated';
import { DEFAULT_ITEM_IMAGE_SRC } from '@/storefront/shared/media/itemImage';
import {
  chooseCdnRoute,
  confirmCdnDirect,
  confirmCdnFallback,
  getCdnHostname,
  getStorageImageUrl,
  isCdnFallbackPreferred,
  releaseCdnProbe,
  reportCdnFallback,
} from '@/storefront/shared/media/cdnImageRoute';

const DIRECT_TIMEOUT = 3000;

// Один наблюдатель обслуживает все карточки и слайды, включая скрытые варианты.
type VisibilityCallback = (visible: boolean) => void;
const visibilityCallbacks = new Map<Element, VisibilityCallback>();
let observer: IntersectionObserver;
function observeImage(node: HTMLImageElement, callback: VisibilityCallback) {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      visibilityCallbacks.get(entry.target)?.(entry.isIntersecting);
    }
  });
  visibilityCallbacks.set(node, callback);
  observer.observe(node);
  return () => {
    observer.unobserve(node);
    visibilityCallbacks.delete(node);
  };
}

function storageSrcSet(srcSet?: string) {
  if (!srcSet) return undefined;
  const candidates = [];
  // Внутри URL допустимы запятые. Дескриптор (366w, 2x) заканчивается у разделителя.
  const urls = /[^\s,]\S*/g;
  let match;
  while ((match = urls.exec(srcSet))) {
    const url = match[0].replace(/,+$/, '');
    let descriptor = '';
    if (url === match[0]) {
      const comma = srcSet.indexOf(',', urls.lastIndex);
      const end = comma === -1 ? srcSet.length : comma;
      descriptor = srcSet.slice(urls.lastIndex, end).trim();
      urls.lastIndex = end;
    }
    const src = getStorageImageUrl(url);
    if (src) candidates.push(descriptor ? `${src} ${descriptor}` : src);
  }
  return candidates.join(', ') || undefined;
}

type ImageProps = Omit<React.ComponentPropsWithRef<'img'>, 'src'> & {
  src?: string;
  alt: string;
};
type PictureProps = React.ComponentPropsWithoutRef<'picture'> & {
  image: ImageProps;
};

// Нативный picture выбирает формат и размер до гидрации. Резервный CDN сохраняет те же дескрипторы.
function ManagedImage({
  image,
  host,
  children,
  ...pictureProps
}: PictureProps & { host: string }) {
  const identity = image.src ?? '';
  const clientRender = useHydrated();
  const [kind, setKind] = useState(() =>
    // Прямые ссылки в серверной разметке остаются рабочими до гидрации.
    clientRender && isCdnFallbackPreferred(host) ? 'deferred' : 'direct'
  );
  const nodeRef = useRef<HTMLImageElement>(null);
  const route = useRef<ReturnType<typeof chooseCdnRoute>>(null);
  const lastLoaded = useRef<string>(null);
  const attach = useForkRef(nodeRef, image.ref);
  const notifyLoad = useEffectEvent((event: Event) =>
    image.onLoad?.(event as Event & React.SyntheticEvent<HTMLImageElement>)
  );
  const notifyError = useEffectEvent((event: Event) =>
    image.onError?.(event as Event & React.SyntheticEvent<HTMLImageElement>)
  );

  const abandonProbe = useCallback(() => {
    if (route.current === 'probe') {
      releaseCdnProbe(host, identity);
      route.current = null;
    }
  }, [host, identity]);
  useEffect(() => abandonProbe, [abandonProbe]);

  useEffect(() => {
    if (!nodeRef.current || kind === 'placeholder') return;
    const node = nodeRef.current;
    let inViewport: boolean | null = null;
    let failed = false;
    let transitioning = false;
    let timer: ReturnType<typeof setTimeout>;

    function loaded(event: Event) {
      if (
        transitioning ||
        !node.naturalWidth ||
        lastLoaded.current === node.currentSrc
      )
        return;
      clearTimeout(timer);
      failed = false;
      lastLoaded.current = node.currentSrc;
      if (kind === 'direct') {
        confirmCdnDirect(host, identity, route.current ?? 'direct');
      } else if (
        kind === 'fallback' &&
        route.current &&
        route.current !== 'fallback'
      ) {
        confirmCdnFallback(host, identity, route.current);
      }
      if (route.current === 'probe') route.current = null;
      notifyLoad(event);
    }

    function startFallback(reason: 'timeout' | 'remembered' | 'error') {
      transitioning = true;
      clearTimeout(timer);
      reportCdnFallback(host, reason);
      setKind('fallback');
    }

    function showPlaceholder(event: Event) {
      transitioning = true;
      clearTimeout(timer);
      abandonProbe();
      setKind('placeholder');
      notifyError(event);
    }

    function update() {
      clearTimeout(timer);
      if (transitioning) return;
      if (!inViewport || document.hidden) {
        // Событие error иногда приходит до первого ответа IntersectionObserver.
        if (inViewport === false || document.hidden) abandonProbe();
        return;
      }
      if (kind !== 'deferred' && node.complete && node.naturalWidth > 0) {
        if (lastLoaded.current !== node.currentSrc)
          node.dispatchEvent(new Event('load'));
        return;
      }
      // Резервная загрузка может быть медленной. Ждём ответа или сетевой ошибки.
      if (kind === 'fallback') return;
      route.current ??= chooseCdnRoute(host, identity);
      if (route.current === 'fallback') {
        startFallback('remembered');
      } else if (kind === 'deferred') {
        transitioning = true;
        setKind('direct');
      } else if (failed || (node.complete && node.naturalWidth === 0)) {
        startFallback('error');
      } else {
        timer = setTimeout(() => {
          if (!document.hidden && !(node.complete && node.naturalWidth > 0)) {
            startFallback('timeout');
          }
        }, DIRECT_TIMEOUT);
      }
    }

    function errored(event: Event) {
      if (transitioning) return;
      if (kind === 'fallback') {
        showPlaceholder(event);
      } else if (kind === 'direct') {
        lastLoaded.current = null;
        failed = true;
        update();
      }
    }

    node.addEventListener('load', loaded);
    node.addEventListener('error', errored);
    // До гидрации или подключения слушателя загрузка могла уже завершиться.
    if (
      node.complete &&
      node.naturalWidth > 0 &&
      lastLoaded.current !== node.currentSrc
    ) {
      node.dispatchEvent(new Event('load'));
    } else if (
      kind === 'fallback' &&
      node.complete &&
      node.currentSrc &&
      !node.naturalWidth
    ) {
      node.dispatchEvent(new Event('error'));
    }
    const unobserve = observeImage(node, (visible) => {
      inViewport = visible && node.getClientRects().length > 0;
      update();
    });
    document.addEventListener('visibilitychange', update);
    return () => {
      transitioning = true;
      clearTimeout(timer);
      unobserve();
      document.removeEventListener('visibilitychange', update);
      node.removeEventListener('load', loaded);
      node.removeEventListener('error', errored);
    };
  }, [kind, host, identity, abandonProbe]);

  let requestProps;
  if (kind === 'fallback') {
    requestProps = {
      src: getStorageImageUrl(identity) ?? undefined,
      srcSet: storageSrcSet(image.srcSet),
    };
  } else if (kind !== 'direct') {
    requestProps = {
      src: kind === 'placeholder' ? DEFAULT_ITEM_IMAGE_SRC : undefined,
      srcSet: undefined,
      sizes: undefined,
    };
  }
  const sources =
    kind === 'direct'
      ? children
      : Children.map(children, (child) => {
          if (
            !React.isValidElement<React.ComponentProps<'source'>>(child) ||
            child.type !== 'source'
          )
            return child;
          const srcSet =
            kind === 'fallback' && storageSrcSet(child.props.srcSet);
          return srcSet ? cloneElement(child, { srcSet }) : null;
        });

  return renderImage(
    {
      ...image,
      ...requestProps,
      ref: attach,
      onLoad: undefined,
      onError: undefined,
    },
    children == null ? undefined : { ...pictureProps, children: sources },
    kind
  );
}

// В корзине и в модальном баннере нужен самостоятельный img без обёртки.
// Оба варианта сохраняют нативные srcSet, sizes и приоритет загрузки.
function renderImage(
  image: ImageProps,
  picture?: React.ComponentPropsWithoutRef<'picture'>,
  key?: string
) {
  const img = React.createElement('img', { ...image, key });
  if (!picture) return img;
  return (
    <picture {...picture} key={key}>
      {picture.children}
      {img}
    </picture>
  );
}

export default function CdnPicture({ image, ...picture }: PictureProps) {
  const host = getCdnHostname(image.src ?? '');
  if (!host)
    return renderImage(image, picture.children == null ? undefined : picture);
  return (
    <ManagedImage {...picture} key={image.src} image={image} host={host} />
  );
}

export function CdnImage(props: ImageProps) {
  return <CdnPicture image={props} />;
}
