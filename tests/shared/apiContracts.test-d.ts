import { expectTypeOf } from 'vitest';
import type { api } from '@/site/shared/api/client';
import type { Promotion } from '@/site/shared/api/models';
import type { ActionRequest, ApiRequest } from '@/site/shared/api/requests';
import type { ApiStatus } from '@/site/shared/api/responses';

// Проверяется командой npm run typecheck без вызовов сервера.
type PromoRequest = typeof api<ActionRequest<'get_promo'>>;
expectTypeOf<PromoRequest>().parameter(0).toEqualTypeOf<'cart'>();
expectTypeOf<PromoRequest>().returns.resolves.toEqualTypeOf<
  ApiStatus & Promotion
>();
expectTypeOf<{
  type: 'get_promo';
  city_id: string;
}>().not.toExtend<ApiRequest>();

expectTypeOf<{
  type: 'get_promo';
  promo_name: string;
  city_id: undefined;
}>().not.toExtend<ApiRequest>();

type Delivery = Extract<ActionRequest<'create_order_pre'>, { typeOrder: 0 }>;
type Pickup = Extract<ActionRequest<'create_order_pre'>, { typeOrder: 1 }>;
expectTypeOf<Delivery>().toExtend<{ addr: string }>();
expectTypeOf<Pickup>().not.toExtend<{ addr: string }>();
expectTypeOf<typeof api<ActionRequest<'save_user_actions'>>>()
  .parameter(0)
  .toEqualTypeOf<'profile'>();
expectTypeOf<typeof api<{ order_id: number; point_id: number }>>()
  .parameter(0)
  .toEqualTypeOf<'cart'>();
