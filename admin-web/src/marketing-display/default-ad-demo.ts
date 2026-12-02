import {snapshot,validateMedia,type AdSlot} from './ad-slot-catalog';
import {enable,isDefault,sameScope,stores} from './default-ads';
import {defaultAdDemoAssets as assets} from './default-ad-demo-assets';

type Ad=Record<string,any>;
export interface DefaultDemoStore { mid: string; name: string; demoExpansionSlot?: number }
const LEGACY_DEMO_VERSION='menusifu:display-default-demo:v1:';
export const DEFAULT_DEMO_VERSION='menusifu:display-default-demo:v2:';
const EXPANSION_DEMO_STORES='menusifu:display-default-expanded-stores:v1:';
const legacyStoreIds=['N789234560','K567890123','P901234567','R123456789','T345678901'];
export function ensureDefaultAdDemo(storage:Pick<Storage,'getItem'|'setItem'>,catalog:AdSlot[],context:{demo:boolean;scope:string;canWrite:boolean;assetBase:string;stores:readonly DefaultDemoStore[]}):void {
  if(!context.demo||!context.scope||!context.canWrite||!context.stores.length)return;

  const {scope,assetBase}=context;
  const baseKey=DEFAULT_DEMO_VERSION+scope;
  const coverageKey=EXPANSION_DEMO_STORES+scope;
  const baseSeeded=Boolean(storage.getItem(baseKey));
  const covered=new Set(storage.getItem(coverageKey)?.split(','));
  const pending=context.stores.filter(store=>store.demoExpansionSlot!=null&&!covered.has(store.mid));
  if(baseSeeded&&!pending.length)return;

  const raw=storage.getItem('kiosk_themes'),records:unknown=raw?JSON.parse(raw):[];
  if(!Array.isArray(records))throw Error('广告数据格式无效，原数据已保留');
  let result=records;
  if(!baseSeeded){
    const original=context.stores.filter(store=>store.demoExpansionSlot==null);
    const available=original.length?original:context.stores;
    result=migrateDefaultDemoStores(result,scope,available);
    if(!storage.getItem(LEGACY_DEMO_VERSION+scope)){
      result=buildDefaultDemo(result,catalog,scope,assetBase,available);
    }
  }

  if(pending.length){
    result=addExpansionDefaultAd(result,catalog,scope,assetBase,pending);
  }
  if(result!==records)storage.setItem('kiosk_themes',JSON.stringify(result));
  if(!baseSeeded)storage.setItem(baseKey,'1');
  if(pending.length){
    const assigned=publishedDefaultStores(result,scope);
    for(const store of pending)if(assigned.has(store.mid))covered.add(store.mid);
    if(covered.size)storage.setItem(coverageKey,[...covered].join(','));
  }
}
function selectDemoStores(storeIndices:readonly number[], available:readonly DefaultDemoStore[]): DefaultDemoStore[] {
  return [...new Map(storeIndices.map(index => {
    const store=available[index % available.length];
    return [store.mid,store];
  })).values()];
}

function migrateDefaultDemoStores(records:Ad[], scope:string, available:readonly DefaultDemoStore[]): Ad[] {
  const legacyTargets=new Map(legacyStoreIds.map((id,index)=>[id,available[index % available.length]]));
  return records.map(ad=>{
    if(ad.interactionScope!==scope||!isDefault(ad)||!String(ad.id).startsWith('display-default-demo-'+scope+'-'))return ad;
    const targetIds=stores(ad);
    if(!targetIds.some(id=>legacyTargets.has(id)))return ad;
    const occupied=new Set(records.filter(other=>other!==ad&&isDefault(other)&&other.publishStatus==='published'&&sameScope(other,ad)).flatMap(stores));
    const newTargets=targetIds.flatMap(id=>{
      const replacement=legacyTargets.get(id);
      if(replacement&&ad.publishStatus==='published'&&occupied.has(replacement.mid))return [];
      const current=(ad.distributedStores??[]).find((store:Ad)=>store.mid===id);
      return [replacement??{mid:id,name:current?.name??id}];
    });
    const selected=[...new Map(newTargets.map(store=>[store.mid,store])).values()];
    return {...ad,defaultStoreIds:selected.map(store=>store.mid),
      distributedStores:selected.map(store=>({...store,channelStatuses:[{channel:ad.adSlot.productLine}]})),
      lastDistributePrefs:{...ad.lastDistributePrefs,stores:selected},
      publishStatus:selected.length===0&&ad.publishStatus==='published'?'draft':ad.publishStatus};
  });
}
const cases=[
  {key:'kiosk-idle',slot:'ad-kiosk-screensaver',name:'Kiosk · 待机招牌推荐',art:['kiosk-idle-p','kiosk-idle-l'],store:[0,1,2]},
  {key:'kiosk-home',slot:'ad-kiosk-home',name:'Kiosk · 首页常驻推荐',art:['kiosk-home-p','kiosk-home-l'],store:[0,1]},
  {key:'kiosk-cart',slot:'display-demo-kiosk-cart',name:'Kiosk · 购物车搭配推荐',art:['kiosk-cart'],store:[0]},
  {key:'emenu-idle',slot:'ad-emenu-screensaver',name:'eMenu · 待机欢迎页',art:['emenu-idle'],store:[0,2]},
  {key:'emenu-menu',slot:'display-demo-emenu-menu',name:'eMenu · 菜单首页招牌',art:['emenu-menu'],store:[1,2]},
  {key:'cds-idle',slot:'ad-cds-screensaver',name:'CDS · 顾客屏待机',art:['cds-idle'],store:[0,1]},
  {key:'pickup-banner',slot:'display-demo-pickup-ready',name:'取餐屏 · 常驻取餐提示',art:['pickup-banner'],store:[2,3]},
  {key:'waitlist-side',slot:'display-demo-waitlist-entry',name:'Waitlist · 等位侧栏推荐',art:['waitlist-side'],store:[0,3,4]},
  {key:'kiosk-home-spare',slot:'ad-kiosk-home',name:'Kiosk · 首页备用素材',art:['kiosk-home-l'],store:[0,1],disabled:true},
] as const;

function publishedDefaultStores(ads:Ad[],scope:string):Set<string> {
  return new Set(ads.filter(ad=>isDefault(ad)&&ad.interactionScope===scope&&ad.publishStatus==='published').flatMap(stores));
}

function addExpansionDefaultAd(
  existing:Ad[],catalog:AdSlot[],scope:string,assetBase:string,available:readonly DefaultDemoStore[],
):Ad[] {
  const assigned=publishedDefaultStores(existing,scope);
  const selected=available.filter(store=>!assigned.has(store.mid)).map(({mid,name})=>({mid,name}));
  if(!selected.length)return existing;

  const now=new Date().toISOString();
  for(const item of cases){
    if('disabled' in item)continue;
    const result=appendDemoAd(existing,catalog,scope,assetBase,item,selected,now,item.key+'-'+selected[0].mid);
    if(result!==existing)return result;
  }
  return existing;
}

export function buildDefaultDemo(existing:Ad[],catalog:AdSlot[],scope:string,assetBase:string,available:readonly DefaultDemoStore[],now=new Date().toISOString()):Ad[] {
  if(!scope||!available.length)return existing;
  let result=existing.slice();
  for(const item of cases){
    const selected=selectDemoStores(item.store,available);
    result=appendDemoAd(result,catalog,scope,assetBase,item,selected,now,item.key);
  }
  return result;
}

/** Existing advertisements, including overlapping defaults, remain untouched. */
function appendDemoAd(
  existing:Ad[],catalog:AdSlot[],scope:string,assetBase:string,item:typeof cases[number],
  selected:readonly DefaultDemoStore[],now:string,key:string,
):Ad[] {
  const id='display-default-demo-'+scope+'-'+key;
  if(existing.some(ad=>ad.id===id))return existing;
  const slot=catalog.find(slot=>slot.id===item.slot);
  if(!slot?.enabled||!slot.productLine||!slot.bindings[slot.productLine]?.mediaKinds.includes('image')||!slot.specs?.length)return existing;

  const ref=snapshot(slot),bySpec:Record<string,Ad[]>={},portrait:Ad[]=[],landscape:Ad[]=[];
  for(const key of item.art){
    const first=assets[(key+'-1') as keyof typeof assets];
    const spec=ref.specs.find(spec=>spec.width===first.width&&spec.height===first.height);
    if(!spec||spec.maxImages<2)return existing;
    const list:Ad[]=[];
    for(const number of [1,2]){
      const image=assets[(key+'-'+number) as keyof typeof assets],url=new URL(image.file,assetBase).href;
      const metadata={kind:'image' as const,mime:'image/png',bytes:image.bytes,width:image.width,height:image.height};
      try{validateMedia(spec,metadata);}catch{return existing;}
      list.push({assetId:id+'-'+spec.id+'-'+number,type:'image',src:url,dataUrl:url,adSpecId:spec.id,fit:spec.fit,metadata,clickAction:{type:'none'}});
    }
    bySpec[spec.id]=list;
    (spec.height>spec.width?portrait:landscape).push(...list);
  }
  const ad:Ad={id,name:item.name,adPurpose:'default',interactionScope:scope,createTime:new Date(now).toLocaleString('sv-SE'),
    publishStatus:'draft',publicationHistory:'never',effectTime:'--',adSlot:ref,adSlotAssets:bySpec,
    portraitImages:portrait,landscapeImages:landscape,idleTimeoutSec:60,carouselIntervalSec:5,transitionEffect:'fade',
    distributeChannels:[ref.productLine],distributePositions:[ref.code]};
  if(!('disabled' in item)){
    const occupied=new Set(existing.filter(other=>isDefault(other)&&other.publishStatus==='published'&&sameScope(other,ad)).flatMap(stores));
    const available=selected.filter(store=>!occupied.has(store.mid));
    return available.length?enable([...existing,ad],id,available,scope,now):existing;
  }

  ad.defaultStoreIds=selected.map(store=>store.mid);
  ad.distributedStores=selected.map(store=>({...store,channelStatuses:[{channel:ref.productLine}]}));
  ad.lastDistributePrefs={stores:selected,channels:ad.distributeChannels,positions:ad.distributePositions};
  return [...existing,ad];
}
