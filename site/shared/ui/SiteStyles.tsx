import {
  createContext,
  Fragment,
  Suspense,
  useContext,
  type ComponentType,
  type PropsWithChildren,
} from 'react';

type Group = 'auth' | 'cart' | 'profile';
export const SiteStyleBundles = createContext<
  Partial<Record<Group, ComponentType<PropsWithChildren>>>
>({});

// В Pages Router глобальные стили подключаются из _app. Дождёмся соответствующего
// CSS до монтирования содержимого, в том числе если оно рендерится в портале.
export function SiteStyles({
  group,
  children,
}: PropsWithChildren<{ group: Group }>) {
  const Bundle = useContext(SiteStyleBundles)[group] ?? Fragment;
  return (
    <Suspense fallback={null}>
      <Bundle>{children}</Bundle>
    </Suspense>
  );
}
