import Link from 'next/link';
import { useState } from 'react';

import styles from './FooterCookie.module.scss';

interface FooterCookieProps {
  cityName: string;
  onAccept?: () => void;
  onPolicy?: () => void;
}

export function FooterCookie({
  cityName,
  onPolicy,
  onAccept,
}: FooterCookieProps) {
  const [accepted, setAccepted] = useState(false);
  if (accepted) return null;

  return (
    <div className={`FooterLegal ${styles.notice}`}>
      <div className="containerLegal">
        <div className="text">
          <p>
            Мы{' '}
            <Link
              className="link"
              onClick={(event) => {
                if (onPolicy) {
                  event.preventDefault();
                  onPolicy();
                }
              }}
              href={`/${cityName}/politika-legal`}
            >
              используем
            </Link>{' '}
            файлы «Cookie» и метрическую систему «Яндекс.Метрика» для сбора и
            анализа информации о производительности и использовании сайта.
            Продолжая пользоваться сайтом, вы соглашаетесь на размещение файлов
            «Cookie» и обработку данных метрических систем.
          </p>
        </div>
        <button
          className="buttonAccept"
          type="button"
          onClick={() => {
            setAccepted(true);
            onAccept?.();
          }}
        >
          <span>Согласен</span>
        </button>
      </div>
    </div>
  );
}
