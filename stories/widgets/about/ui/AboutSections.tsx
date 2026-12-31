import { AboutImage } from './AboutImage';
import { AboutCafeLooks } from './AboutCafeLooks';

const AboutExcellentDishes = () => (
  <>
    <p>
      <span>
        <strong>Большие порции и много начинки.</strong> Мы хотим сытно и вкусно
        кормить, а не просто разжигать аппетит. Массовая доля начинки в
        отдельных роллах достигает 50% и выше (в ролле Филадельфия Люкс — 56%,
        больше половины от веса блюда!). <br />
      </span>
      <br />
      <span>
        <strong>Качество по сети 99,8%</strong> по статистике{' '}
        <a
          href="https://vk.com/@jaco_blog-pismo-66-kak-informacionnaya-sistema-zhako-shef-reshaet-zada"
          target="_blank"
          rel="noreferrer"
        >
          информационной системы «Жако Шеф»
        </a>
        . Показатель качества основан на фиксировании обращений клиентов. Каждое
        кафе стремится к показателю качества 100%. Мы понимаем, над чем нам
        нужно работать и что улучшать. <br />
      </span>
      <br />
      <span>
        <strong>Выбираем натуральность:</strong> В наших блюдах нет ГМО, ЗМЖ,
        трансжиров и антибиотиков.{' '}
        <a
          href="https://vk.com/@jaco_blog-pismo-54-vybiraem-naturalnost"
          target="_blank"
          rel="noreferrer"
        >
          Подробнее тут.
        </a>
        <br />
      </span>
    </p>

    <AboutImage
      alt="Популярные блюда"
      src="/about/Populyarnye-blyuda1.jpg"
      width={2000}
      height={1540}
    />

    <p>Сет Атлантида и пицца Пепперони</p>
  </>
);

const AboutAffordablePrices = () => (
  <p>
    <span>
      <strong>Низкая наценка.</strong> Держим низкую цену за счёт большого
      объёма продаж. Мы закупаем продукты оптом на всю сеть и получаем
      максимальные скидки от поставщиков. Благодаря этому вы тоже получаете
      выгоду.
      <br />
    </span>
    <br />
    <span>
      <strong>Прозрачное ценообразование.</strong> Возможно, для вас это
      станет открытием, но бесплатной доставки и бесплатных приправ не
      существует. Расходы на них распределяются между всеми клиентами кафе за
      счет повышения стоимости блюд.
      <br />У нас вы платите лишь за те приправы, которые действительно нужны.
      А за доставку платит только тот, кто ею пользуется. Благодаря этому цены
      на блюда ниже.
    </span>
  </p>
);

const AboutOrderTime = () => (
  <p>
    <span>
      Скорость приготовления блюда почти так же важна, как и его качество.
    </span>
    <br />
    <br />
    <span>
      Наша информационная система «Жако Шеф» учитывает загруженность кафе по
      многим показателям и показывает примерное время приготовления заказа.
    </span>
    <br />
    <br />
    <span>
      Узнать статус заказа и примерное время его готовности вы можете в личном
      кабинете на сайте.
    </span>
  </p>
);

const AboutWeOptimism = () => (
  <>
    <p>
      <span>
        Сотрудники кафе всегда встретят вас дружелюбно и при необходимости
        помогут с выбором блюд. Мы подбираем жизнерадостных и трудолюбивых
        людей, которые готовят ответственно и с душой. А клиенты за это
        оставляют нам слова благодарности. Получается круговорот хорошего
        настроения и оптимизма!
      </span>
      <br />
      <br />
      <span>
        Оптимизм — основная ценность нашей компании. И это не про шутки и
        анекдоты. Это про веру в лучшее, про веру в себя, про мотивацию и путь к
        поставленной цели.
      </span>
      <br />
      <br />
      <span>
        У нас есть цель — построить сеть кафе по всей России, мы идём к ней и
        верим, что всё получится. И вы тоже достигнете любой поставленной цели,
        если будете идти к ней шаг за шагом.
      </span>
    </p>

    <AboutImage
      alt="Команда Жако"
      src="/about/IMG_5144.jpg"
      width={4541}
      height={3027}
    />

    <p className="about-page__caption">
      А это Наталия, менеджер кафе на Цветном (Тольятти). Всех заряжает
      оптимизмом!
    </p>
  </>
);

const AboutResponsibility = () => (
  <>
    <p>
      <span>
        Мы заботимся об окружающей среде, выбирая экологичную упаковку: картон и
        перерабатываемые виды пластика. <br />
      </span>
      <br />
      <span>
        Понимаем, что большая сила — это большая ответственность, поэтому
        помогаем братьям нашим меньшим. Оставшуюся при подготовке ингредиентов
        обрезь отдаём в приюты для животных.
        <br />
      </span>
      <br />
      <span>
        Мы поддерживаем спортивные мероприятия и участвуем в субботниках.
      </span>
    </p>

    <AboutImage
      alt="Субботник Жако"
      src="/about/субботник.jpg"
      width={2560}
      height={1920}
    />

    <p className="about-page__caption">Команда Жако на субботнике</p>
  </>
);

const AboutFeedback = () => (
  <p>
    <span>
      Мы всегда открыты к диалогу. Нас интересует мнение по вкусу и качеству
      блюд, обслуживанию в кафе, доставке. <br />
    </span>
    <br />
    <span>
      Для связи с вами мы создали группы в социальных сетях и Telegram-канал.{' '}
      <br />
    </span>
    <br />
    <a href="https://vk.com/jacofood_tlt" target="_blank" rel="noreferrer">
      Жако в Тольятти ВКонтакте
    </a>
    <br />
    <a href="https://vk.com/jacofood_smr" target="_blank" rel="noreferrer">
      Жако в Самаре ВКонтакте
    </a>
    <br />
    <a href="https://t.me/jacofood" target="_blank" rel="noreferrer">
      Жако в Телеграм
    </a>
    <br />
    <a
      href="https://ok.ru/group/54671948841166"
      target="_blank"
      rel="noreferrer"
    >
      Жако в Одноклассниках
    </a>
    <br />
    <br />
    <span>
      В группах ВКонтакте в обсуждениях вы можете поделиться отзывом о блюдах
      и нашей работе. Если у вас возникли вопросы по качеству, напишите в
      сообщения группы, и вам ответят сотрудники отдела поддержки.
    </span>
    <br />
    <br />
    <span>
      Знаете, как улучшить блюда? Заполните{' '}
      <a
        href="https://b24-rzeh1q.bitrix24site.ru/"
        target="_blank"
        rel="noreferrer"
      >
        анкету.
      </a>
    </span>
  </p>
);

const AboutCooperation = () => (
  <p>
    <span>
      Работа — в{' '}
      <a
        href="https://vk.com/@jaco_blog-pismo-71-soiskatelyam-o-rabote-v-kafe-zhako"
        target="_blank"
        rel="noreferrer"
      >
        кафе
      </a>{' '}
      и{' '}
      <a
        href="https://vk.com/@jaco_blog-pismo-68-soiskatelyam-o-rabote-v-upravlyauschei-kompanii-zha"
        target="_blank"
        rel="noreferrer"
      >
        Управляющей компании
      </a>
    </span>
    <br />
    <span>
      Бизнес —{' '}
      <a
        href="https://franchise.jacofood.ru/"
        target="_blank"
        rel="noreferrer"
      >
        стать франчайзи
      </a>
    </span>
    <br />
    <span>
      Отдел маркетинга —{' '}
      <a href="mailto:event.jaco@yandex.ru">event.jaco@yandex.ru</a> +7
      (906) 129-98-33
    </span>
    <br />
    <span>
      Отдел закупок —{' '}
      <a href="mailto:Zacupci.jaco@yandex.ru">Zacupci.jaco@yandex.ru</a>
    </span>
  </p>
);

export const aboutSections = [
  { id: 'tag1', title: 'Превосходные блюда', Content: AboutExcellentDishes },
  { id: 'tag2', title: 'Доступные цены', Content: AboutAffordablePrices },
  { id: 'tag3', title: 'Как выглядит кафе', Content: AboutCafeLooks },
  { id: 'tag4', title: 'Время приготовления заказа', Content: AboutOrderTime },
  { id: 'tag5', title: 'Заряжаем оптимизмом!', Content: AboutWeOptimism },
  { id: 'tag6', title: 'Социальная и экологическая ответственность', Content: AboutResponsibility },
  { id: 'tag7', title: 'Обратная связь', Content: AboutFeedback },
  { id: 'tag8', title: 'Сотрудничество', Content: AboutCooperation },
];
