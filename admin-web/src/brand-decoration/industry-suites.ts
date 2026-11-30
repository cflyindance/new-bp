import { PLATFORM_PRESET_BUILTIN_BUSINESS_TYPES } from '../config/platform-preset-catalog';

interface IndustryDesign {
    tile: number;
    accent: string;
    headline: string;
    description: string;
    categories: string[];
    items: string[];
}

export const INDUSTRY_DESIGNS = {
    'fast-food': { tile: 0, accent: '#ef8028', headline: '热乎出炉，即刻开吃', description: '招牌汉堡、薯条和超值套餐', categories: ['招牌', '汉堡', '小食', '饮料'], items: ['经典芝士汉堡', '香脆鸡腿堡', '金黄薯条', '冰爽柠檬汽水'] },
    'casual-dining': { tile: 1, accent: '#b57b53', headline: '松弛一刻，好好吃饭', description: '从轻食、主菜到餐后甜点', categories: ['人气推荐', '主菜', '轻食', '甜点'], items: ['香草烤鸡', '奶油蘑菇意面', '田园时蔬沙拉', '焦糖布丁'] },
    'delivery-only': { tile: 2, accent: '#de9d37', headline: '现做出餐，打包带走', description: '便捷搭配，轻松选好一餐', categories: ['热卖', '便当', '套餐', '饮品'], items: ['照烧鸡肉便当', '黑椒牛肉饭', '时蔬双拼', '冰柠檬茶'] },
    'tea-drinks': { tile: 3, accent: '#72aa85', headline: '今天，喝杯好茶', description: '原叶茶底与当季好果', categories: ['招牌', '鲜奶茶', '鲜果茶', '纯茶'], items: ['黑糖珍珠鲜奶茶', '白桃乌龙', '青提茉莉', '桂花轻乳茶'] },
    coffee: { tile: 4, accent: '#ae704b', headline: '慢下来，喝杯咖啡', description: '意式经典、手冲与当日烘焙', categories: ['今日推荐', '意式', '特调', '烘焙'], items: ['燕麦澳白', '手冲花香拼配', '冷萃柑橘气泡', '黄油可颂'] },
    bakery: { tile: 5, accent: '#c9904b', headline: '闻得到的出炉香', description: '每天烘焙的面包和甜点', categories: ['今日出炉', '欧包', '酥点', '蛋糕'], items: ['法式黄油可颂', '黑巧丹麦卷', '乡村酸种面包', '香草巴斯克'] },
    hotpot: { tile: 6, accent: '#c34f3b', headline: '锅开了，围桌见', description: '先选锅底，再搭配肉品和时蔬', categories: ['推荐', '锅底', '肉品', '鲜蔬'], items: ['菌汤麻辣鸳鸯锅', '鲜切雪花肥牛', '豆皮拼盘', '时令鲜蔬组合'] },
    bbq: { tile: 7, accent: '#e2784b', headline: '炭火正旺，风味刚好', description: '现烤串物，火候与香气都在线', categories: ['炭火推荐', '肉串', '海鲜', '烤蔬'], items: ['孜然牛肉串', '炭烤鸡翅', '蒜蓉烤虾', '烤杏鲍菇'] },
    buffet: { tile: 8, accent: '#8fa558', headline: '每一轮，都有新鲜选择', description: '从热菜到甜点，按喜好搭配', categories: ['今日推荐', '热菜', '冷盘', '甜点'], items: ['自助畅享餐', '香草烤鸡腿', '鲜蔬冷盘', '季节水果盘'] },
    bar: { tile: 9, accent: '#ad799e', headline: '今晚，从这一杯开始', description: '经典鸡尾酒、无酒精饮品与佐酒小食', categories: ['酒单精选', '经典', '无酒精', '小食'], items: ['柑橘金菲士', '清爽莫吉托', '无酒精莓果苏打', '海盐薯条'] },
    chinese: { tile: 10, accent: '#bd4f43', headline: '好味上桌，趁热吃', description: '现炒招牌、家常热菜与汤品', categories: ['招牌推荐', '热菜', '主食', '汤品'], items: ['宫保鸡丁', '豆豉蒸排骨', '扬州炒饭', '冬瓜老火汤'] },
    western: { tile: 11, accent: '#a97f50', headline: '一份细致的西式餐桌', description: '主菜、意面和餐后甜点', categories: ['主厨推荐', '主菜', '前菜', '甜点'], items: ['香草煎肋眼', '番茄罗勒意面', '奶油蘑菇汤', '香草奶冻'] },
    'japanese-korean': { tile: 12, accent: '#9b6558', headline: '鲜味当季，细作上桌', description: '寿司、热食与日常定食', categories: ['推荐', '寿司', '热食', '定食'], items: ['三文鱼握寿司', '照烧鸡腿定食', '石锅拌饭', '海带味噌汤'] },
    'full-meal': { tile: 13, accent: '#96845d', headline: '从前菜到甜点，慢慢享用', description: '按用餐顺序探索主厨精选', categories: ['主厨精选', '前菜', '主菜', '甜点'], items: ['香煎扇贝配香草油', '季节蔬菜沙拉', '低温牛排', '香草烤布蕾'] },
} as const satisfies Record<string, IndustryDesign>;

export type SuiteIndustry = keyof typeof INDUSTRY_DESIGNS;

export const SUITE_INDUSTRIES = PLATFORM_PRESET_BUILTIN_BUSINESS_TYPES.flatMap(({ id, label, category }) =>
    Object.hasOwn(INDUSTRY_DESIGNS, id) ? [{ id: id as SuiteIndustry, label, category }] : []);
