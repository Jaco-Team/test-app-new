import type { Address, Id } from './contracts';
import type { ProfileActionContext, ProfileState } from './profile';
import { showCheckoutApiError } from './status';
import { api, apiAddress } from '@/site/shared/api/client';
import {
  buildStreetAddress,
  getDeliveryCoordinates,
  getAddressLabel,
  parseAddressInput,
  addressVerificationKey,
  sameAddressHouse,
} from '@/site/shared/lib/streetAddress';

export function createProfileAddresses({
  set,
  get,
  stores,
  isCurrentSession,
}: ProfileActionContext) {
  function applySavedAddress(
    draft: ProfileState,
    token: string,
    cityId: Id,
    kv: string,
    id?: Id,
    created?: Address
  ) {
    const current = get();
    const siteCity =
      stores.cities.getState().thisCity || draft.city || draft.addressLoadCity;
    const sameForm = current.addressInitRevision === draft.addressInitRevision;
    if (sameForm) current.closeModalAddr();
    current.getUserInfo('profile', siteCity, token, true);

    // Адрес из другого города редактируется в кабинете без смены города заказа.
    if (draft.addressLoadCity && draft.addressLoadCity !== siteCity) return;
    const cart = stores.cart.getState();
    if (sameForm && created) {
      cart.setAddrDiv(created);
      cart.setSummDiv(created.sum_div ?? 0);
      cart.setActiveMenuCart(false, null);
    }
    const { street, home } = draft.chooseAddrStreet;
    cart.getMySavedAddr(
      cityId,
      sameForm ? { street, home, kv, id } : undefined
    );
  }

  return {
    // Изменение видимого текста немедленно отменяет подтверждение старого адреса.
    setAddressInput: (value) => {
      const addressInput = String(value ?? '');
      if (addressInput === get().addressInput) return;
      set({
        addressInput,
        choose_street: addressInput,
        chooseAddrStreet: {},
        street_id: 0,
        street_list: [],
        addressRevision: get().addressRevision + 1,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    setAddressEntrance: (value) => {
      const entrance = String(value ?? '');
      if (entrance === get().addressEntrance) return;
      set({
        addressEntrance: entrance,
        chooseAddrStreet: {},
        street_id: 0,
        addressRevision: get().addressRevision + 1,
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    getAddrList: async (value) => {
      const revision = get().addressSuggestionRevision + 1;
      const cityId = get().active_city;
      const addressRevision = get().addressRevision;
      set({ addressSuggestionRevision: revision });
      const current = () =>
        get().addressSuggestionRevision === revision &&
        get().addressRevision === addressRevision &&
        get().active_city === cityId;
      if (!String(value ?? '').trim()) {
        set({ street_list: [] });
        return;
      }
      const city = [
        ...(get().cityList ?? []),
        ...(stores.cities.getState().thisCityList ?? []),
      ].find(({ id }) => Number(id) === Number(cityId))?.name;
      if (!city) return;
      try {
        const res = await apiAddress(city, value);
        if (!current()) return;
        set({
          street_list: ((res && res.results) ?? []).map((str) => ({
            name: str?.title?.text ?? '',
            title: str?.subtitle?.text,
            full: str,
          })),
        });
      } catch {
        if (current()) set({ street_list: [] });
      }
    },

    chooseStreet: (addr, pd = get().addressEntrance) => {
      if (typeof addr === 'string' || !addr?.full) {
        get().setAddressInput(
          typeof addr === 'string' ? addr : (addr?.name ?? '')
        );
        return get().verifyAddressInput();
      }
      const cityName = [
        ...(get().cityList ?? []),
        ...(stores.cities.getState().thisCityList ?? []),
      ].find(({ id }) => Number(id) === Number(get().active_city))?.name;
      const address = buildStreetAddress(
        addr.full.address?.component ?? [],
        cityName
      );
      get().setAddressInput(getAddressLabel(address));
      get().setAddressEntrance(pd);
      set({ street_list: [] });
      return get().checkStreet(
        address.street,
        address.home,
        get().addressEntrance,
        get().active_city
      );
    },

    verifyAddressInput: () => {
      const state = get();
      const key = addressVerificationKey(
        state.addressInput,
        state.addressEntrance,
        state.active_city
      );
      if (state.addressVerifiedKey === key && state.street_id > 0)
        return Promise.resolve(true);
      if (state.addressPending?.key === key)
        return state.addressPending.promise;
      const address = parseAddressInput(state.addressInput);
      if (!address || !Number(state.active_city)) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Укажите улицу и номер дома, например: улица Маршала Жукова, 58',
            false
          );
        return Promise.resolve(false);
      }
      return get().checkStreet(
        address.street,
        address.home,
        state.addressEntrance,
        state.active_city
      );
    },

    // открытие/закрытие модалки для выбора Адреса доставки
    setActiveGetAddressModal: (active) => {
      set({ openModalGetAddress: active });
    },
    // Принимать можно только варианты последней проверки текущего черновика.
    setAddress: (address) => {
      const candidates = get().addressCandidates;
      if (
        !address ||
        !candidates ||
        candidates.revision !== get().addressRevision ||
        !candidates.addrs.includes(address)
      )
        return false;
      const addressInput = getAddressLabel(address);
      const center = getDeliveryCoordinates(address);
      set({
        chooseAddrStreet: address,
        addressInput,
        choose_street: '',
        center_map: center
          ? {
              center,
              zoom: window.innerWidth < 601 ? 10.6 : 11.5,
              controls: [],
            }
          : null,
        street_id: Number(address?.id),
        openModalGetAddress: false,
        addressVerifiedKey: addressVerificationKey(
          addressInput,
          get().addressEntrance,
          get().active_city
        ),
        addressCandidates: null,
      });
      return true;
    },

    checkStreet: (street, home, pd, city_id) => {
      const label = getAddressLabel({ street, home });
      get().setAddressInput(label);
      get().setAddressEntrance(pd);
      const key = addressVerificationKey(label, pd, city_id);
      const pending = get().addressPending;
      if (pending?.key === key) return pending.promise;
      const revision = get().addressRevision + 1;
      set({
        addressRevision: revision,
        chooseAddrStreet: {},
        street_id: 0,
        addressVerifiedKey: null,
        addressCandidates: null,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        street_list: [],
        choose_street: label,
        is_fetch: false,
      });
      if (!String(home ?? '').trim() || !String(street ?? '').trim()) {
        stores.header
          .getState()
          .setActiveModalAlert(
            true,
            'Укажите улицу и номер дома, например: улица Маршала Жукова, 58',
            false
          );
        stores.header.getState().showLoad(false);
        return Promise.resolve(false);
      }
      const city = get().active_city;
      const current = () =>
        get().addressRevision === revision && get().active_city === city;
      set({ is_fetch: true });
      stores.header.getState().showLoad(true);
      const promise = (async () => {
        try {
          const json = await api('profile', {
            type: 'check_street' as const,
            city_id,
            street: String(street).trim(),
            pd: String(pd ?? '').trim(),
            home,
          });
          if (!current()) return false;
          if (json?.st === false) {
            showCheckoutApiError(
              stores,
              json,
              'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
            );
            return false;
          }
          const addrs = json?.addrs ?? [];
          if (addrs.length === 1) {
            const address = addrs[0];
            if (address.home && !sameAddressHouse(home, address.home)) {
              showCheckoutApiError(
                stores,
                null,
                'Найден другой номер дома. Проверьте адрес и уточните номер дома.'
              );
              return false;
            }
            const addressInput = getAddressLabel(address) || label;
            const center = getDeliveryCoordinates(address);
            if (
              String(pd ?? '').trim() &&
              !address?.addressLine?.includes('подъезд')
            ) {
              stores.header
                .getState()
                .setActiveModalAlert(
                  true,
                  'Дом найден. Точное расположение подъезда на карте не определено — указанный номер сохранится.',
                  false
                );
            }
            set({
              chooseAddrStreet: address,
              addressInput,
              choose_street: '',
              center_map: center
                ? {
                    center,
                    zoom: window.innerWidth < 601 ? 10.6 : 11.5,
                    controls: [],
                  }
                : null,
              openModalGetAddress: false,
              street_id: Number(address?.id),
              addressVerifiedKey: addressVerificationKey(
                addressInput,
                pd,
                city_id
              ),
            });
            return Number(address?.id) > 0;
          }
          if (addrs.length > 1) {
            set({ addressCandidates: { revision, addrs } });
            stores.header.getState().setActiveModalSelectAddress(true, addrs);
          } else {
            showCheckoutApiError(
              stores,
              json,
              'Адрес не найден, или указан не точно'
            );
          }
          return false;
        } catch {
          if (current())
            showCheckoutApiError(
              stores,
              null,
              'Сейчас не удаётся проверить адрес. Пожалуйста, попробуйте чуть позже.'
            );
          return false;
        } finally {
          if (current()) {
            set({ is_fetch: false, addressPending: null });
            stores.header.getState().showLoad(false);
          }
        }
      })();
      set({ addressPending: { key, promise } });
      return promise;
    },

    setClearAddr: () => {
      set({
        choose_street: '',
        addressInput: '',
        addressEntrance: '',
        chooseAddrStreet: {},
        street_id: 0,
        street_list: [],
        addressRevision: get().addressRevision + 1,
        addressSuggestionRevision: get().addressSuggestionRevision + 1,
        addressInitRevision: get().addressInitRevision + 1,
        addressLoadState: 'idle',
        addressVerifiedKey: null,
        addressPending: null,
        addressCandidates: null,
        is_fetch: false,
      });
      stores.header.getState().setActiveModalSelectAddress(false, []);
      stores.header.getState().showLoad(false);
    },

    saveNewAddr: async (
      pd,
      domophome,
      et,
      kv,
      comment,
      token,
      is_main,
      nameAddr,
      city_id
    ) => {
      if (get().is_fetch_save_new_addr === true) {
        return;
      }

      const session = get().sessionRevision;
      set({ is_fetch_save_new_addr: true });
      try {
        if (city_id == null || Number(city_id) !== Number(get().active_city))
          return;
        get().setAddressEntrance(pd);
        if (
          !(await get().verifyAddressInput()) ||
          session !== get().sessionRevision
        )
          return;
        const verified = get();
        const verificationKey = addressVerificationKey(
          verified.addressInput,
          verified.addressEntrance,
          city_id
        );
        if (
          verified.addressVerifiedKey !== verificationKey ||
          !(verified.street_id > 0)
        )
          return;
        const data = {
          type: 'save_new_addr' as const,
          token: token,
          city_id: city_id,
          street: JSON.stringify({ id: verified.street_id }), //JSON.stringify( get().chooseAddrStreet ),
          pd: verified.addressEntrance,
          domophome: domophome === true ? 1 : 0,
          et: et,
          kv: kv,
          comment: comment,
          is_main: is_main === true ? 1 : 0,
          nameAddr: nameAddr,
        };

        const json = await api('profile', data);
        if (session !== get().sessionRevision) return;

        if (json?.st === true) {
          applySavedAddress(
            verified,
            token,
            city_id,
            kv,
            json.addr?.id,
            json.addr
          );
        } else {
          stores.header.getState().setActiveModalAlert(true, json?.text, false);
        }
      } catch {
        if (session !== get().sessionRevision) return;
        showCheckoutApiError(
          stores,
          null,
          'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
        );
      } finally {
        if (session === get().sessionRevision)
          set({ is_fetch_save_new_addr: false });
      }
    },
    updateAddr: async (
      pd,
      domophome,
      et,
      kv,
      comment,
      token,
      is_main,
      nameAddr,
      city_id
    ) => {
      if (get().is_fetch_save_new_addr === true) {
        return;
      }

      const session = get().sessionRevision;
      set({ is_fetch_save_new_addr: true });
      try {
        if (city_id == null || Number(city_id) !== Number(get().active_city))
          return;
        get().setAddressEntrance(pd);
        if (
          !(await get().verifyAddressInput()) ||
          session !== get().sessionRevision
        )
          return;
        const verified = get();
        const addressId = verified.infoAboutAddr?.id;
        if (addressId == null) return;
        const verificationKey = addressVerificationKey(
          verified.addressInput,
          verified.addressEntrance,
          city_id
        );
        if (
          verified.addressVerifiedKey !== verificationKey ||
          !(verified.street_id > 0)
        )
          return;
        const data = {
          type: 'update_addr' as const,
          token: token,
          city_id: city_id,
          street: JSON.stringify({ street_id: verified.street_id }),
          pd: verified.addressEntrance,
          domophome: domophome === true ? 1 : 0,
          et: et,
          kv: kv,
          id: addressId,
          comment: comment,
          is_main: is_main === true ? 1 : 0,
          nameAddr: nameAddr,
        };

        const json = await api('profile', data);
        if (session !== get().sessionRevision) return;

        if (json?.st === true) {
          applySavedAddress(verified, token, city_id, kv, addressId);
        } else {
          stores.header.getState().setActiveModalAlert(true, json?.text, false);
        }
      } catch {
        if (session !== get().sessionRevision) return;
        showCheckoutApiError(
          stores,
          null,
          'Не удалось сохранить адрес. Пожалуйста, попробуйте ещё раз.'
        );
      } finally {
        if (session === get().sessionRevision)
          set({ is_fetch_save_new_addr: false });
      }
    },
    delAddr: async (addr_id, token) => {
      const city = stores.cities.getState().thisCity || get().city;
      if (!city || !isCurrentSession(token, city)) return;
      const session = get().sessionRevision;
      const json = await api('profile', {
        type: 'del_my_addr',
        city_id: city,
        token,
        addr_id,
      });
      if (session !== get().sessionRevision || !isCurrentSession(token, city))
        return;
      const keep = (address: Address) => String(address.id) !== String(addr_id);
      let deleted = json?.st === true;
      let verifiedAddresses: Address[] | undefined;
      if (json?.transport_error) {
        const info = await api('profile', {
          type: 'get_my_info',
          city_id: city,
          user_id: token,
        });
        if (session !== get().sessionRevision || !isCurrentSession(token, city))
          return;
        if (info?.st !== false && info?.user && Array.isArray(info.streets)) {
          verifiedAddresses = info.streets;
          deleted = verifiedAddresses.every(keep);
        }
      }
      if (!deleted) {
        showCheckoutApiError(
          stores,
          json?.transport_error ? null : json,
          'Не удалось подтвердить удаление адреса. Проверьте список адресов.'
        );
        return;
      }

      set({ streets: verifiedAddresses ?? get().streets.filter(keep) });
      const cart = stores.cart.getState();
      cart.removeDeliveryAddress(addr_id);
      await Promise.all([
        !json?.transport_error &&
          get().getUserInfo('profile', city, token, true),
        cart.getMySavedAddr(city),
      ]);
    },
    updateStreetList: async (city_id) => {
      if (city_id === null || city_id == '') {
        return;
      }

      const data = {
        type: 'get_city_street_zone' as const,
        city_id: city_id,
      };

      const session = get().sessionRevision;
      const json = await api('profile', data);
      if (session !== get().sessionRevision) return;

      set({
        allStreets: Array.isArray(json?.streets) ? json.streets : [],
        zones: Array.isArray(json?.zones) ? json.zones : [],
        //chooseAddrStreet: {}
      });

      //get().setMapZone(json.zones, json.city_center)
    },
    clearAddr: () => {
      get().setClearAddr();
      set({ infoAboutAddr: null });
    },
  } satisfies Partial<ProfileState>;
}
