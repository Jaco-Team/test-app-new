import { Swiper, SwiperSlide } from 'swiper/react';
import { A11y, Autoplay, Keyboard, Scrollbar } from 'swiper/modules';

import { ABOUT_CAFE_GALLERY_SLIDES } from '../model/cafe-gallery';
import { AboutImage } from './AboutImage';

export const AboutCafeLooks = () => {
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
          autoplay={{
            delay: 4000,
            disableOnInteraction: false,
            pauseOnMouseEnter: true,
          }}
          scrollbar={{ draggable: true }}
          onSwiper={(swiper) => {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
              swiper.autoplay.stop();
            }
          }}
        >
          {ABOUT_CAFE_GALLERY_SLIDES.map(({ img, comment }) => (
            <SwiperSlide key={img}>
              <AboutImage alt={comment} src={img} width={1280} height={720} />
              <p className="about-page__caption">{comment}</p>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
    </>
  );
};
