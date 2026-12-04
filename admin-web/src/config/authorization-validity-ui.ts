/** Shared terminology; each setting retains its own authorization boundary. */
export type AuthorizationValidity = "round" | "order";
export const AUTHORIZATION_VALIDITY_OPTIONS = [["round", "仅本轮有效"], ["order", "本单内有效"]] as const;
/** A dependency hides controls without discarding their configured values. */
export function renderUnavailableSetting(id: string, reason: string, available: boolean): string {
  return `<span class="order-setting-empty" ${available ? "hidden" : ""}><span class="order-authorization-help"><button type="button" class="order-setting-empty-trigger" data-authorization-help aria-label="不适用：${reason}" aria-describedby="${id}" aria-expanded="false">—</button><span id="${id}" role="tooltip" class="order-authorization-tooltip"><span class="order-tooltip-content">${reason}</span></span></span></span>`;
}
export function renderAuthorizationValidityLabel(id: string, description: string, label = "授权有效范围"): string {
  return `<span class="order-authorization-label">${label}<span class="order-authorization-help"><button type="button" class="order-rule-help" aria-label="${label}说明" aria-describedby="${id}" data-authorization-help aria-expanded="false">?</button><span id="${id}" role="tooltip" class="order-authorization-tooltip"><span class="order-tooltip-content">${description.split("\n").filter(Boolean).map(text => `<span class="order-tooltip-line">${text}</span>`).join("")}</span></span></span></span>`;
}
export const POINTS_AUTHORIZATION_VALIDITY_HELP = "允许下单时，纯积分订单必须经过服务员授权。\n仅本轮有效：本轮首次纯积分订单操作需授权，后续同类操作免重复授权。\n换轮：成功提交订单后重新授权；失败或取消不换轮。\n本单内有效：本单、当前产线免重复授权，新订单需重新授权。\n适用范围：仅纯积分订单；仍需校验积分余额及其他规则。";
export const VIEWONLY_AUTHORIZATION_OPTIONS = [["round", "每轮加购均需授权"], ["order", "本单授权一次即可"]] as const;
export const VIEWONLY_AUTHORIZATION_VALIDITY_HELP = "每轮加购均需授权：本轮首次加购需服务员授权，后续加购免重复授权。\n轮次范围：从上次提交成功后，到下一次提交成功前；提交失败或取消不换轮。\n本单授权一次即可：本单、当前产线后续加购可看不可点商品免重复授权。\n重新授权：新订单或规则配置变化后需重新授权。\n授权边界：不放行其他限制。";
export const RULE_AUTHORIZATION_VALIDITY_HELP = "仅本轮有效：当前订单、当前产线内，已授权规则在本轮免重复授权。\n换轮：成功提交订单后进入下一轮；失败或取消不换轮。\n本单内有效：本单、当前产线已授权规则免重复授权。\n重新授权：新订单、新命中规则或规则配置变化时需重新授权。\n授权边界：不包含积分商品兑换和可看不可点商品加购授权。";
