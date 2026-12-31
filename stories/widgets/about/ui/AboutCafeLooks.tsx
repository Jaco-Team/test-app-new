import Image from 'next/image';
import { useState } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Autoplay, Keyboard, Scrollbar } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper';
import 'swiper/css';

import { ABOUT_CAFE_GALLERY_SLIDES } from '../model/cafe-gallery';

export const AboutCafeLooks = () => {
  const [gallery, setGallery] = useState<SwiperInstance>();
  const [playing, setPlaying] = useState(false);
  return (
    <>
      <p>
        У нас можно отдохнуть с друзьями или семьёй, провести деловую встречу
        или собеседование. Особенностью наших кафе является большая открытая
        кухня. Вы можете наблюдать, в каких условиях готовятся блюда. На наших
        кухнях всегда чисто, и мы честно проходим все проверки Роспотребнадзора.
      </p>
      <div className="about-gallery">
        <Swiper
          aria-label="Интерьеры кафе"
          modules={[A11y, Autoplay, Keyboard, Scrollbar]}
          a11y={{
            prevSlideMessage: 'Предыдущее фото',
            nextSlideMessage: 'Следующее фото',
          }}
          keyboard={{ enabled: true, onlyInViewport: true }}
          loop
          spaceBetween={50}
          autoplay={{ delay: 4000, disableOnInteraction: false, pauseOnMouseEnter: true }}
          scrollbar={{ draggable: true }}
          onSwiper={(swiper) => {
            setGallery(swiper);
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
              swiper.autoplay.stop();
            }
          }}
          onAutoplayStart={() => setPlaying(true)}
          onAutoplayStop={() => setPlaying(false)}
        >
          {ABOUT_CAFE_GALLERY_SLIDES.map(({ img, comment }) => (
            <SwiperSlide key={img}>
              <Image alt={comment} src={img} width={1280} height={720} />
              <p className="about-page__caption">{comment}</p>
            </SwiperSlide>
          ))}
        </Swiper>
        <button
          type="button"
          className="about-page__autoplay"
          onClick={() => playing ? gallery?.autoplay.stop() : gallery?.autoplay.start()}
        >
          {playing ? 'Остановить показ фото' : 'Запустить показ фото'}
        </button>
      </div>
    </>
  );
};
