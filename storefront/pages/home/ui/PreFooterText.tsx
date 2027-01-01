import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sanitizeHtml } from '@/storefront/shared/lib/sanitizeHtml';
import { IconArrowDown } from '@/storefront/shared/ui/icons/catalog';

const stripHtmlTags = (html: string) =>
  String(html || '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export default function PreFooterText({
  htmlContent = '',
}: {
  htmlContent?: string;
}) {
  const normalizedHtml = useMemo(
    () => sanitizeHtml(htmlContent).trim(),
    [htmlContent]
  );

  if (!stripHtmlTags(normalizedHtml)) return null;
  return (
    <CollapsibleText key={normalizedHtml} normalizedHtml={normalizedHtml} />
  );
}

function CollapsibleText({ normalizedHtml }: { normalizedHtml: string }) {
  const [expanded, setExpanded] = useState(false);
  const [hasToggle, setHasToggle] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  const measureOverflow = useCallback(() => {
    const contentEl = contentRef.current;
    if (!contentEl) {
      return;
    }

    const hadExpandedClass = contentEl.classList.contains('isExpanded');
    const hadCollapsedClass = contentEl.classList.contains('isCollapsed');

    contentEl.classList.remove('isExpanded');
    contentEl.classList.add('isCollapsed');

    const isOverflowing = contentEl.scrollHeight > contentEl.clientHeight + 1;

    if (hadExpandedClass) {
      contentEl.classList.add('isExpanded');
    } else {
      contentEl.classList.remove('isExpanded');
    }

    if (!hadCollapsedClass) {
      contentEl.classList.remove('isCollapsed');
    }

    setHasToggle(isOverflowing);

    if (!isOverflowing) {
      setExpanded(false);
    }
  }, []);

  useEffect(() => {
    let frame: number;
    const handleResize = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(measureOverflow);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
    };
  }, [measureOverflow]);

  return (
    <div className="homePreFooterText">
      <div
        ref={contentRef}
        className={`homePreFooterText__content ${
          hasToggle ? (expanded ? 'isExpanded' : 'isCollapsed') : 'isExpanded'
        }`}
        dangerouslySetInnerHTML={{ __html: normalizedHtml }}
      />

      {hasToggle ? (
        <button
          type="button"
          aria-expanded={expanded}
          className={`homePreFooterText__toggle ${expanded ? 'isExpanded' : ''}`}
          onClick={() => setExpanded((prev) => !prev)}
        >
          <span>{expanded ? 'Свернуть' : 'Подробнее'}</span>
          <IconArrowDown className="homePreFooterText__toggleIcon" />
        </button>
      ) : null}
    </div>
  );
}
