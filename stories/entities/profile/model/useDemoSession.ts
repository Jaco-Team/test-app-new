import { useMemo, useState } from 'react';
import { customer, demoAddresses, demoOrders, type Address, type ProfileOrder, type ProfileScenario } from './demo';

export const storefrontSessionKey = 'storybook:storefront:demo-auth';

type CityData = {
  addresses: Address[];
  orders: ProfileOrder[];
  activated: boolean;
};

function restore(key?: string) {
  try {
    return key && sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function demoUser(phone: string, registered: boolean) {
  return registered
    ? { ...customer, phone, name: '', email: '' }
    : { ...customer, phone };
}

// В хранилище вкладки попадает только признак входа в демо. Номер, адреса и изменения
// профиля остаются в текущей истории. У изолированных примеров нет ключа сессии.
export function useDemoSession(city: string, initialAuth = false, sessionKey?: string, empty = false, scenario: ProfileScenario = 'default') {
  const [marker] = useState(() => restore(sessionKey));
  const [registered, setRegistered] = useState(marker === 'registered');
  const [user, setUser] = useState<typeof customer | null>(() => {
    if (!initialAuth && marker !== 'signed-in' && !registered) return null;
    const profile = demoUser(customer.phone, registered);
    if (scenario === 'birthday') profile.birthday = new Date(1994, 3, 15);
    return profile;
  });
  const [noticePending, setNoticePending] = useState(scenario === 'security-notice');
  const noHistory = empty || registered;
  const [cities, setCities] = useState<Record<string, CityData>>({});
  const [revision, setRevision] = useState(0);
  const sample = useMemo(() => ({
    addresses: noHistory ? [] : demoAddresses(city).slice(0, scenario === 'last-address' ? 1 : undefined),
    orders: noHistory ? [] : demoOrders(city, scenario),
    activated: false,
  }), [city, noHistory, scenario]);
  const data = cities[city] ?? sample;

  function update(patch: Partial<CityData>) {
    setCities(previous => ({ ...previous, [city]: { ...(previous[city] ?? sample), ...patch } }));
  }

  function remember(status?: 'signed-in' | 'registered') {
    if (!sessionKey) return;
    try {
      if (status) sessionStorage.setItem(sessionKey, status);
      else sessionStorage.removeItem(sessionKey);
    } catch {
      // При блокировке хранилища вход продолжает работать до перезагрузки.
    }
  }

  function signIn(phone: string, newAccount = false) {
    setRegistered(newAccount);
    setUser(demoUser(phone, newAccount));
    remember(newAccount ? 'registered' : 'signed-in');
  }

  function signOut() {
    setUser(null);
    setNoticePending(false);
    setCities({});
    setRevision(value => value + 1);
    setRegistered(false);
    remember();
  }

  return {
    user, setUser, signIn, signOut, revision, noHistory, scenario, ...data,
    noticePending, dismissNotice: () => setNoticePending(false),
    setAddresses: (addresses: Address[]) => update({ addresses }),
    setOrders: (orders: ProfileOrder[]) => update({ orders }),
    setActivated: (activated: boolean) => update({ activated }),
    hasUpdates: !!user && !noHistory && (!data.activated || data.orders.some(order => order.status === 'active')),
  };
}

export type DemoSession = ReturnType<typeof useDemoSession>;
