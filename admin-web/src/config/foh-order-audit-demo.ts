import type { RecordRow } from "./foh-order-audit";

type Scenario = {
  id: string;
  category: number;
  action: string;
  name: string;
  store: number;
  changes: [field: string, before: string, after: string][];
};

const scenarios: Scenario[] = [
  { id: "order-interval", category: 3, action: "编辑", name: "订单下单时间间隔", store: 0,
    changes: [["eMenu · 最小间隔", "30 秒", "1 分钟"]] },
  { id: "buffet-create", category: 0, action: "新增", name: "周末海鲜自助限购", store: 0,
    changes: [["状态", "—", "已启用"], ["适用时段", "—", "周六、周日 17:00–21:30"], ["每人每轮海鲜限购份数", "—", "3 份"]] },
  { id: "combo-edit", category: 2, action: "编辑", name: "双拼锅底搭配", store: 1,
    changes: [["搭配商品", "番茄锅底、菌菇锅底", "番茄锅底、菌菇锅底、麻辣锅底"]] },
  { id: "member-limit", category: 1, action: "编辑", name: "午市套餐数量限制", store: 1,
    changes: [["2–4 人 · 每轮限购", "2 份", "3 份"], ["适用产线", "POS", "POS、eMenu"]] },
  { id: "buffet-enable", category: 0, action: "启用", name: "工作日晚市自助限购", store: 1,
    changes: [["状态", "已停用", "已启用"]] },
  { id: "points-auth", category: 3, action: "编辑", name: "积分商品兑换需服务员授权", store: 1,
    changes: [["SDI · 服务员授权", "关闭", "开启"]] },
  { id: "copy-matrix", category: 1, action: "复制覆盖", name: "晚市甜品数量限制", store: 2,
    changes: [["数量配置来源", "—", "午市甜品数量限制 · eMenu"], ["eMenu · 每单限购", "2 份", "4 份"]] },
  { id: "mutex-create", category: 2, action: "新增", name: "每轮主食互斥", store: 0,
    changes: [["互斥商品", "—", "米饭、炒面"], ["适用产线", "—", "eMenu、SDI"]] },
  { id: "buffet-copy", category: 0, action: "复制", name: "节假日海鲜自助限购", store: 2,
    changes: [["复制来源", "—", "周末海鲜自助限购"], ["适用时段", "—", "节假日 17:00–22:00"]] },
  { id: "item-interval", category: 3, action: "编辑", name: "菜品下单时间间隔", store: 2,
    changes: [["POS · 招牌牛肉", "3 分钟", "5 分钟"], ["POS · 间隔内加购", "允许", "不允许"]] },
  { id: "order-disable", category: 1, action: "停用", name: "午市饮品下单限制", store: 0,
    changes: [["状态", "已启用", "已停用"]] },
  { id: "combo-delete", category: 2, action: "删除", name: "午市小食组合", store: 2,
    changes: [["搭配商品", "炸薯条、鸡米花", "—"], ["状态", "已停用", "—"]] },
  { id: "buffet-edit", category: 0, action: "编辑", name: "午市儿童自助限购", store: 3,
    changes: [["每轮主食限购", "1 份", "2 份"], ["适用时段", "11:30–13:30", "11:30–14:00"]] },
  { id: "rule-hit", category: 3, action: "编辑", name: "同时触发多条限制时的授权", store: 0,
    changes: [["POS · 授权方式", "逐条规则授权", "合并授权"]] },
  { id: "order-create", category: 1, action: "新增", name: "周末热菜下单频次限制", store: 3,
    changes: [["每单可下单次数", "—", "3 次"], ["适用商品", "—", "红烧肉、清蒸鲈鱼"]] },
  { id: "mutex-disable", category: 2, action: "停用", name: "冷菜互斥", store: 0,
    changes: [["状态", "已启用", "已停用"]] },
  { id: "buffet-delete", category: 0, action: "删除", name: "夏季下午茶自助限购", store: 0,
    changes: [["状态", "已停用", "—"], ["适用时段", "14:00–16:30", "—"]] },
  { id: "view-only", category: 3, action: "编辑", name: "可看不可点菜需服务员授权", store: 2,
    changes: [["eMenu · 授权开关", "关闭", "开启"]] },
  { id: "order-enable", category: 1, action: "启用", name: "儿童餐每单数量限制", store: 1,
    changes: [["状态", "已停用", "已启用"]] },
  { id: "combo-enable", category: 2, action: "启用", name: "火锅蘸料组合", store: 1,
    changes: [["状态", "已停用", "已启用"]] },
  { id: "buffet-disable", category: 0, action: "停用", name: "早餐自助限购", store: 3,
    changes: [["状态", "已启用", "已停用"]] },
  { id: "order-delete", category: 1, action: "删除", name: "冬季限定甜点下单限制", store: 2,
    changes: [["状态", "已停用", "—"], ["适用商品", "热红豆汤、桂花糯米圆子", "—"]] },
  { id: "points-only", category: 3, action: "编辑", name: "仅含积分商品的订单下单", store: 1,
    changes: [["eMenu · 允许下单", "关闭", "开启"]] },
  { id: "mutex-edit", category: 2, action: "编辑", name: "锅底互斥", store: 2,
    changes: [["互斥商品", "清汤锅底、麻辣锅底", "清汤锅底、麻辣锅底、番茄锅底"]] },
];

const actors = ["林晓", "周宁", "陈雨", "赵静"];

export function buildFohOrderAuditDemoRows(
  allowedStores: ReadonlySet<string>,
  prototypeStores: ReadonlyMap<string, string>,
  today = new Date(),
): RecordRow[] {
  const embeddedStores = [...allowedStores].filter((id) => prototypeStores.has(id));
  const hostStores = [...allowedStores].filter((id) => !prototypeStores.has(id));
  return scenarios.flatMap((scenario, index) => {
    const stores = scenario.category < 2 ? embeddedStores : hostStores;
    if (!stores.length) return [];
    const offset = [0, 1, 2, 3, 4, 6, 7, 12][Math.floor(index / 3)];
    const at = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset,
      offset === 0 ? 0 : 17 - (index % 3), 55 - index, 0);
    return [{
      id: "foh-audit-demo-" + scenario.id, at: new Date(Math.min(at.getTime(), today.getTime() - index * 1000)).toISOString(), actor: actors[index % actors.length],
      category: scenario.category, action: scenario.action, name: scenario.name,
      stores: [stores[scenario.store % stores.length]],
      fields: scenario.changes.map(([label, before, after]) => ({ label, before, after })),
    }];
  });
}
