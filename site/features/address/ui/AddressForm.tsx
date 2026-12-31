import type {
  Address,
  DeliveryZone,
  MapCenter,
} from '@/site/entities/session/model/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useCitiesStore,
  useHeaderStoreNew,
  useProfileStore,
} from '@/site/entities/session';
import { getDeliveryCoordinates } from '@/site/shared/lib/streetAddress';
import { ensureYMapsLoaded } from '@/site/shared/lib/yandexMapsLoader';
import useAddressInput from '@/site/features/address/model/useAddressInput';
import { AddressEditor } from '@stories/features/profile/ui/AddressEditor';
import { DeliveryMap } from '@stories/features/profile/ui/DeliveryMap';
import { AddressInput } from './AddressLookup';

function fields(address: Address | null) {
  return {
    id: Number(address?.id ?? 0),
    name: address?.name ?? '',
    intercom: !address || Number(address.domophome) === 1,
    floor: address?.et ?? '',
    flat: address?.kv ?? '',
    comment: address?.comment ?? '',
    main: Number(address?.is_main) === 1,
  };
}

function AddressMap({
  center,
  selected,
  zones,
}: {
  center: MapCenter;
  selected: Address;
  zones: DeliveryZone[];
}) {
  const position = useMemo(() => getDeliveryCoordinates(selected), [selected]);
  const coords = useMemo(
    () => getDeliveryCoordinates({ xy: center?.center }),
    [center]
  );
  const polygons = useMemo(
    () =>
      (Array.isArray(zones) ? zones : [])
        .map((item) => item?.zone)
        .filter(Array.isArray),
    [zones]
  );
  if (!coords) return null;
  return (
    <DeliveryMap
      center={coords}
      zoom={center.zoom}
      position={position ?? undefined}
      zones={polygons}
    />
  );
}

export default function AddressForm({
  mobile = false,
  city,
}: {
  mobile?: boolean;
  city?: string;
}) {
  const [token, showCities] = useHeaderStoreNew((store) => [
    store.token,
    store.setActiveModalCityList,
  ]);
  const [cityName, allCities] = useCitiesStore((store) => [
    store.thisCityRu,
    store.thisCityList,
  ]);
  const [
    open,
    activeCity,
    cities,
    source,
    addressLoadState,
    addressLoadCity,
    streetId,
    load,
    center,
    zones,
    selected,
    openDesktop,
    closeDesktop,
    setMobile,
    setLookup,
    remove,
    update,
    create,
  ] = useProfileStore((store) => [
    mobile ? store.openModalAddress : store.isOpenModalAddr,
    store.active_city,
    store.cityList,
    store.infoAboutAddr,
    store.addressLoadState,
    store.addressLoadCity,
    store.streetId,
    store.getMapMobile,
    store.center_map,
    store.zones,
    store.chooseAddrStreet,
    store.openModalAddr,
    store.closeModalAddr,
    store.setActiveAddressModal,
    store.setActiveGetAddressModal,
    store.delAddr,
    store.updateAddr,
    store.saveNewAddr,
  ]);
  const [editor, setEditor] = useState(() => ({
    open,
    source,
    activeCity,
    draft: fields(source),
  }));
  // Обновляем черновик при смене адреса без перемонтирования карты и диалога.
  if (
    editor.open !== open ||
    editor.source !== source ||
    editor.activeCity !== activeCity
  ) {
    setEditor({ open, source, activeCity, draft: fields(source) });
  }
  const { draft } = editor;
  const previousCity = useRef(city);
  const input = useAddressInput(open, activeCity);
  const { cancel } = input;

  useEffect(() => {
    if (open) void ensureYMapsLoaded();
  }, [open]);
  useEffect(() => {
    if (
      mobile &&
      open &&
      city &&
      previousCity.current !== city &&
      city !== addressLoadCity
    ) {
      cancel();
      setMobile(true, 0, city);
    }
    previousCity.current = city;
  }, [open, city, mobile, setMobile, addressLoadCity, cancel]);

  function changeCity(name: string) {
    const target = cities.find((item) => item.name === name);
    if (!target) return;
    const link = allCities.find(
      (item) => Number(item.id) === Number(target.id)
    )?.link;
    if (!link || Number(target.id) === Number(activeCity)) return;
    cancel();
    openDesktop(0, link);
  }
  function close() {
    cancel();
    if (mobile) setMobile(false, 0, '');
    else closeDesktop();
  }
  function save() {
    cancel();
    const submit = source ? update : create;
    submit(
      input.pd,
      draft.intercom,
      draft.floor,
      draft.flat,
      draft.comment,
      token,
      draft.main,
      draft.name,
      activeCity
    );
  }

  const current = cities?.find(
    (item) => Number(item.id) === Number(activeCity)
  );
  return (
    <AddressEditor
      open={Boolean(open)}
      mobile={mobile}
      draft={{
        ...draft,
        city: current?.name ?? (mobile ? cityName : ''),
        street: input.addressInput ?? '',
        entrance: input.pd ?? '',
      }}
      update={(patch) =>
        setEditor((previous) => ({
          ...previous,
          draft: { ...previous.draft, ...patch },
        }))
      }
      onEntranceChange={input.changeEntrance}
      cities={(cities ?? []).flatMap((item) => (item.name ? [item.name] : []))}
      changeCity={changeCity}
      openCity={() => showCities(true)}
      openStreet={() => setLookup(true)}
      onVerify={input.commit}
      onSubmit={save}
      onClose={close}
      onRemove={() => {
        if (source?.id != null) remove(source.id, token);
        close();
      }}
      map={
        center && (
          <AddressMap center={center} selected={selected} zones={zones} />
        )
      }
      search={
        <div className="street">
          <AddressInput input={input} />
        </div>
      }
      state={addressLoadState === 'idle' ? undefined : addressLoadState}
      retry={() => load(streetId, addressLoadCity)}
    />
  );
}
