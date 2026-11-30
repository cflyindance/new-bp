/** Existing settings sections shared by the merchant sidebar and permission categories. */
export const MENU_ORDER_OTHER_SETTINGS_PATH = "/operations/queue-call/menu-order-limits/other";
type SettingMeta = { seq: number; title: string; sceneDesc: string };

const INTERVAL_SETTINGS: SettingMeta[] = [
  {
    seq: 588,
    title: "订单下单时间间隔",
    sceneDesc:
      "按产线分别配置订单最小间隔，支持分秒同时输入；与商品下单间隔同时命中时保留两条结果，按当前产线逐条或合并授权配置处理。",
  },
  {
    seq: 589,
    title: "间隔时间内允许加购（订单）",
    sceneDesc:
      "各产线可分别选择允许加购或不允许加购；允许时直接加购，不设置授权次数或数量阈值。",
  },
  {
    seq: 590,
    title: "菜品下单时间间隔",
    sceneDesc:
      "按产线选择未被其他规则占用的商品并配置分秒间隔；各点餐端负责计时，常规以提交订单时间起算。",
  },
  {
    seq: 591,
    title: "间隔时间内允许加购（菜品）",
    sceneDesc:
      "各产线可分别选择允许加购或不允许加购；允许时直接加入购物车，不设置授权次数或数量阈值。",
  },
];

const AUTH_SETTINGS: SettingMeta[] = [
  {
    seq: 646,
    title: "命中规则后允许授权放行",
    sceneDesc:
      "各产线选择不支持授权（默认）、逐条规则授权或合并授权；支持授权时再设置有效范围。",
  },
];

const VIEWONLY_SETTINGS: SettingMeta[] = [
  {
    seq: 595,
    title: "可看不可点菜加购方式",
    sceneDesc:
      "各产线独立选择是否允许直接加购；不允许时再选择不支持授权、仅本次操作或本单内有效。",
  },
  {
    seq: 596,
    title: "可看不可点商品授权有效范围",
    sceneDesc:
      "仅不允许直接加购时展示，默认不支持授权，可选仅本次操作或本单内有效；独立于命中规则后的授权设置。",
  },
];

const POINTS_SETTINGS: SettingMeta[] = [
  {
    seq: 594,
    title: "积分商品兑换需服务员授权",
    sceneDesc: "各产线选择不支持授权（默认）、仅本次操作或本单内有效；不支持时不要求服务员授权，兑换仍执行积分及其他规则。",
  },
  {
    seq: 527,
    title: "仅含积分商品的订单下单",
    sceneDesc: "按产线设置仅含积分商品的订单是否允许下单；允许后仍校验积分余额、兑换授权及其他适用规则。",
  },
];

type SettingsSection = { key: string; title: string; desc: string; settings: SettingMeta[] };

export const MENU_ORDER_OTHER_SETTINGS_SECTIONS: SettingsSection[] = [
  {
    key: "interval",
    title: "订单下单间隔",
    desc: "配置订单下单时间间隔及间隔内加购策略。",
    settings: INTERVAL_SETTINGS.slice(0, 2),
  },
  {
    key: "product",
    title: "商品下单间隔",
    desc: "配置指定商品的下单间隔及各产线的间隔内加购策略。",
    settings: INTERVAL_SETTINGS.slice(2),
  },
  {
    key: "auth",
    title: "规则授权",
    desc: "配置一般下单规则命中后的授权入口、授权范围与有效范围。",
    settings: AUTH_SETTINGS,
  },
  {
    key: "viewonly",
    title: "可看不可点商品",
    desc: "独立配置可看不可点商品的直接加购、服务员授权与放行有效范围。",
    settings: VIEWONLY_SETTINGS,
  },
  {
    key: "points",
    title: "积分商品规则",
    desc: "配置积分商品兑换授权与纯积分订单是否允许直接下单。",
    settings: POINTS_SETTINGS,
  },
];

