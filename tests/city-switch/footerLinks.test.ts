import { createStore } from 'zustand/vanilla';
import { expect, it, vi } from 'vitest';
import { createFooterModel } from '@/site/entities/session/footer';

const api = vi.hoisted(() => vi.fn());
vi.mock('@/site/shared/api/client', () => ({ api }));

function delayResponse() {
  let reply!: (data: unknown) => void;
  api.mockReturnValueOnce(
    new Promise((resolve) => {
      reply = resolve;
    })
  );
  return (pdf: string) => reply({ page: { link_allergens: pdf } });
}

it('поздний ответ по Тольятти не подменяет PDF Самары', async () => {
  const store = createStore(createFooterModel());
  const first = delayResponse();
  const second = delayResponse();
  const old = store.getState().getData('contacts', 'togliatti');
  const current = store.getState().getData('contacts', 'samara');
  second('samara.pdf');
  await current;
  first('togliatti.pdf');
  expect(await old).toEqual({});
  expect(store.getState()).toMatchObject({
    linksCity: 'samara',
    links: { link_allergens: 'samara.pdf' },
  });
});

it('смена A → B → A сбрасывает предыдущую версию, повторный запрос объединяется', async () => {
  api.mockClear();
  const store = createStore(createFooterModel());
  const first = delayResponse();
  const latest = delayResponse();
  const load = () => store.getState().getData('contacts', 'samara');
  const old = load();
  store.getState().activateCity('togliatti');
  const current = load();
  first('old.pdf');
  await old;
  const duplicate = load();
  expect(api).toHaveBeenCalledTimes(2);
  latest('latest.pdf');
  expect(await duplicate).toEqual(await current);
  expect(store.getState().links.link_allergens).toBe('latest.pdf');
});

it('данные SSR заменяют запрос того же города только в своём экземпляре', async () => {
  const a = createStore(createFooterModel());
  const b = createStore(createFooterModel());
  const first = delayResponse();
  const second = delayResponse();
  const requests = [a, b].map((store) =>
    store.getState().getData('contacts', 'samara')
  );
  a.getState().setLinks({ link_allergens: 'ssr.pdf' }, 'samara');
  first('old.pdf');
  second('another.pdf');
  await Promise.all(requests);
  expect(a.getState().links.link_allergens).toBe('ssr.pdf');
  expect(b.getState().links.link_allergens).toBe('another.pdf');
});
