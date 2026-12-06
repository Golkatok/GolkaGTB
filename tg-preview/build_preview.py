"""Assemble both production GolkaGTB (index.html, tg-theme.css, tg-overrides.js) and isolated tg-preview/ (index.html, legacy.html, tg-bundle.js, tg-theme.css)."""
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = Path(__file__).resolve().parent
OUT_BUNDLE = OUT_DIR / "tg-bundle.js"
OUT_HTML = OUT_DIR / "index.html"
OUT_LEGACY_HTML = OUT_DIR / "legacy.html"

PROD_CSS = ROOT / "tg-theme.css"
PROD_OVERRIDES = ROOT / "tg-overrides.js"
PROD_HTML = ROOT / "index.html"
PREVIEW_VER = "10"

LOCAL_CACHE_NO_SW = r"""/* Scoped media cache without Service Worker registration so /tg-preview/ never caches stale preview builds. */
(()=>{'use strict';
const version=document.querySelector('meta[name="golka-cache-version"]')?.content||'preview';
const base=new URL('./',document.baseURI),prefix='golka-media-1-',MAX_BYTES=32*1024*1024,MAX_ITEMS=48;
let identity=null,scope=null,ready=Promise.resolve(),generation=0,writeQueue=Promise.resolve();const pending=new Map();
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
const prefs={get(key){try{const raw=JSON.parse(localStorage.getItem('golka.pref.'+(scope||'public')+'.'+key)||'null');return raw&&Date.now()-raw.at<90*86400000?raw.value:null}catch{return null}},set(key,value){try{const text=JSON.stringify({at:Date.now(),value});if(text.length<4096)localStorage.setItem('golka.pref.'+(scope||'public')+'.'+key,text)}catch{}}};
function authorize(user,api){const who=String(user)+'|'+new URL(api).origin;if(identity===who)return ready;identity=who;const next=++generation;scope=null;pending.clear();ready=(async()=>{try{if(!user||!crypto?.subtle)return;const id=await hash(String(user)+'|'+new URL(api).origin);if(next!==generation)return;scope=id}catch{scope=null}})();return ready}
function serial(task){const next=writeQueue.then(task,task);writeQueue=next.catch(()=>{});return next}
async function prune(cache){const keys=await cache.keys();const records=await Promise.all(keys.map(async key=>{const r=await cache.match(key);return {key,at:Number(r?.headers.get('X-Golka-Saved-At'))||0,size:Number(r?.headers.get('X-Golka-Size'))||0}}));records.sort((a,b)=>a.at-b.at);let bytes=records.reduce((s,r)=>s+r.size,0),count=records.length;for(const r of records){if(count<=MAX_ITEMS&&bytes<=MAX_BYTES&&Date.now()-r.at<7*86400000)break;await cache.delete(r.key);bytes-=r.size;count--}}
async function blob(kind,url,fetcher,{ttl=86400000,max=6*1024*1024,types=['image/','video/','font/','application/octet-stream','application/font','application/x-font']}={}){
 await ready;const id=scope,session=generation,key=kind+'|'+url,existing=pending.get(key);if(existing)return existing;
 const task=(async()=>{let cache=null,request=null;try{if(id&&'caches' in window){request=new Request(new URL('__local_media/'+await hash(key),base));cache=await caches.open(prefix+id);const r=await cache.match(request);if(r&&Date.now()-Number(r.headers.get('X-Golka-Saved-At'))<ttl){const hit=await r.blob();if(hit.size<=max&&types.some(t=>hit.type.startsWith(t))){if(session!==generation)throw Error('Cache scope changed');return hit}}else if(r)await cache.delete(request)}}catch{}
 const response=await fetcher();if(!response.ok)throw Error('Resource unavailable');const mime=(response.headers.get('content-type')||'').split(';')[0].toLowerCase();if(!types.some(t=>mime.startsWith(t)))throw Error('Unsupported resource type');if(Number(response.headers.get('content-length'))>max){response.body?.cancel();throw Error('Resource too large')}
 const chunks=[];let size=0;const reader=response.body?.getReader();if(reader){try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Resource too large');chunks.push(value)}}catch(e){await reader.cancel();throw e}}else{const data=await response.arrayBuffer();if(data.byteLength>max)throw Error('Resource too large');chunks.push(data);size=data.byteLength}
 const value=new Blob(chunks,{type:mime});if(session!==generation)throw Error('Cache scope changed');if(!value.size)throw Error('Empty resource');if(cache&&request&&session===generation&&id===scope)await serial(async()=>{try{if(session!==generation||id!==scope)return;await cache.put(request,new Response(value,{headers:{'Content-Type':mime,'X-Golka-Saved-At':String(Date.now()),'X-Golka-Size':String(value.size)}}));await prune(cache)}catch{}});return value;
 })();pending.set(key,task);try{return await task}finally{if(pending.get(key)===task)pending.delete(key)}
}
async function clearMedia(){await ready;++generation;const id=scope;pending.clear();for(const url of logoValues.values())if(url.startsWith('blob:'))URL.revokeObjectURL(url);logos.clear();logoValues.clear();logoOriginsFailed.clear();if(id)await serial(async()=>{try{await caches.delete(prefix+id)}catch{}})}
const logos=new Map(),logoValues=new Map(),logoOriginsFailed=new Set();let trimScheduled=false;
function trimLogos(){if(trimScheduled)return;trimScheduled=true;setTimeout(()=>{trimScheduled=false;const used=new Set([...document.images].map(img=>img.src));for(const [source,url] of logoValues){if(logos.size<=24)break;if(used.has(url))continue;if(url.startsWith('blob:'))URL.revokeObjectURL(url);logos.delete(source);logoValues.delete(source)}},0)}
async function modelLogo(url){if(logos.has(url))return logos.get(url);const task=(async()=>{try{const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.origin===new URL(API_BASE).origin||logoOriginsFailed.has(u.origin))return url;const b=await blob('logo',u.href,()=>fetch(u.href,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)}),{ttl:7*86400000,max:1024*1024,types:['image/']});return URL.createObjectURL(b)}catch{try{logoOriginsFailed.add(new URL(url).origin)}catch{}return url}})();logos.set(url,task);task.then(value=>{logoValues.set(url,value);trimLogos()});return task}
function paintLogos(root=document){trimLogos();root.querySelectorAll('img[data-model-icon]:not([data-icon-loaded])').forEach(img=>{img.dataset.iconLoaded='1';const source=img.dataset.modelIcon;modelLogo(source).then(url=>{if(img.isConnected&&img.dataset.modelIcon===source)img.src=url})})}
let scanQueued=false;new MutationObserver(()=>{if(!scanQueued){scanQueued=true;queueMicrotask(()=>{scanQueued=false;paintLogos()})}}).observe(document.documentElement,{childList:true,subtree:true});
window.GolkaCache={version,authorize,blob,clearMedia,prefs,paintLogos};
})();"""

BETA_OVERRIDE_JS = r"""
/* Telegram grouped-row styling for Automation (Scripts & Captcha) and demo-mode guard */
function betaButtons(){
  if(!manager())return '';
  const items=[];
  if(state.data.group.paid){
    items.push(`<button class="row" data-beta="scripts">${badge('code','orange')}<span class="row-body"><strong>Скрипты <span class="tg-pill-badge">Бета</span></strong><small>Триггеры, действия и вставки</small></span>${chev()}</button>`);
  }
  items.push(`<button class="row" data-beta="captcha-settings">${badge('shield','sky')}<span class="row-body"><strong>Капча</strong><small>Проверка новых участников</small></span>${chev()}</button>`);
  return items.join('');
}
async function betaScripts(){
  if(!manager())return;
  sheet('Скрипты · Бета','<div class="loading"><div class="loader"></div></div>');
  try{
    const d=await request('/groups/'+state.group+'/scripts');
    betaState.catalog=d;
    sheet('Скрипты · Бета',`<p class="caption">Один триггер запускает цепочку действий. До 20 скриптов и 10 действий в каждом. Не более 10 отправок в минуту на группу.</p><div class="dialog-actions"><button class="btn primary" data-beta="new">Создать скрипт</button><button class="btn secondary" data-beta="channel">${d.channel?'Канал подключён':'Подключить канал'}</button></div>${d.scripts.length?`<div class="tg-section-title">Ваши скрипты</div><div class="card tg-group">${d.scripts.map(s=>`<button class="row" data-beta="edit" data-id="${s.id}"><span class="row-body"><strong>${esc(s.name)}</strong><small>${s.enabled?'Включён':'Выключен'} · ${esc(betaTriggers[s.trigger.type])}${s.last_error?'<br>'+esc(s.last_error):''}</small></span>${chev()}</button>`).join('')}</div>`:`<div class="card">${empty('Скриптов пока нет. Соберите первый из блоков.','settings')}</div>`}${d.runs.length?`<div class="tg-section-title">Последние запуски</div><div class="card tg-group">${d.runs.slice(0,8).map(r=>`<div class="row"><div class="row-body"><strong>${esc(r.name)}</strong><small>${esc({done:'Выполнен',pending:'В очереди',sending:'Отправляется',failed:'Ошибка',uncertain:'Нет подтверждения доставки',cancelled:'Отменён'}[r.state]||r.state)} · ${fmtDate(r.created)}${r.error?'<br>'+esc(r.error):''}</small></div></div>`).join('')}</div>`:''}`);
  }catch(e){sheet('Скрипты',empty(e.message))}
}
async function initBeta(){
  if(!state.demo){
    const start=tg?.initDataUnsafe?.start_param||_tgParam(auth,'start_param')||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';
    if(/^(?:rewards|gtbucks|free_ad|dm_settings|themes|proofs|payouts|prem_ad_[A-Za-z0-9_-]{6,64})$/.test(String(start).trim())){return init();}
    const match=String(start).match(/^cp_([0-9]{1,16})$/);
    if(match){if(!auth){showError('Откройте капчу через Telegram.');return}return openCaptcha('-'+match[1])}
    if(auth){try{const pending=await request('/captcha',{timeoutMs:4500});if(pending.length)return openCaptcha(pending[0].chat)}catch{}}
  }
  return init();
}
"""

DEMO_CATALOG_OVERRIDE_JS = r"""
/* Rich interactive sample catalog when previewing with ?demo=1 */
const TG_DEMO_CATALOG = {
  owner: false,
  locked: false,
  server_now: Date.now()/1000,
  recommended_picks: ['flash', 'catalog:102'],
  auto_source: 'catalog:100',
  recommended_models: [
    {source:'catalog:100', name:'Auto', company:'openrouter', is_auto:true},
    {source:'flash', name:'DeepSeek Flash', company:'deepseek', requires_pro:false},
    {source:'catalog:102', name:'Claude 3.7 Sonnet', company:'anthropic', requires_pro:true}
  ],
  models: [
    {id:100, source:'catalog:100', model_id:'openrouter/auto', name:'Auto', company:'openrouter', is_auto:true, recommended:true, image_generation:false, input_modalities:['text'], output_modalities:['text'], version:1},
    {id:101, source:'catalog:101', model_id:'deepseek/deepseek-chat-v3', name:'DeepSeek V3', company:'deepseek', tier:'standard', recommended:false, new:false, image_generation:false, cost:1, quality:4, speed:5, latency:0.42, throughput:92, input_modalities:['text'], output_modalities:['text'], version:1},
    {id:102, source:'catalog:102', model_id:'anthropic/claude-3.7-sonnet', name:'Claude 3.7 Sonnet', company:'anthropic', tier:'pro', requires_pro:true, recommended:true, new:true, image_generation:false, cost:4, quality:5, speed:4, latency:0.85, throughput:64, input_modalities:['text','image','audio','video','file'], output_modalities:['text'], version:1},
    {id:103, source:'catalog:103', model_id:'openai/gpt-4o', name:'GPT-4o', company:'openai', tier:'pro', requires_pro:true, recommended:false, new:false, image_generation:false, cost:4, quality:5, speed:4, latency:0.74, throughput:78, input_modalities:['text','image'], output_modalities:['text'], version:1},
    {id:104, source:'catalog:104', model_id:'black-forest-labs/flux-3-image-klein', name:'FLUX 3 Image Klein', company:'black-forest-labs', tier:'pro', requires_pro:true, recommended:true, new:true, image_generation:true, cost:2, quality:5, speed:5, input_modalities:['text','image'], output_modalities:['image'], version:1},
    {id:105, source:'catalog:105', model_id:'openai/gpt-image-1', name:'GPT Image', company:'openai', tier:'max', requires_max:true, recommended:false, new:false, image_generation:true, cost:5, quality:5, speed:3, input_modalities:['text'], output_modalities:['image'], version:1}
  ]
};
const _origOpenCatalog = openCatalog;
openCatalog = async function(mode='chat', taskId=null){
  if(aiHidden())return;
  if(!state.demo)return _origOpenCatalog(mode, taskId);
  catalogMode=mode;catalogTaskId=taskId;
  if(mode==='image')catalogFilters.section='image';
  if(mode==='task')catalogFilters.section='chat';
  const session=++catalogSession;clearInterval(catalogTimer);
  sheet('Каталог моделей','<div class="loading"><div class="loader"></div></div>');
  const cat={...TG_DEMO_CATALOG, server_now:Date.now()/1000};
  state.data.ai.catalog=cat;
  paintCatalog(cat, mode, taskId, session);
};
"""

BANNER_OVERRIDE_JS = r"""
/* Telegram OLED Dark studio redesign for Banner Catalog & Banner Editor. Preserves 100% of banners.js features and handlers. */
function makeDemoBanner(kind='group', target=-1001){
  return {
    kind,
    target,
    revision: 1,
    state: 'draft',
    enabled: true,
    reason: '',
    remaining_impressions: kind==='ad' ? 2400 : null,
    license: {active: true, free: kind==='group', until: Date.now()/1000 + 25*86400},
    draft: {
      background: 'linear-gradient(135deg,#0d5bd9,#6b3df2)',
      elements: [
        {id:'e_demo_title', kind:'text', text:'**Сообщество GolkaGTB**\nПравила, новости и события', x:7, y:22, w:68, h:56, rotation:0, fontSize:42, font:'sans', color:'#ffffff', align:'left'}
      ]
    }
  };
}

const _origBannerCatalog = bannerCatalog;
const _origOpenBanner = openBanner;
const _origBannerAction = bannerAction;

bannerCatalog = async function(){
  if(state.demo){
    sheet('Баннеры',`<p class="caption">Формат 21:9. Фото, видео, GIF и текст на своих местах. Размещение — доплата 2 ⭐ на месяц без автосписания. Рекламные показы оплачиваются отдельно; один показ баннера списывает один показ из общего остатка.</p><div class="tg-section-title">Баннеры в приложении</div>${state.group&&manager()&&state.data.group.paid?`<div class="banner-list-card"><strong>Собственный баннер группы</strong><p class="caption">Только ${esc(state.data.group.title)}: панель и капча. Рекламные показы не списываются.</p><button class="btn primary wide" data-banner-action="open" data-kind="group" data-target="${esc(state.group)}">Открыть редактор группы</button></div>`:''}<div class="banner-list-card"><strong>Объявление #1</strong><p class="caption">Баннер показывается в бесплатных группах без ожидания рассылки. Один показ расходует один купленный рекламный показ; 2 ⭐/месяц — доплата.</p><button class="btn secondary wide" data-banner-action="open" data-kind="ad" data-target="1">Настроить баннер</button></div><button class="btn secondary wide" data-action="bot" data-arg="ads">Объявления и рассылки</button>`);
    return;
  }
  sheet('Баннеры','<div class="loading"><div class="loader"></div></div>');
  try{
    const data=await request('/banners');
    sheet('Баннеры',`<p class="caption">Формат 21:9. Фото, видео, GIF и текст на своих местах. Размещение — доплата 2 ⭐ на месяц без автосписания. Рекламные показы оплачиваются отдельно; один показ баннера списывает один показ из общего остатка.${data.owner?' Для владельца бота — бесплатно.':''}</p>${state.group&&manager()&&state.data.group.paid?`<div class="banner-list-card"><strong>Собственный баннер группы</strong><p class="caption">Только ${esc(state.data.group.title)}: панель и капча. Рекламные показы не списываются.</p><button class="btn primary wide" data-banner-action="open" data-kind="group" data-target="${esc(state.group)}">Открыть редактор группы</button></div>`:''}${data.ads.map(a=>`<div class="banner-list-card"><strong>Объявление #${a.id}</strong><p class="caption">Баннер показывается в бесплатных группах без ожидания рассылки. Один показ расходует один купленный рекламный показ; 2 ⭐/месяц — доплата.</p><button class="btn secondary wide" data-banner-action="open" data-kind="ad" data-target="${a.id}">Настроить баннер</button></div>`).join('')}${!data.ads.length?'<p class="caption">Для рекламного баннера сначала создайте объявление в рекламном кабинете.</p>':''}${data.review.length?`<div class="tg-section-title">Ждут проверки</div><div class="card tg-group">${data.review.map(r=>`<button class="row" data-banner-action="open" data-kind="${r.kind}" data-target="${r.target}"><span class="row-body"><strong>Баннер рекламы #${r.target}</strong></span>${chev()}</button>`).join('')}</div>`:''}<button class="btn secondary wide" data-action="bot" data-arg="ads">Объявления и рассылки</button>`);
  }catch(e){sheet('Баннеры',empty(e.message))}
};

openBanner = async function(kind,target){
  if(state.demo){
    const d=makeDemoBanner(kind,target);
    bannerState.editor=d;
    bannerState.selected=d.draft.elements[0]?.id||null;
    bannerState.undo=[];bannerState.redo=[];bannerState.dirty=false;
    bannerEditor();
    return;
  }
  return _origOpenBanner(kind,target);
};

bannerAction = async function(action,button){
  if(state.demo&&['save','publish','toggle','pay','cleanup','send-editor','approve','reject'].includes(action)){
    const d=bannerState.editor;
    if(!d)return;
    if(action==='save'){bannerState.dirty=false;toast('Демо: черновик сохранён');bannerEditor();return}
    if(action==='publish'){bannerState.dirty=false;d.state=d.kind==='ad'?'pending':'approved';toast(d.state==='pending'?'Демо: отправлено на одобрение':'Демо: баннер опубликован');bannerEditor();return}
    if(action==='toggle'){d.enabled=!d.enabled;toast(d.enabled?'Показ включён':'Показ выключен');bannerEditor();return}
    toast('Демо: действие доступно после открытия через Telegram.');
    return;
  }
  return _origBannerAction(action,button);
};

finishBannerBoot = async function(){
  try{
    if(auth){
      const paths=['/me/avatar',...(state.group?['/groups/'+state.group+'/avatar']:[])];
      await Promise.allSettled(paths.map(imageAsset));
      await Promise.allSettled([...document.querySelectorAll('[data-avatar]')].map(paintAvatar));
    }
  }finally{
    const boot=document.getElementById('app-boot');
    if(boot){
      if(isReducedMotion()){boot.remove()}
      else{boot.classList.add('is-hiding');setTimeout(()=>boot.remove(),260)}
    }
  }
};

bannerBackgroundControls = function(value){
  const b=bannerBackgroundParts(value),gradient=b.type==='gradient';
  return `<div class="banner-bg-controls" id="banner-bg-controls"><div class="banner-bg-heading"><strong>Фон баннера</strong><select id="banner-bg-type" aria-label="Тип фона"><option value="solid" ${gradient?'':'selected'}>Один цвет</option><option value="gradient" ${gradient?'selected':''}>Градиент</option></select></div><div class="banner-bg-colors"><label><span>${gradient?'Первый цвет':'Цвет фона'}</span><input type="color" id="banner-bg-first" value="${esc(b.first)}" aria-label="Первый цвет фона"></label><label ${gradient?'':'hidden'}><span>Второй цвет</span><input type="color" id="banner-bg-second" value="${esc(b.second)}" aria-label="Второй цвет фона"></label><button type="button" data-banner-action="bg-swap" ${gradient?'':'hidden'} aria-label="Поменять цвета местами" title="Поменять цвета">⇄</button></div><div class="banner-bg-angle" ${gradient?'':'hidden'}><label for="banner-bg-angle">Направление градиента</label><div><input type="range" id="banner-bg-range" min="0" max="360" step="1" value="${b.angle}" aria-label="Угол градиента"><input type="number" id="banner-bg-angle" min="0" max="360" step="1" value="${b.angle}" aria-label="Угол в градусах"><span>°</span></div><small>0° — вверх · 90° — вправо · 180° — вниз · 270° — влево</small></div></div>`;
};

bannerEditor = function(){
  const d=bannerState.editor;
  if(!d)return;
  if(!d.license.active){
    sheet('Баннер в мини-приложении',`<div class="banner-license"><div class="banner-license-badge">2 ⭐ / мес</div><h3>Месяц размещения</h3><p class="caption">Фото, видео или GIF, текст с форматированием и свободное расположение элементов. Формат 21:9.</p><p class="caption">${d.kind==='ad'?'2 ⭐ — доплата за месяц размещения. Каждый показ баннера расходует один показ из общего рекламного остатка.':'Собственный баннер на страницах этой группы и под её капчей.'} Без автосписания.</p><button class="btn primary wide" data-banner-action="pay">Оплатить 2 ⭐</button></div>`);
    return;
  }
  const labels={draft:'Черновик',pending:'На проверке',approved:'Одобрен',rejected:'Отклонён'};
  const st=d.state||'draft';
  sheet('Баннер 21:9',`
    <div class="banner-editor-top">
      <button class="btn secondary" data-banner-action="text">+ Текст</button>
      <button class="btn secondary" data-banner-action="media">+ Медиа</button>
      <input id="banner-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" hidden>
      <div class="banner-history-btns">
        <button class="btn secondary" aria-label="Отменить изменение" data-banner-action="undo" ${bannerState.undo.length?'':'disabled'}>↶</button>
        <button class="btn secondary" aria-label="Вернуть изменение" data-banner-action="redo" ${bannerState.redo.length?'':'disabled'}>↷</button>
      </div>
      <span class="banner-edit-status is-${esc(st)}">${labels[st]||'Черновик'}</span>
    </div>
    <div class="banner-stage-wrap">
      <div id="banner-work" class="banner-work">
        <div class="banner-scene" style="background:${esc(d.draft.background)}">${bannerNodes(d.draft,true)}</div>
        ${d.draft.elements.length?'':'<div class="banner-empty-canvas">Добавьте текст или медиа.<br>Перемещайте элементы пальцем.</div>'}
        <div id="banner-selection" class="banner-selection" hidden>
          <button class="banner-handle" data-banner-handle="resize" aria-label="Изменить размер"></button>
          <button class="banner-handle rotate" data-banner-handle="rotate" aria-label="Повернуть"></button>
        </div>
      </div>
    </div>
    <div class="banner-layers-head">
      <span class="tg-section-title">Слои</span>
      <span class="banner-layers-count">${d.draft.elements.length} / 12</span>
    </div>
    <div id="banner-layers" class="banner-layers"></div>
    <div class="banner-tools">
      <button type="button" data-banner-action="duplicate">Копия</button>
      <button type="button" data-banner-action="front">Вперёд</button>
      <button type="button" data-banner-action="back">Назад</button>
      <button type="button" class="danger" data-banner-action="delete">Удалить</button>
    </div>
    <div id="banner-properties"></div>
    ${bannerBackgroundControls(d.draft.background)}
    ${d.reason?`<p class="banner-error">${esc(d.reason)}</p>`:''}
    ${d.remaining_impressions!=null?`<p class="banner-hint">Осталось рекламных показов: <b>${money(d.remaining_impressions)}</b>. Один показ баннера = один рекламный показ.${d.remaining_impressions===0?' Купите показы в /adpanel; месячная доплата их не добавляет.':''}</p>`:''}
    <p class="banner-hint">Перетащите элемент на превью. Нижняя точка меняет размер, верхняя — поворот. JPG, PNG, WebP, GIF и MP4 — до 6 МБ.</p>
    <p class="banner-preview-caption">${d.license.free?'Размещение бесплатно':`Оплачено до ${fmtDate(d.license.until)}`} · ${d.enabled?'Показ включён':'Показ выключен'}</p>
    <p id="banner-error" class="banner-error" role="alert"></p>
    ${state.user?.id===6496113132&&d.state==='pending'?`<div class="card banner-review-card"><label class="field-label" for="banner-reject-reason" style="margin-top:0">Причина отказа</label><textarea id="banner-reject-reason" maxlength="1000" placeholder="Опишите, что нужно поправить"></textarea><div class="dialog-actions"><button class="btn primary" data-banner-action="approve">Одобрить баннер</button><button class="btn danger" data-banner-action="reject">Отклонить</button></div></div>`:''}
    <div class="tg-section-title">Управление показом</div>
    <div class="card tg-group has-icons">
      <button type="button" class="row" data-banner-action="toggle">${leadIcon('settings',true)}<span class="row-body"><strong>${d.enabled?'Выключить показ':'Включить показ'}</strong><small>${d.enabled?'Сейчас баннер отображается пользователям':'Сейчас показ приостановлен'}</small></span><span class="row-value-blue">${d.enabled?'Вкл':'Выкл'}</span></button>
      ${d.license.free?'':`<button type="button" class="row" data-banner-action="pay">${leadIcon('sparkle',true)}<span class="row-body"><strong>Продлить · 2 ⭐</strong><small>Ещё на 30 дней без автосписания</small></span>${chev()}</button>`}
      <button type="button" class="row" data-banner-action="send-editor">${leadIcon('transfer',true)}<span class="row-body"><strong>Ссылка в боте</strong><small>Отправить кнопку редактора в ЛС</small></span>${chev()}</button>
      <button type="button" class="row" data-banner-action="cleanup">${leadIcon('trash',false)}<span class="row-body"><strong>Очистить лишние файлы</strong><small>Удалить неиспользуемые медиа</small></span>${chev()}</button>
    </div>
    <div class="banner-editor-bottom">
      <button class="btn secondary" data-banner-action="save">Сохранить</button>
      <button class="btn primary" data-banner-action="publish">${d.kind==='ad'&&state.user?.id!==6496113132?'На одобрение':'Опубликовать'}</button>
    </div>
  `);
  document.getElementById('dialog').classList.add('banner-editor-dialog');
  const work=document.getElementById('banner-work');
  bannerScale(work);
  bannerResize.observe(work);
  bannerHydrateMedia(work,bannerPath());
  bannerProperties();
  bannerSelection();
};

bannerProperties = function(){
  const d=bannerState.editor,e=bannerSelected();
  const layers=document.getElementById('banner-layers');
  if(layers){
    layers.innerHTML=d.draft.elements.length
      ?d.draft.elements.map((v,i)=>`<button type="button" class="banner-layer" data-banner-action="select" data-id="${esc(v.id)}" aria-pressed="${v.id===bannerState.selected}">${i+1}. ${esc(v.kind==='text'?(v.text.replace(/\s+/g,' ').slice(0,18)||'Текст'):{image:'Фото',video:'Видео',gif:'GIF'}[v.kind])}</button>`).join('')
      :'<span class="caption" style="padding:4px 2px">Пока нет слоёв — добавьте текст или медиа сверху</span>';
  }
  const box=document.getElementById('banner-properties');
  if(!box)return;
  if(!e){
    box.innerHTML='<div class="banner-empty-prop">Выберите слой выше или нажмите на элемент на баннере, чтобы изменить его параметры.</div>';
    return;
  }
  const typeLabel=e.kind==='text'?'Свойства текста':{image:'Свойства фото',video:'Свойства видео',gif:'Свойства GIF'}[e.kind]||'Свойства слоя';
  const numField=([key,title,min,max])=>`<label>${title}<input type="number" data-banner-prop="${key}" value="${Number(e[key]).toFixed(1)}" min="${min}" max="${max}" step="1"></label>`;
  const transformHtml=[['x','X, %',-100,100],['y','Y, %',-100,100],['rotation','Поворот, °',-180,180],['w','Ширина, %',2,200],['h','Высота, %',2,200]].map(numField).join('');
  box.innerHTML=`
    <div class="banner-properties">
      <div class="banner-prop-head"><strong>${typeLabel}</strong></div>
      ${e.kind==='text'?`
        <label class="field-label" for="banner-text" style="margin-top:6px">Текст</label>
        <textarea id="banner-text" maxlength="2000">${esc(e.text)}</textarea>
        <p class="banner-md-hints"><code>**жирный**</code> <code>*курсив*</code> <code>__подчёрк.__</code> <code>~~зачёрк.~~</code> <code>\`код\`</code> <code>[ссылка](https://…)</code></p>
        <div class="banner-property-grid">
          <label>Шрифт<select data-banner-prop="font">${Object.entries(BANNER_FONTS).map(([key,f])=>`<option value="${key}" ${key===(e.font||'system')?'selected':''}>${f.label}</option>`).join('')}</select></label>
          ${numField(['fontSize','Размер текста',12,140])}
          ${e.font==='uploaded'?`<div class="banner-font-upload"><span>${esc(e.fontName||'Свой шрифт')}</span><button type="button" class="btn secondary" data-banner-action="font-upload">${e.fontMedia?'Заменить файл':'Загрузить шрифт'}</button><input type="file" id="banner-font-file" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" hidden><small>TTF, OTF, WOFF или WOFF2 — до 2 МБ.</small></div>`:''}
          ${e.font==='custom'?`<label class="banner-font-url">Ссылка на шрифт<input type="url" data-banner-prop="fontUrl" value="${esc(e.fontUrl||'')}" placeholder="https://…/font.woff2" maxlength="2048"><small>Прямой файл WOFF2, WOFF, TTF или OTF, до 2 МБ. Сайт должен разрешать загрузку шрифта.</small></label>`:''}
          <label>Цвет<input type="color" data-banner-prop="color" value="${esc(e.color)}"></label>
          <label>Выравнивание<select data-banner-prop="align">${[['left','Слева'],['center','По центру'],['right','Справа']].map(([v,t])=>`<option value="${v}" ${e.align===v?'selected':''}>${t}</option>`).join('')}</select></label>
        </div>
      `:`
        <div class="banner-property-grid" style="grid-template-columns:1fr">
          <label>Масштабирование<select data-banner-prop="fit"><option value="contain" ${e.fit==='contain'?'selected':''}>Вместить</option><option value="cover" ${e.fit==='cover'?'selected':''}>Заполнить</option></select></label>
        </div>
      `}
      <div class="banner-sub-label">Позиция и размер</div>
      <div class="banner-property-grid banner-transform-grid">${transformHtml}</div>
    </div>
  `;
};
"""

POWER_AND_LAG_JS = r"""
/* Power-saving mode, UI design switcher, and <20 FPS auto-prompt */
let lagPromptDismissedSession=false;
let lagPromptOpen=false;
let fpsRaf=0;
let fpsGraceTimer=null;

function isPowerSaveOn(){
  if(document.documentElement.classList.contains('tg-power-save'))return true;
  try{return localStorage.getItem('golka.powerSave')==='1'}catch{return false}
}
function isReducedMotion(){
  return isPowerSaveOn()||Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}
function isLagPromptNever(){
  try{return localStorage.getItem('golka.lagPromptNever')==='1'}catch{return false}
}
function closeLagPrompt(){
  const d=document.getElementById('tg-lag-prompt');
  if(d?.open)d.close();
  lagPromptOpen=false;
}
function setPowerSave(enabled,silent=false){
  const on=Boolean(enabled);
  document.documentElement.classList.toggle('tg-power-save',on);
  try{localStorage.setItem('golka.powerSave',on?'1':'0')}catch{}
  const hero=document.getElementById('tg-wallet-hero');
  if(on&&hero){hero.style.removeProperty('--rx');hero.style.removeProperty('--ry');hero.style.removeProperty('--mx');hero.style.removeProperty('--my')}
  document.querySelectorAll('[data-ui-pref="power-save"]').forEach(b=>b.setAttribute('aria-checked',String(on)));
  if(on){
    stopFpsMonitor();
    closeLagPrompt();
  }else{
    scheduleFpsMonitor(1500);
  }
  if(!silent)toast(on?'Режим энергосбережения включён':'Режим энергосбережения выключен');
}
function switchToLegacy(){
  try{localStorage.setItem('golka.uiDesign','legacy')}catch{}
  const u=new URL('legacy.html',location.href);
  u.search=location.search;
  u.hash=location.hash;
  const sp=new URLSearchParams(u.search);
  if(sp.get('design')==='tg'){sp.delete('design');u.search=sp.toString()?'?'+sp.toString():''}
  location.replace(u.href);
}
function showLagPrompt(){
  if(isPowerSaveOn()||lagPromptDismissedSession||isLagPromptNever()||lagPromptOpen||window._golkaAdShowing)return;
  const d=document.getElementById('tg-lag-prompt');
  if(!d)return;
  stopFpsMonitor();
  lagPromptOpen=true;
  if(!d.open)d.showModal();
}
function stopFpsMonitor(){
  if(fpsGraceTimer){clearTimeout(fpsGraceTimer);fpsGraceTimer=null}
  if(fpsRaf){cancelAnimationFrame(fpsRaf);fpsRaf=0}
}
function startFpsMonitor(){
  if(fpsRaf||isPowerSaveOn()||lagPromptDismissedSession||isLagPromptNever()||lagPromptOpen||document.hidden)return;
  let winStart=performance.now();
  let lastFrame=winStart;
  let frames=0;
  let lowStreak=0;
  const tick=now=>{
    fpsRaf=0;
    if(isPowerSaveOn()||lagPromptDismissedSession||isLagPromptNever()||lagPromptOpen||document.hidden)return;
    const dt=now-lastFrame;
    lastFrame=now;
    if(dt>1000){
      winStart=now;
      frames=0;
      lowStreak=0;
    }else{
      frames++;
      const elapsed=now-winStart;
      if(elapsed>=1000){
        const fps=(frames*1000)/elapsed;
        if(fps<20){
          lowStreak++;
          if(lowStreak>=2){
            showLagPrompt();
            return;
          }
        }else{
          lowStreak=0;
        }
        winStart=now;
        frames=0;
      }
    }
    fpsRaf=requestAnimationFrame(tick);
  };
  fpsRaf=requestAnimationFrame(tick);
}
function scheduleFpsMonitor(delay=2500){
  stopFpsMonitor();
  if(isPowerSaveOn()||lagPromptDismissedSession||isLagPromptNever()||lagPromptOpen||document.hidden)return;
  fpsGraceTimer=setTimeout(()=>{fpsGraceTimer=null;startFpsMonitor()},delay);
}
window.__tgShowLagPrompt=showLagPrompt;

document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopFpsMonitor()}
  else{scheduleFpsMonitor(1000)}
});
document.addEventListener('click',e=>{
  const pref=e.target.closest('[data-ui-pref]');
  if(pref&&!pref.disabled){
    e.stopImmediatePropagation();
    const kind=pref.dataset.uiPref;
    if(kind==='power-save'){setPowerSave(pref.getAttribute('aria-checked')!=='true')}
    else if(kind==='legacy-design'){switchToLegacy()}
    return;
  }
  const lb=e.target.closest('[data-lag-action]');
  if(!lb)return;
  const act=lb.dataset.lagAction;
  if(act==='disable'){
    setPowerSave(true);
  }else if(act==='keep'){
    lagPromptDismissedSession=true;
    closeLagPrompt();
    toast('Анимации оставлены до закрытия приложения');
  }else if(act==='never'){
    lagPromptDismissedSession=true;
    try{localStorage.setItem('golka.lagPromptNever','1')}catch{}
    closeLagPrompt();
    toast('Окно больше не будет показываться');
  }
},true);
document.getElementById('tg-lag-prompt')?.addEventListener('cancel',e=>{
  e.preventDefault();
  lagPromptDismissedSession=true;
  closeLagPrompt();
});
scheduleFpsMonitor(2500);
if(new URLSearchParams(location.search).get('testlag')==='1'){
  setTimeout(()=>{showLagPrompt()},600);
}
"""


def slice_between(text: str, start_marker: str, end_marker: str) -> str:
    i = text.find(start_marker)
    if i == -1:
        raise RuntimeError(f"Start marker not found: {start_marker!r}")
    j = text.find(end_marker, i)
    if j == -1:
        raise RuntimeError(f"End marker not found: {end_marker!r}")
    return text[i:j]


def extract_base_scripts():
    src_path = ROOT / "legacy.html"
    if not src_path.is_file():
        src_path = ROOT / "index.html"
    src = src_path.read_text(encoding="utf-8")
    scripts = re.findall(r"<script>(.*?)</script>", src, re.S)
    sc_main = next((s for s in scripts if "function aiHidden()" in s), None)
    sc_tasks = next((s for s in scripts if "let catalogTaskDraft=null;" in s), None)
    if not sc_main or not sc_tasks:
        raise RuntimeError("Could not locate main/tasks inline scripts in source HTML")
    return sc_main, sc_tasks


def build_shared_scripts():
    sc_main, sc_tasks = extract_base_scripts()

    s_helpers_top = slice_between(sc_main, "'use strict';", "const state=") if "const isDemoQuery=" not in sc_main else slice_between(sc_main, "'use strict';", "const isDemoQuery=")
    s_esc_to_heading = slice_between(sc_main, "const esc=", "const heading=")
    s_core_io = slice_between(sc_main, "function aiHidden()", "function status()")
    old_sheet_open = "document.getElementById('dialog-title').textContent=title;body.innerHTML=html;"
    assert old_sheet_open in s_core_io, "old_sheet_open not found"
    s_core_io = s_core_io.replace(
        old_sheet_open,
        "d.classList.remove('is-closing');document.getElementById('dialog-title').textContent=title;body.innerHTML=html;",
        1,
    )
    old_close_dialog = "function closeDialog(){sheetEpoch++;state.panel=null;sheetHistory=[];sheetPage=null;document.body.classList.remove('sheet-open');document.getElementById('dialog').close();if(state.history.length)tg?.BackButton?.show();else tg?.BackButton?.hide()}"
    new_close_dialog = "function closeDialog(){const myEpoch=++sheetEpoch;state.panel=null;sheetHistory=[];sheetPage=null;document.body.classList.remove('sheet-open');const d=document.getElementById('dialog');if(d.open&&!isReducedMotion()){d.classList.add('is-closing');setTimeout(()=>{if(sheetEpoch===myEpoch){d.classList.remove('is-closing');if(d.open)d.close()}},175)}else{d.classList.remove('is-closing');if(d.open)d.close()}if(state.history.length)tg?.BackButton?.show();else tg?.BackButton?.hide()}"
    assert old_close_dialog in s_core_io, "old_close_dialog not found"
    s_core_io = s_core_io.replace(old_close_dialog, new_close_dialog, 1)

    s_load_to_action = slice_between(sc_main, "function showError(message)", "let historyBusy=false;")
    s_paneltext_to_draw = slice_between(sc_main, "function panelText(text,entities=[])", "async function openGuide(category)")
    for cancel_btn in (
        '<button type="button" class="topup-cancel" data-action="close-dialog">Отмена</button>',
        '<button class="topup-cancel" type="button" data-action="close-dialog">Отмена</button>',
    ):
        assert cancel_btn in s_paneltext_to_draw, f"Cancel button not found: {cancel_btn}"
        s_paneltext_to_draw = s_paneltext_to_draw.replace(cancel_btn, "")
    s_guide_to_drawpanel = slice_between(sc_main, "function panelIntro(p)", "function drawPanel(p)")
    s_panel_to_demo = slice_between(sc_main, "async function openPanel(section)", "function makeDemo(id)")
    s_tasks_handlers = sc_tasks[sc_tasks.find("let catalogTaskDraft=null;"):]

    state_def = (
        "const isDemoQuery=new URLSearchParams(location.search).get('demo')==='1';"
        "const state={demo:!auth||isDemoQuery,user:null,groups:[],group:null,data:null,view:'home',history:[],bot:FALLBACK_BOT,loading:false,mapURL:null,currency:'coins',walletHistory:{},panel:null};"
        "const main=document.getElementById('main');"
    )

    old_groups_action = (
        "if(name==='groups'){sheet('Ваши группы','<input class=\"filter\" id=\"group-search\" type=\"search\" placeholder=\"Найти группу\" aria-label=\"Найти группу\"><div id=\"group-list\">'+state.groups.map(g=>`<button class=\"row\" data-select-group=\"${esc(g.id)}\" data-title=\"${esc(g.title.toLocaleLowerCase())}\"><span class=\"group-avatar\" data-avatar=\"/groups/${esc(g.id)}/avatar\" data-fallback=\"${esc(Array.from(g.title)[0])}\">${esc(Array.from(g.title)[0])}</span><span class=\"row-body\"><strong>${esc(g.title)}</strong><small>${esc(tier(g))} · ${esc(role(g.role))}</small></span>${g.id===state.group?'<span style=\"color:var(--cyan)\">✓</span>':'<span>›</span>'}</button>`).join('')+'</div>');hydrateAvatars();return}"
    )
    new_groups_action = (
        "if(name==='groups'){sheet('Ваши группы','<div class=\"tg-search-wrap\">'+icon('search')+'<input class=\"filter\" id=\"group-search\" type=\"search\" placeholder=\"Найти группу\" aria-label=\"Найти группу\"></div><div id=\"group-list\" class=\"card tg-group has-badges\">'+state.groups.map(g=>`<button class=\"row\" data-select-group=\"${esc(g.id)}\" data-title=\"${esc(g.title.toLocaleLowerCase())}\"><span class=\"group-avatar\" data-avatar=\"/groups/${esc(g.id)}/avatar\" data-fallback=\"${esc(Array.from(g.title)[0])}\">${esc(Array.from(g.title)[0])}</span><span class=\"row-body\"><strong>${esc(g.title)}</strong><small>${esc(tier(g))} · ${esc(role(g.role))}</small></span>${g.id===state.group?checkCircle():chev()}</button>`).join('')+'</div>');hydrateAvatars();return}"
    )
    assert old_groups_action in s_load_to_action, "old_groups_action not found"
    s_load_to_action = s_load_to_action.replace(old_groups_action, new_groups_action, 1)

    s_load_to_action = s_load_to_action.replace(
        "if(name==='navigate')return navigate(arg);",
        "if(name==='nav-back'){if(state.history.length){navDir='back';state.view=state.history.pop();render()}return}if(name==='navigate')return navigate(arg);",
        1,
    ).replace(
        "if(name==='refresh'){",
        "if(name==='refresh'){const rb=document.querySelector('[data-action=\"refresh\"]');if(rb&&!isReducedMotion()){rb.classList.remove('is-spinning');void rb.offsetWidth;rb.classList.add('is-spinning');setTimeout(()=>rb.classList.remove('is-spinning'),700)}",
        1,
    )

    s_panel_to_demo = s_panel_to_demo.replace(
        "e.target.closest('.wallet-carousel')",
        "(e.target.closest('.tg-ton-card')||e.target.closest('.tg-balance-hero')||e.target.closest('.wallet-carousel'))",
    ) + r"""
document.addEventListener('pointermove',e=>{const c=e.target.closest?.('.tg-ton-card');if(!c||isReducedMotion())return;const r=c.getBoundingClientRect();const px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;const x=px-0.5,y=py-0.5;c.style.setProperty('--ry',(x*8).toFixed(2)+'deg');c.style.setProperty('--rx',(-y*8).toFixed(2)+'deg');c.style.setProperty('--mx',(px*100).toFixed(1)+'%');c.style.setProperty('--my',(py*100).toFixed(1)+'%')});
document.addEventListener('pointerout',e=>{const c=e.target.closest?.('.tg-ton-card');if(c&&!c.contains(e.relatedTarget)){c.style.removeProperty('--rx');c.style.removeProperty('--ry');c.style.removeProperty('--mx');c.style.removeProperty('--my')}});
document.addEventListener('keydown',e=>{const c=e.target.closest?.('.tg-ton-card');if(!c)return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();selectCurrency(e.key==='ArrowRight'?'energy':'coins')}});
"""

    tg_ui_js = r"""
const chev=()=>`<svg class="tg-chev" aria-hidden="true"><use href="#i-chev-r"/></svg>`;
const checkCircle=()=>`<span class="tg-check-circle" aria-hidden="true">${icon('check')}</span>`;
const boltInline=()=>`<svg class="tg-bolt-inline" aria-hidden="true"><use href="#i-bolt-sm"/></svg>`;
const badge=(n,c)=>`<span class="tg-badge tg-c-${esc(c)}">${icon(n)}</span>`;
const leadIcon=(n,blue=false)=>`<span class="tg-lead-icon${blue?' blue':''}">${icon(n)}</span>`;
const heading=(title,i)=>{
  const showInlineBack=state.history.length>0&&!(tg?.initData||auth);
  return `<div class="page-title">${showInlineBack?`<button type="button" class="inline-back-btn" data-action="nav-back" aria-label="Назад">${icon('back')}</button>`:''}<h2>${esc(title)}</h2></div>`;
};
const empty=(text,i='chat')=>`<div class="empty">${icon(i)}<div>${esc(text)}</div></div>`;
const btn=(label,action,arg='',kind='')=>`<button class="btn ${kind}" data-action="${esc(action)}" data-arg="${esc(arg)}">${esc(label)}</button>`;
"""

    def make_tg_views_js(is_preview: bool) -> str:
        demo_footer = (
            "${state.demo?'<br><span class=\"tg-demo-pill\">Тестовый стенд Telegram UI · релиз не затронут</span>':''}"
            if is_preview
            else "${(state.demo&&!isDemoQuery)?`<br><span class=\"caption\">Нет данных Telegram · SDK:${window.Telegram?.WebApp?'да':'нет'} · hash:${(location.hash||'').includes('tgWebAppData')?'да':'нет'}</span>`:''}"
        )
        return r"""
function status(){
  const g=state.data.group;
  return `<span class="overview-status ${g.enabled?'':'paused'}"><span class="statusdot"></span>${g.enabled?'Бот работает':'Пауза'}</span>`;
}

function villagePreview(){
  if(aiHidden()||!vip())return '';
  const v=state.data.village;
  const percent=v?Math.max(0,Math.min(100,100*(v.xp-v.level_start)/Math.max(1,v.next_xp-v.level_start))):0;
  return `<div class="tg-section-title">Посёлок группы</div><section class="village-hero map-hero"><div class="village-cover" data-village-map>${v?.has_map?'<div class="map-placeholder">Загружаем карту…</div>':'<div class="map-placeholder">'+icon('village')+'<span>Карта посёлка ещё не создана</span></div>'}</div><div class="village-summary"><h2>Наш посёлок</h2><div class="village-level">${v?'Уровень <b>'+esc(v.level)+'</b>':'VIP'}</div>${v?`<div class="progress"><i style="width:${percent}%"></i></div><span class="caption" style="display:block;margin-top:6px">${money(v.xp)} / ${money(v.next_xp)} XP</span>`:'<p class="caption">Создайте свой посёлок вместе с участниками группы.</p>'}<div style="margin-top:14px">${btn(v?'Открыть посёлок':'Создать посёлок','navigate','village','primary wide')}</div></div></section>`;
}

function home(){
  const d=state.data,s=d.stats;
  const features=[
    ['moderation','shield','coral','Модерация','Защита, фильтры и правила'],
    ['settings','settings','blue','Настройки','Функции, уведомления и оформление'],
    ['economy','wallet','green','Экономика','Магазин, работа, фермы'],
    ['ai','ai','purple','ИИ','Модели, промпт и лимиты'],
    ['giveaways','gift','pink','Розыгрыши','Призы и события группы'],
    ['village','village','teal','Посёлок','Карта, здания и развитие']
  ].filter(f=>(!aiHidden()||!['ai','village'].includes(f[0]))&&(f[0]!=='village'||vip()));
  const autoHtml=manager()?`<div class="tg-section-title">Автоматизация</div><div class="card tg-group has-badges">${typeof betaButtons==='function'?betaButtons():''}</div>`:'';
  return `<div class="heading overview-heading"><h2>Обзор группы</h2>${status()}</div><div class="card stats-card"><div class="stats-head"><span>Активность за сегодня</span><span>UTC</span></div><div class="stats">${[['chat',s.checked,'Проверено'],['trash',s.removed,'Удалено'],['users',s.members??'—','Участников']].map(([i,n,l])=>`<div class="stat">${icon(i)}<div class="stat-number">${esc(n)}</div><div class="stat-label">${l}</div></div>`).join('')}</div></div>${bannerSlot()}<div class="tg-section-title">Разделы группы</div><div class="card tg-group has-badges">${features.map(([view,icn,col,t,sub])=>`<button class="row" data-view="${view}">${badge(icn,col)}<span class="row-body"><strong>${t}</strong><small>${sub}</small></span>${chev()}</button>`).join('')}</div>${autoHtml}${villagePreview()}<div class="connected-label">${state.demo?'Демонстрационные данные':'Синхронизировано с ботом'} · Golka GTB ${esc(d.version)}${d.development?' · Бета':''}__DEMO_FOOTER__</div>`;
}

function toggle(key,features=false){
  const on=features?state.data.features[key]:state.data.settings[key];
  const [title,sub]=features?[FEATURE_LABELS[key]||key,'Включить для участников группы']:LABELS[key];
  return `<div class="row"><div class="row-body"><strong>${esc(title)}</strong><small>${esc(sub)}</small></div><button class="switch" role="switch" aria-label="${esc(title)}" aria-checked="${!!on}" data-toggle="${esc(key)}" data-feature="${features?'1':'0'}" ${manager()?'':'disabled'}></button></div>`;
}

function moderation(){
  const d=state.data;
  if(!manager())return heading('Модерация','shield')+empty('Изменять модерацию могут владелец доступа и назначенные управляющие.','shield');
  const modes={dry:'Тест (не удалять)',delete:'Удаление',enforce:'Удаление и наказания'};
  const flags=['moderation_enabled','ai_moderation_enabled','spam_enabled','flood_enabled','delete_links','antimat'].filter(k=>!aiHidden()||k!=='ai_moderation_enabled');
  return heading('Модерация','shield')+(!aiHidden()&&!d.group.paid?'<div class="note warning">Бесплатный тариф: доступны встроенные проверки. ИИ-модерация и общая база знаний подключаются с полным доступом.</div>':'')+`<div class="tg-section-title">Защита чата</div><div class="card tg-group">${flags.map(k=>toggle(k)).join('')}</div>${aiHidden()?'':`<div class="tg-section-title">ИИ-модерация</div><div class="card tg-group has-icons"><button class="row" data-action="mode">${leadIcon('shield',true)}<span class="row-body"><strong>Режим ИИ Модерации</strong><small>Реакция бота на нарушения</small></span><span class="row-value-blue">${esc(modes[d.settings.mode]||'Выбрать')}</span>${chev()}</button><button class="row" data-action="edit" data-arg="rules">${leadIcon('book',true)}<span class="row-body"><strong>Правила для ИИ</strong><small>По ним бот оценивает сообщения</small></span>${chev()}</button></div><p class="tg-footer-hint">Точные наказания по каждой категории нарушений настраиваются в меню бота.</p>`}<div class="card tg-group has-icons" style="margin-top:12px"><button class="row" data-action="bot" data-arg="moderation">${leadIcon('settings',true)}<span class="row-body"><strong class="tg-row-blue">Категории и действия</strong></span>${chev()}</button></div>`;
}

function historyRows(items){
  return items.map(r=>`<div class="history-row"><span class="history-avatar">${icon(/Работа|Work/i.test(r.title)?'work':/ферм|Покупка|Магазин|Farm|Purchase|Shop/i.test(r.title)?'wallet':'user')}</span><div><strong>${esc(r.title)}</strong><small>${fmtDate(r.created)}</small></div><span class="history-amount ${r.amount>0?'positive':''}">${r.amount>0?'+':r.amount<0?'−':''}${money(Math.abs(r.amount))} ${r.asset==='energy'?boltInline():'C₲'}</span></div>`).join('');
}

function filterWalletItems(items){
  if(state.walletFilter==='in')return items.filter(r=>r.amount>0);
  if(state.walletFilter==='out')return items.filter(r=>r.amount<0);
  return items;
}

function walletCardSection(){
  const w=state.data.wallet,u=state.user,selected=state.currency;
  const isEnergy=selected==='energy';
  const unit=isEnergy?'МОЛНИЙ':'C₲';
  const rawBal=money(isEnergy?w.energy:w.coins);
  const parts=rawBal.split(/([,.]\d+)$/);
  const intPart=parts[0],decPart=parts[1]||'';
  const holder=[u?.first_name,u?.last_name].filter(Boolean).join(' ')||'GOLKA USER';
  const caption=isEnergy
    ?`У ${esc(u?.first_name||'вас')} <b>${esc(rawBal)} ${boltInline()}</b> · общий баланс GolkaGTB`
    :`У ${esc(u?.first_name||'вас')} <b>${esc(rawBal)} C₲</b> · ${esc(state.data.group.title)}`;
  const sub=isEnergy?'Молнии · все группы':'Монеты C₲';
  const cta=isEnergy
    ?`<button class="btn primary wide" data-action="card-topup">Пополнить молнии</button>`
    :`<button class="btn primary wide" data-action="panel" data-arg="transfer">Перевести C₲</button>`;
  const secondary=isEnergy
    ?`<button class="tg-balance-secondary" data-action="panel" data-arg="exchange">${icon('refresh')}<span>Обменять C₲ на ${boltInline()}</span></button>`
    :`<button class="tg-balance-secondary" data-action="card-topup">${boltInline()}<span>Пополнить молнии</span></button>`;
  return `<div id="tg-wallet-hero-wrap"><p class="tg-ton-caption">${caption}</p><div class="tg-card-stage"><div class="tg-ton-card ${isEnergy?'energy':''}" id="tg-wallet-hero" data-currency="${selected}" role="button" tabindex="0" aria-label="Карта баланса: ${esc(rawBal)} ${unit}"><svg class="tg-card-sparkles" viewBox="0 0 360 220" preserveAspectRatio="none" aria-hidden="true"><path class="tg-sp sp-1" d="M26 32l1.1 2.6 2.6 1.1-2.6 1.1-1.1 2.6-1.1-2.6-2.6-1.1 2.6-1.1Z" fill="currentColor"/><path class="tg-sp sp-2" d="M118 176l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1Z" fill="currentColor"/><path class="tg-sp sp-3" d="M194 42l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2Z" fill="currentColor"/><path class="tg-sp sp-4" d="M244 172l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4Z" fill="currentColor"/><path class="tg-sp sp-5" d="M54 152l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9Z" fill="currentColor"/></svg><div class="tg-card-top-spacer"></div><div class="tg-card-mid"><div class="tg-card-bal-col"><div class="tg-card-bal-row"><span class="tg-card-num">${esc(intPart)}${decPart?`<span class="tg-card-dec">${esc(decPart)}</span>`:''}</span><svg class="tg-card-cur-icon ${isEnergy?'energy':'coin'}" aria-hidden="true"><use href="#${isEnergy?'i-bolt-f':'i-card-coin'}"/></svg></div><div class="tg-card-sub">${esc(sub)}</div></div><div class="tg-card-chip" aria-hidden="true"><svg viewBox="0 0 46 34"><use href="#i-chip-emv"/></svg></div></div><div class="tg-card-holder">${esc(holder)}</div></div></div><div class="tg-card-cta-wrap">${cta}${secondary}</div></div>`;
}

function wallet(){
  const w=state.data.wallet,selected=state.currency;
  const progress=Math.max(0,Math.min(100,(w.xp-w.level_start)/Math.max(1,w.next_xp-w.level_start)*100));
  const entries=state.walletHistory[selected];
  const visible=entries?filterWalletItems(entries.items):null;
  const quicks=[['transfer','transfer','Перевести'],['exchange','refresh','Обменять'],['shop','shop','Магазин'],...(!aiHidden()?[['tokens','token','Токены']]:[])];
  const wfIdx=Math.max(0,['all','in','out'].indexOf(state.walletFilter));
  const gtbCard=`<div class="tg-section-title">Награды и GTBucks</div><div class="card tg-group has-badges"><button class="row" data-action="open-rewards">${badge('gift','blue')}<span class="row-body"><strong>GTBucks · ${esc(window.golkaRewards?.gtbucks??0)}</strong><small>Реклама, 3 дня GTBPremium, Зимняя тема и AI Free</small></span>${chev()}</button></div>`;
  return heading('Кошелёк','wallet')+`<div class="tg-seg" role="tablist" aria-label="Валюта" style="--seg-idx:${selected==='energy'?1:0};--seg-count:2"><span class="tg-seg-thumb" aria-hidden="true"></span><button type="button" role="tab" class="${selected==='coins'?'is-active':''}" data-currency="coins" aria-pressed="${selected==='coins'}">Монеты C₲</button><button type="button" role="tab" class="${selected==='energy'?'is-active':''}" data-currency="energy" aria-pressed="${selected==='energy'}">Молнии ${boltInline()}</button></div>${walletCardSection()}<div class="tg-quick-actions">${quicks.map(([key,icn,label])=>`<button class="tg-quick-btn" data-action="panel" data-arg="${key}"><span class="tg-quick-circle">${icon(icn)}</span><span>${label}</span></button>`).join('')}</div>${gtbCard}<div class="tg-section-head"><span class="tg-section-title">Операции</span><button class="tg-section-link" data-action="history"><span>Все</span>${chev()}</button></div><div class="tg-seg three" role="tablist" aria-label="Фильтр операций" style="--seg-idx:${wfIdx};--seg-count:3"><span class="tg-seg-thumb" aria-hidden="true"></span>${[['all','Все операции'],['in','Зачисления'],['out','Списания']].map(([k,t])=>`<button type="button" role="tab" class="${state.walletFilter===k?'is-active':''}" data-wallet-filter="${k}" aria-pressed="${state.walletFilter===k}">${t}</button>`).join('')}</div><div class="card tg-group has-badges wallet-history">${visible?visible.length?historyRows(visible.slice(0,4)):empty('Операций по фильтру нет.','wallet'):'<div style="padding:16px" class="caption">Загружаем операции…</div>'}</div>${bannerSlot()}<div class="tg-section-title">Прогресс и заработок</div><div class="two-col"><div class="mini-card">${icon('book')}<div class="caption">Обучение</div><div class="big">${w.education}<span class="caption"> / 500</span></div></div><div class="mini-card">${icon('ai')}<div class="caption">Уровень</div><div class="big">${w.level}</div></div></div><div class="card"><div class="row" style="padding:0;min-height:0;border:0"><div class="row-body"><strong>Прогресс уровня</strong><small>${money(w.xp)} / ${money(w.next_xp)} XP</small></div><span class="chip on">×${w.rebirths+1} прибыль</span></div><div class="progress"><i style="width:${progress}%"></i></div></div><div class="card tg-group has-badges"><div class="row">${badge('work','orange')}<div class="row-body"><strong>Работа</strong><small>${duration(w.work_remaining)}</small></div><button class="btn tg-pill-sm" data-daily="work" ${w.work_remaining?'disabled':''}>Работать</button></div><div class="row">${badge('book','sky')}<div class="row-body"><strong>Обучение</strong><small>${duration(w.study_remaining)}</small></div><button class="btn tg-pill-sm" data-daily="study" ${w.study_remaining?'disabled':''}>Учиться</button></div></div>`;
}

function paintWalletHistory(){
  const area=document.querySelector('.wallet-history');
  if(!area)return;
  const entries=state.walletHistory[state.currency];
  if(!entries){area.innerHTML='<div style="padding:16px" class="caption">Загружаем операции…</div>';return}
  const visible=filterWalletItems(entries.items);
  area.innerHTML=visible.length?historyRows(visible.slice(0,4)):empty('Операций по фильтру нет.','wallet');
  area.classList.remove('is-updating');void area.offsetWidth;area.classList.add('is-updating');
}

function animateBalanceValue(el,target){
  if(!el||!Number.isFinite(target)||isReducedMotion())return;
  const isInt=Number.isInteger(target),from=isInt?Math.round(target*0.72):target*0.72,start=performance.now(),dur=320;
  const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:isInt?0:3});
  const tick=now=>{
    if(!el.isConnected)return;
    const t=Math.min(1,(now-start)/dur),e=1-Math.pow(1-t,3);
    const val=from+(target-from)*e;
    const raw=fmt.format(isInt?Math.round(val):val);
    const p=raw.split(/([,.]\d+)$/);
    el.innerHTML=esc(p[0])+(p[1]?`<span class="tg-card-dec">${esc(p[1])}</span>`:'');
    if(t<1)requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function selectCurrency(asset){
  if(!['coins','energy'].includes(asset)||asset===state.currency)return;
  const prev=state.currency;
  state.currency=asset;
  haptic();
  document.querySelectorAll('.tg-seg [data-currency]').forEach(b=>{const on=b.dataset.currency===asset;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));const seg=b.closest('.tg-seg');if(seg)seg.style.setProperty('--seg-idx',asset==='energy'?'1':'0')});
  const wrap=document.getElementById('tg-wallet-hero-wrap');
  if(wrap){
    wrap.outerHTML=walletCardSection();
    const card=document.getElementById('tg-wallet-hero');
    if(card&&!isReducedMotion()){
      const swapCls=asset==='energy'&&prev==='coins'?'swap-right':'swap-left';
      card.classList.add('is-swapping',swapCls);
      card.addEventListener('animationend',()=>card.classList.remove('is-swapping',swapCls),{once:true});
      animateBalanceValue(card.querySelector('.tg-card-num'),Number(state.data.wallet[asset==='energy'?'energy':'coins'])||0);
    }
  }
  paintWalletHistory();
  await loadWalletHistory();
}

function uiSettingsCard(){
  const ps=isPowerSaveOn();
  const th=window.golkaRewards?.theme||{};
  const winterRow=th.winter_unlocked
    ?`<div class="row">${badge('sparkle','sky')}<div class="row-body"><strong>❄️ Зимняя тема</strong><small>Эксклюзивное оформление интерфейса</small></div><button class="switch" role="switch" aria-label="Зимняя тема" aria-checked="${th.active==='winter'}" data-ui-pref="winter-theme"></button></div>`
    :(th.winter_available!==false?`<button class="row" data-action="open-rewards">${badge('sparkle','sky')}<span class="row-body"><strong>❄️ Зимняя тема · 10 GTBucks</strong><small>Доступна к покупке до 1 января</small></span>${chev()}</button>`:'');
  return `<div class="tg-section-title">Оформление и интерфейс</div><div class="card tg-group has-badges"><div class="row">${badge('bolt','orange')}<div class="row-body"><strong>Режим энергосбережения</strong><small>Отключает все анимации</small></div><button class="switch" role="switch" aria-label="Режим энергосбережения" aria-checked="${ps}" data-ui-pref="power-save"></button></div>${winterRow}<div class="row">${badge('settings','indigo')}<div class="row-body"><strong>Легаси дизайн</strong><small>Классическое оформление мини-приложения</small></div><button class="switch" role="switch" aria-label="Легаси дизайн" aria-checked="false" data-ui-pref="legacy-design"></button></div></div>`;
}

function settings(){
  if(!manager())return heading('Настройки','settings')+`<div class="card">${empty('Настройки группы доступны управляющим.','shield')}</div>`;
  const g=state.data.group,bcAllowed=g.paid&&['standard_captcha','vip','vipplus'].includes(g.tier);
  return heading('Настройки','settings')+`<div class="tg-section-title">Основные</div><div class="card tg-group">${g.can_assign?toggle('auto_admin_managers'):''}${toggle('ai_disabled')}${toggle('restore_admins')}${toggle('delete_notifications')}${toggle('quick_delete')}${bcAllowed?toggle('receive_broadcasts'):''}</div>${bcAllowed?'':'<p class="tg-footer-hint">Отключение рассылок доступно со Стандартного доступа, VIP и VIP+.</p>'}<div class="tg-section-title">Ролевые игры и команды</div><div class="card tg-group">${['rp_adult','rp_adult_consent','rp_swear','rp_mild','rp_pretend','plain_commands'].map(k=>toggle(k)).join('')}</div>${!aiHidden()&&state.data.ai?.tokens?`<div class="tg-section-title">ИИ Токены</div><div class="card tg-group has-badges"><button class="row" data-action="panel" data-arg="tokens">${badge('token','purple')}<span class="row-body"><strong>Баланс ИИ Токенов</strong><small>Группа: ${esc(state.data.ai.tokens.group_mt_exact)} · Личный: ${esc(state.data.ai.tokens.user_mt_exact)}</small></span>${chev()}</button></div>`:''}<div class="tg-section-title">Функции группы</div><div class="card tg-group">${Object.keys(state.data.features).map(k=>toggle(k,true)).join('')}</div><div class="tg-section-title">Управление</div><div class="card tg-group has-badges">${g.paid?`<button class="row" data-banner-action="open" data-kind="group" data-target="${esc(state.group)}">${badge('megafone','pink')}<span class="row-body"><strong>Баннер группы</strong><small>Оформление карточки в приложении</small></span>${chev()}</button>`:''}<button class="row" data-action="bot" data-arg="manage">${badge('lock','indigo')}<span class="row-body"><strong>Управляющие и права</strong><small>Назначение помощников и доступ</small></span>${chev()}</button></div>`;
}

function freeDSCard(a){
  if(!a?.available)return '';
  return `<div class="tg-section-title">Бесплатный лимит</div><div class="card"><strong>DeepSeek по плану · ${a.total_percent}%</strong><p class="caption">0,5% бесплатно на месяц. Ещё +0,1% за каждые 100 очков активности, до 1% всего.</p><div class="row"><span>Очки активности</span><span class="row-value-blue">${a.points} / 100</span></div><div class="row"><span>Активных участников</span><span class="row-value-blue">${a.active_members} / 5</span></div><p class="caption">До ${fmtDate(a.ends)} · Прибавок: ${a.boosts} / 5</p>${manager()?`<button class="btn primary wide" data-action="free-ds-boost" ${a.can_claim?'':'disabled'}>Доп. лимиты за актив</button>`:''}</div>`;
}

function ai(){
  if(aiHidden())return heading('ИИ','ai')+empty('ИИ-функции выключены для этой группы.','ai');
  const d=state.data,p=Math.max(0,Math.min(100,d.ai.remaining_percent)),tk=d.ai.tokens;
  return heading('ИИ','ai')+freeDSCard(d.ai.free_allowance)+`<div class="card ai-hero-card"><div class="row" style="padding:0 0 10px;border:0;min-height:0"><div class="row-body"><strong style="font-weight:600;font-size:17px">${esc(d.ai.plan||'AIChating+')}</strong><small>Общий лимит чата, задач и изображений</small></div><span class="chip ${d.ai.active?'on':''}">${d.ai.active?'Активна':'Нет подписки'}</span></div><div class="big">${p}% <span class="caption" style="font-weight:400">осталось</span></div><div class="progress"><i style="width:${p}%"></i></div>${tk?`<div class="row" style="margin-top:12px;border:0;padding:8px 0 0"><div class="row-body"><strong>ИИ Токены</strong><small>Группа: ${esc(tk.group_mt_ai)} · Личный: ${esc(tk.user_mt_ai)}</small><div class="ai-status-line ${tk.pro_unlocked?'':'locked'}">${icon(tk.pro_unlocked?'check':'lock')}<span>${tk.pro_unlocked?'Pro-модели активны по токенам':'Pro от 25 Т на балансе (Max от 50 Т)'}</span></div></div></div>`:''}<div class="ai-subscription-actions"><button class="btn secondary wide" data-action="bot" data-arg="ai">AIChating+</button><button class="btn secondary wide" data-action="bot" data-arg="ai_pro">AIChating Pro</button></div><div style="margin-top:10px"><button class="btn primary wide" data-action="panel" data-arg="tokens">${icon('token')}<span>ИИ Токены</span></button></div></div>${manager()?`<div class="tg-section-title">Модель и настройка</div><div class="card tg-group has-icons"><button class="row" data-action="ai-model">${leadIcon('ai',true)}<span class="row-body"><strong>Модель по умолчанию</strong><small>${isAutoSource(d.ai.source)?'Автовыбор OpenRouter':'Текущая модель чата'}</small></span><span class="row-value-blue">${esc(modelName(d.ai.source))}</span>${chev()}</button><button class="row" data-catalog="chat">${leadIcon('book',true)}<span class="row-body"><strong>Каталог моделей</strong><small>Поиск, сравнения и выбор моделей</small></span>${chev()}</button><button class="row" data-action="edit" data-arg="ai_chat_prompt">${leadIcon('chat',true)}<span class="row-body"><strong>Свой промпт</strong><small>Характер и задачи помощника</small></span>${chev()}</button><button class="row" data-catalog="image">${leadIcon('sparkle',true)}<span class="row-body"><strong>Модель для изображений</strong><small>${esc(d.ai.image_source&&d.ai.image_source!=='off'?modelName(d.ai.image_source):'Не выбрана')}</small></span>${chev()}</button><button class="row" data-action="ai-preferences">${leadIcon('settings',true)}<span class="row-body"><strong>Поведение ИИ</strong><small>Стиль, длина ответа, языки и темы</small></span>${chev()}</button></div><div class="tg-section-title">Возможности ИИ</div><div class="card tg-group">${toggle('ai_chat_search')}${toggle('ai_images_enabled')}</div>`:''}${aiTasksCard(d.ai)}<p class="tg-footer-hint">Обратиться к ИИ в группе: !ии ваш вопрос. Можно просто ответить на сообщение помощника.</p>`;
}

function economy(){
  const items=[
    ['wallet','wallet','blue','Кошелёк','Баланс C₲, молнии, работа и обучение'],
    ['shop','shop','green','Магазин','Товары группы, роли и улучшения'],
    ['market','village','teal','Маркет ферм','Покупка и продажа ферм'],
    ['farms','work','orange','Автофермы','Управление и настройка цен'],
    ['investments','chart','purple','Инвестиции','Компании, доли и графики цен'],
    ['games','gift','pink','Игры','Кубики, депозит и слоты DpC']
  ].filter(f=>!aiHidden()||f[0]!=='investments');
  return heading('Экономика','wallet')+`<div class="tg-section-title">Разделы экономики</div><div class="card tg-group has-badges">${items.map(([key,icn,col,t,sub])=>`<button class="row" ${key==='wallet'?'data-view="wallet"':`data-action="bot" data-arg="${key}"`}>${badge(icn,col)}<span class="row-body"><strong>${t}</strong><small>${sub}</small></span>${chev()}</button>`).join('')}</div><p class="tg-footer-hint">Монеты C₲ и уровень обучения отдельные для каждой группы. Баланс молний ${boltInline()} общий во всех чатах.</p>`;
}

function village(){
  if(aiHidden())return heading('Посёлок','village')+empty('ИИ-функции выключены для этой группы.','ai');
  if(!vip())return heading('Посёлок','village')+empty('Посёлки доступны для групп VIP и VIP+.','village');
  const v=state.data.village;
  if(!v)return heading('Посёлок','village')+`<div class="card">${empty('Посёлок ещё не создан. Опишите его — и появится настоящая карта.','village')}${btn('Создать посёлок','bot','village','wide primary')}</div>`;
  const pct=Math.max(0,Math.min(100,100*(v.xp-v.level_start)/Math.max(1,v.next_xp-v.level_start)));
  return heading('Посёлок','village')+`<div class="card"><div class="row" style="padding:0 0 8px;border:0;min-height:0"><div class="row-body"><strong style="font-weight:600">Уровень ${v.level}</strong><small>${money(v.xp)} / ${money(v.next_xp)} XP</small></div><span class="chip on">${v.available} доступно</span></div><div class="progress"><i style="width:${pct}%"></i></div><p class="text-content">${esc(v.description)}</p><div id="map-container" data-village-map>${v.has_map?'<div class="loading" style="min-height:110px"><div><div class="loader"></div>Загружаем карту…</div></div>':empty('Карта ещё не создана.','village')}</div>${btn('Управление посёлком','bot','village','wide primary')}</div><div class="tg-section-title">Постройки</div><div class="card tg-group has-badges">${v.buildings.length?v.buildings.map(b=>`<div class="row">${badge('village','teal')}<div class="row-body"><strong>${esc(b.name)}</strong><small>Уровень ${b.level}</small></div></div>`).join(''):empty('Здесь появятся ваши постройки.','village')}</div>`;
}

function giveaways(){
  const list=state.data.giveaways||[];
  return heading('Розыгрыши','gift')+`<div class="tg-section-title">Активные розыгрыши</div><div class="card tg-group has-badges">${list.length?list.map(g=>`<div class="row">${badge('gift','pink')}<div class="row-body"><strong>Розыгрыш #${g.id}</strong><small>${esc(g.prize)} · ${g.winners} поб. · до ${fmtDate(g.ends)}</small></div></div>`).join(''):empty('Активных розыгрышей пока нет.','gift')}</div><div style="margin-top:12px">${btn(manager()?'Создать розыгрыш':'Меню розыгрышей','bot','giveaway','wide primary')}</div>`;
}

const eventLabels={mode:'Изменён режим модерации',rules:'Обновлены правила',spam_enabled:'Изменена защита от спама',delete_notifications:'Изменены уведомления',quick_delete:'Изменена команда -соо',rp_adult_consent:'Изменено согласие в РП 18+',rp_pretend:'Изменены смягчения в РП',ai_chat_prompt:'Обновлён промпт помощника',ai_chat_source:'Изменена модель ИИ',enabled:'Изменён статус бота',flood_enabled:'Изменена защита от флуда',moderation_enabled:'Изменена модерация',ai_moderation_enabled:'Изменена ИИ-модерация'};
function events(){
  return heading('События','calendar')+bannerSlot()+`<div class="tg-section-title">Журнал изменений</div><div class="card tg-group has-badges">${state.data.events.length?state.data.events.map(e=>`<div class="row"><span class="event-mark">${icon('calendar')}</span><div class="row-body"><strong>${esc(eventLabels[e.event]||'Изменение настроек')}</strong><small>${fmtDate(e.created)}</small></div></div>`).join(''):empty(manager()?'Изменений пока нет.':'Журнал доступен управляющим.','calendar')}</div><p class="tg-footer-hint">Отображаются последние действия управляющих в этой группе.</p>`;
}

function socialProfileCard(p){
  if(!p)return '';
  return `<div class="tg-section-title">Социальный профиль</div><div class="card tg-group"><div class="row"><div class="row-body"><strong>Рейтинг в группе</strong></div><span class="row-value-blue">${Number(p.rating)}</span></div><div class="row"><div class="row-body"><strong>Отношения</strong><small>${p.partner?'В отношениях с '+esc(p.partner.name):'Не в отношениях'}</small></div></div><div class="row"><div class="row-body"><strong>Ссоры</strong><small>${p.feuds.length?p.feuds.map(person=>esc(person.name)).join(', '):'Ни с кем не в ссоре'}</small></div></div></div>`;
}

function profile(){
  const u=state.user,gp=state.data.gtb_premium||state.gtb_premium,gpDesc=gp?.active?`Активна до ${fmtDate(gp.ends)}${gp.is_friend_promo?' · Промо (реклама ×3 реже)':' · Без рекламы'}`:'5 ⚡ или 25 ⭐ / мес · Промо от друга';
  const activeTheme=window.golkaRewards?.theme?.active==='winter'?'❄️ Зимняя':'🌑 Стандартная';
  return `<div class="tg-profile-hero"><div class="profile-avatar" data-avatar="/me/avatar" data-fallback="${esc(Array.from(u.first_name||'G')[0])}">${esc(Array.from(u.first_name||'G')[0])}</div><h2>${esc([u.first_name,u.last_name].filter(Boolean).join(' '))}</h2><div class="tg-profile-handle">${u.username?'@'+esc(u.username):'Аккаунт Telegram'}</div>${gp?.active?'<span class="gtbp-badge">✦ GTBPremium</span>':''}</div>${socialProfileCard(state.data.social_profile)}<div class="tg-section-title">Награды и подписка</div><div class="card tg-group has-badges"><button class="row" data-action="open-rewards">${badge('gift','blue')}<span class="row-body"><strong>GTBucks и награды</strong><small>Баланс: ${esc(window.golkaRewards?.gtbucks??0)} GTBucks · реклама, 3д Premium</small></span>${chev()}</button><button class="row" data-action="open-proofs">${badge('chart','green')}<span class="row-body"><strong>🏆 Выплаты и лидеры</strong><small>Подтверждения выдачи наград и рейтинг</small></span>${chev()}</button><button class="row" data-action="open-gtb-premium">${badge('sparkle','purple')}<span class="row-body"><strong>💎 GTBPremium</strong><small>${esc(gpDesc)}</small></span>${chev()}</button></div><div class="tg-section-title">Личное и оформление</div><div class="card tg-group has-badges"><button class="row" data-action="open-dm-settings">${badge('settings','blue')}<span class="row-body"><strong>⚙️ Настройки</strong><small>ИИ в ЛС, лимиты, напоминания и энергосбережение</small></span>${chev()}</button><button class="row" data-action="open-themes">${badge('sparkle','sky')}<span class="row-body"><strong>🎨 Темы</strong><small>${esc(activeTheme)} · Telegram / Легаси дизайн</small></span>${chev()}</button></div><div class="tg-section-title">Группа и аккаунт</div><div class="card tg-group has-badges"><div class="row">${badge('shield','blue')}<div class="row-body"><strong>Ваша роль в группе</strong><small>${esc(role(state.data.group.role))}</small></div></div><button class="row" data-action="bot" data-arg="access">${badge('sparkle','orange')}<span class="row-body"><strong>Тариф группы</strong><small>${esc(tier(state.data.group))}</small></span><span class="tg-pill-sm btn">Тариф</span></button><button class="row" data-action="releases">${badge('ai','purple')}<span class="row-body"><strong>О боте и изменения</strong><small>Golka GTB ${esc(state.data.version)}</small></span>${chev()}</button><button class="row" data-action="rules">${badge('book','green')}<span class="row-body"><strong>Правила группы</strong><small>Информация для участников</small></span>${chev()}</button></div><div class="tg-section-title">Полезное</div><div class="card tg-group has-badges"><button class="row" data-action="guide-index">${badge('book','sky')}<span class="row-body"><strong>Руководство по боту</strong><small>Команды и подробная справка</small></span>${chev()}</button><button class="row" data-banner-action="catalog">${badge('megafone','pink')}<span class="row-body"><strong>Баннеры и размещение</strong><small>Реклама внутри мини-приложения</small></span>${chev()}</button><button class="row" data-action="bot" data-arg="ads">${badge('chart','teal')}<span class="row-body"><strong>Рекламный кабинет</strong><small>Статистика и кампании</small></span>${chev()}</button></div><div class="connected-label">Сделано для ваших сообществ ❤️</div>`;
}

let navDir='fade';
function animateStatNumbers(){
  if(isReducedMotion())return;
  document.querySelectorAll('.stat-number').forEach(el=>{
    const raw=el.textContent.trim();
    if(!/^\d+$/.test(raw))return;
    const target=Number(raw);
    if(!target)return;
    const start=performance.now(),dur=380;
    const tick=now=>{
      if(!el.isConnected)return;
      const t=Math.min(1,(now-start)/dur),e=1-Math.pow(1-t,3);
      el.textContent=String(Math.round(target*e));
      if(t<1)requestAnimationFrame(tick);else el.textContent=raw;
    };
    requestAnimationFrame(tick);
  });
}

function render(){
  if(!state.data)return;
  if(aiHidden()&&['ai','village'].includes(state.view))state.view=manager()?'settings':'home';
  const g=state.data.group;
  const badgeEl=document.getElementById('group-tier');
  badgeEl.textContent=tier(g);
  badgeEl.className='tier'+(g.paid?(vip()?' vip-badge':''):' free');
  badgeEl.hidden=false;
  const subEl=document.getElementById('group-sub');
  if(subEl)subEl.innerHTML=`<span class="group-sub-dot ${g.enabled?'':'paused'}" aria-hidden="true"></span><span>${esc(role(g.role))}</span>`;
  const views={home,wallet,moderation,settings,ai,economy,village,giveaways,events,profile};
  const dir=navDir;navDir='fade';
  main.innerHTML=`<div class="view dir-${dir}">${(views[state.view]||home)()}</div>`;
  if(state.view==='home'&&dir!=='fade')animateStatNumbers();
  const navOrder=['home','wallet','events','profile'];
  const navActive=navOrder.includes(state.view)?state.view:'home';
  const navEl=document.querySelector('.bottom-nav');
  if(navEl)navEl.style.setProperty('--nav-idx',String(navOrder.indexOf(navActive)));
  document.querySelectorAll('.bottom-nav [data-view]').forEach(el=>el.classList.toggle('active',el.dataset.view===navActive));
  if(tg?.BackButton){state.history.length?tg.BackButton.show():tg.BackButton.hide()}
  hydrateAvatars();hydrateBanners();
  if(state.view==='wallet')loadWalletHistory();
  if(['home','village'].includes(state.view)&&vip()&&state.data.village?.has_map)loadMap();
}

function navigate(view,push=true){if(view===state.view)return;const isRoot=['home','wallet','events','profile'].includes(view);navDir=isRoot?'tab':(push?'push':'fade');if(isRoot)state.history=[];else if(push)state.history.push(state.view);state.view=view;haptic();render();window.scrollTo({top:0,behavior:'instant'})}
async function loadGroup(id){state.loading=true;main.innerHTML='<div class="loading"><div><div class="loader"></div>Синхронизируем группу…</div></div>';try{state.data=state.demo?makeDemo(id):await request('/groups/'+encodeURIComponent(id));if(state.data?.language)window.applyGolkaLang?.(state.data.language);state.group=id;window.GolkaCache?.prefs.set('selectedGroup',String(id));const g=state.data.group;document.getElementById('group-title').textContent=g.title;const avatar=document.getElementById('group-avatar');avatar.dataset.avatar='/groups/'+g.id+'/avatar';avatar.dataset.fallback=Array.from(g.title)[0];avatar.textContent=avatar.dataset.fallback;delete avatar.dataset.avatarLoaded;document.getElementById('group-picker').hidden=false;state.bot=state.data.bot_username||state.bot;render()}catch(e){showError(e.message)}finally{state.loading=false}}
""".replace("__DEMO_FOOTER__", demo_footer)

    tg_wallet_hist_and_guide_js = r"""
let historyBusy=false;
async function loadWalletHistory(){
  const asset=state.currency,group=state.group;
  if(state.walletHistory[asset]||historyBusy)return;
  historyBusy=true;
  try{
    const now=Date.now()/1000;
    const demoItems=asset==='energy'
      ?[
        {id:105,title:'Работа',amount:5,asset:'energy',created:now-420},
        {id:104,title:'Покупка в магазине',amount:-18,asset:'energy',created:now-5400},
        {id:103,title:'Пополнение молний',amount:40,asset:'energy',created:now-28800},
        {id:102,title:'Продление доступа',amount:-25,asset:'energy',created:now-96000},
        {id:101,title:'Перевод',amount:15,asset:'energy',created:now-180000}
      ]
      :[
        {id:5,title:'Работа',amount:145,asset:'coins',created:now-300},
        {id:4,title:'Покупка фермы',amount:-1200,asset:'coins',created:now-3000},
        {id:3,title:'Перевод получен',amount:500,asset:'coins',created:now-24000},
        {id:2,title:'Покупка товара',amount:-350,asset:'coins',created:now-72000},
        {id:1,title:'Работа',amount:120,asset:'coins',created:now-140000}
      ];
    const result=state.demo?{items:demoItems,next:null}:await request('/groups/'+group+'/history',{method:'POST',body:JSON.stringify({asset})});
    if(state.group!==group)return;
    state.walletHistory[asset]=result;
    if(state.view==='wallet'&&state.currency===asset)paintWalletHistory();
  }catch(error){if(state.group===group)toast(error.message)}
  finally{historyBusy=false;if(state.view==='wallet'&&!state.walletHistory[state.currency]&&state.currency!==asset)loadWalletHistory()}
}

async function showWalletHistory(){
  await loadWalletHistory();
  const rows=state.walletHistory[state.currency];
  const visible=rows?filterWalletItems(rows.items):[];
  sheet('История · '+(state.currency==='coins'?'C₲':'⚡'),`<div id="all-history" class="card tg-group has-badges">${visible.length?historyRows(visible):empty('Операций пока нет.','wallet')}</div>${rows?.next?btn('Ещё операции','history-more','','wide secondary'):''}`);
}

async function moreWalletHistory(){
  const asset=state.currency,group=state.group,rows=state.walletHistory[asset];
  if(!rows?.next)return;
  const result=await request('/groups/'+group+'/history',{method:'POST',body:JSON.stringify({asset,before:rows.next})});
  if(state.group!==group||state.currency!==asset)return;
  rows.items.push(...result.items);rows.next=result.next;
  await showWalletHistory();
}

document.addEventListener('click',e=>{
  const fb=e.target.closest('[data-wallet-filter]');
  if(!fb)return;
  const next=fb.dataset.walletFilter;
  if(!['all','in','out'].includes(next)||next===state.walletFilter)return;
  state.walletFilter=next;haptic();
  const idx=String(['all','in','out'].indexOf(next));
  document.querySelectorAll('[data-wallet-filter]').forEach(b=>{const on=b.dataset.walletFilter===next;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));const seg=b.closest('.tg-seg');if(seg)seg.style.setProperty('--seg-idx',idx)});
  paintWalletHistory();
});
"""

    tg_guide_js = r"""
async function openGuide(category){
  const aiGuides=['ai_chat','ai_subscriptions','ai_connections_tasks','villages','investments'];
  if(aiHidden()&&aiGuides.includes(category))category=null;
  sheet('Руководство','<div class="loading"><div class="loader"></div></div>');
  const epoch=sheetEpoch;
  try{
    if(category){
      const d=await request('/guide/'+encodeURIComponent(category));
      if(sheetEpoch!==epoch)return;
      sheet(d.title,`<div class="panel-body">${panelText(d.formatted_text||d.text,d.entities||[])}</div><div class="dialog-actions">${btn('Все разделы','guide-index','','secondary')}${btn('Закрыть','close-dialog','','secondary')}</div>`);
    }else{
      const list=await request('/guide');
      if(sheetEpoch!==epoch)return;
      sheet('Руководство по боту',`<div class="tg-search-wrap">${icon('search')}<input id="manual-search" type="search" placeholder="Найти раздел" aria-label="Найти раздел"></div><div class="card tg-group has-badges">${list.filter(c=>!aiHidden()||!aiGuides.includes(c.category)).map(c=>`<button class="row" data-guide-title="${esc((c.title+' '+c.description).toLocaleLowerCase())}" data-action="guide-category" data-arg="${esc(c.category)}">${badge('book','blue')}<span class="row-body"><strong>${esc(c.title)}</strong><small>${esc(c.description)}</small></span>${chev()}</button>`).join('')}</div>`);
    }
  }catch(error){if(sheetEpoch!==epoch)return;sheet('Руководство',empty(error.message)+btn('Закрыть','close-dialog','','wide secondary'))}
}
document.addEventListener('input',e=>{if(e.target.id==='manual-search'){const q=e.target.value.toLocaleLowerCase();document.querySelectorAll('[data-guide-title]').forEach(b=>b.hidden=!b.dataset.guideTitle.includes(q))}});
"""

    tg_panel_demo_js = r"""
function drawPanel(p){
  if(p.form?.kind==='stars_donation')p.section='donate';
  if(p.section==='donate')return drawDonation(p);
  if(p.receipt)return commerceReceipt(p);
  if(p.checkout)return commerceCheckout(p);
  if(subscriptionView(p))return;
  if(p.form&&['transfer','exchange'].includes(p.form.kind))return commerceForm(p,p.form.kind);
  if(p.form?.kind==='energy_topup')p.section='topup';
  if(p.section==='topup')return drawTopup(p);
  if(p.section==='shop'&&!p.form)return shopView(p);
  state.panel=p;
  sheet('Управление',`${p.photo&&p.photo.startsWith('data:image/png;base64,')?`<img class="map-image" src="${p.photo}" alt="График цены доли">`:''}${panelIntro(p)}${p.map&&vip()?'<div data-village-map id="map-container"></div>':''}<div class="panel-buttons">${p.buttons.map(row=>`<div class="panel-button-row">${row.map(b=>b.token?btn(b.label,'panel-step',b.token,'secondary'):`<button class="btn secondary" data-action="panel-url" data-arg="${esc(b.url)}">${esc(b.label)}</button>`).join('')}</div>`).join('')}</div>${p.form?`<form class="panel-form" id="panel-input-form" data-token="${esc(p.form.token)}"><label class="field-label" for="panel-value">${esc(p.form.label)}</label>${p.form.secret?'<input id="panel-value" type="password" autocomplete="new-password" autocapitalize="off" spellcheck="false" maxlength="8000" required>':'<textarea id="panel-value" maxlength="8000" required placeholder="Введите ответ"></textarea>'}<button class="btn primary wide" type="submit">Продолжить</button></form>`:''}`);
  if(p.map)loadMap();
  if(p.invoice){if(tg?.openInvoice)tg.openInvoice(p.invoice,()=>refreshAfterPanel());else toast('Оплата доступна внутри Telegram.')}
}
"""

    tg_demo_init_js = r"""
function makeDemo(id){
  const g=state.groups.find(g=>g.id===id)||state.groups[0];
  return {
    version:'0.6.0',development:false,bot_username:FALLBACK_BOT,
    group:{...g,can_assign:true},etag:'demo',
    stats:{checked:248,removed:7,members:126},
    settings:{auto_admin_managers:false,ai_disabled:false,rp_adult:false,rp_adult_consent:true,rp_swear:false,rp_mild:true,rp_pretend:true,plain_commands:false,antimat:false,restore_admins:false,receive_broadcasts:true,delete_links:false,moderation_enabled:true,ai_moderation_enabled:true,spam_enabled:true,flood_enabled:true,delete_notifications:false,quick_delete:true,ai_chat_search:true,ai_images_enabled:true,mode:'delete',rules:'Запрещены угрозы, травля, мошенничество и реклама. Обычное общение разрешено.',ai_chat_prompt:'Помогай участникам группы. Отвечай кратко и дружелюбно.',ai_chat_source:'flash'},
    features:Object.fromEntries(Object.keys(FEATURE_LABELS).map(k=>[k,true])),
    wallet:{energy:42,coins:12840,education:72,level:8,xp:2820,level_start:2450,next_xp:3000,rebirths:0,work_remaining:0,study_remaining:0,tokens:{user_mt_wallet:'0 МТ (12 Т)',group_mt_wallet:'1 МТ (105 Т)',dm_unlocked:true,dm_purchased_tokens:10}},
    ai:{...AI_STYLE_DEMO,remaining_percent:76,active:true,source:'flash',image_source:'catalog:104',tokens:{group_mt_ai:'1,05 МТ (105 Т)',user_mt_ai:'0,12 МТ (12 Т)',group_mt_exact:'1,05 МТ (105 Т)',user_mt_exact:'0,12 МТ (12 Т)',pro_unlocked:true},tasks:[{id:1,name:'Вечерняя сводка',ai_source:'flash',enabled:true,last_status:'Выполнена сегодня',interval:3600,prompt:'Кратко подведи итоги дня в чате.',next_run:Date.now()/1000+1800}]},
    social_profile:{rating:42,partner:null,feuds:[]},
    village:{level:3,xp:780,level_start:500,next_xp:900,available:1,has_map:false,description:'Посёлок у реки, рядом дубы и сакуры. Место, которое мы строим вместе.',buildings:[{name:'Ратуша',level:2},{name:'Мастерская',level:1}]},
    member_rules:'Уважайте друг друга. Не публикуйте рекламу и не отправляйте спам.',
    events:[{event:'rules',created:Date.now()/1000-420},{event:'spam_enabled',created:Date.now()/1000-3600},{event:'mode',created:Date.now()/1000-7200}],
    farms:[],
    giveaways:[{id:14,prize:'500 C₲ и VIP-статус',winners:2,ends:Date.now()/1000+86400}]
  };
}

async function init(){
  try{
    if(state.demo){
      state.user={id:1,first_name:'Golka',last_name:'',username:'golka_tok'};
      state.groups=[
        {id:'-1001',title:'Солотащера чат',paid:true,tier:'vip',role:'manager',enabled:true},
        {id:'-1002',title:'GolkaGTB Testing',paid:false,tier:'free',role:'owner',enabled:true}
      ];
    }else{
      const me=await request('/me');
      state.user=me.user;state.groups=me.groups;state.bot=me.bot_username||FALLBACK_BOT;state.gtb_premium=me.gtb_premium||null;
      window.syncRewardsFromMe?.(me);
    }
    const start=tg?.initDataUnsafe?.start_param||_tgParam(auth,'start_param')||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';
    if(!state.groups.length){
      main.innerHTML=`<div id="golka-landing-hub">${window.renderLandingRewardsHub?window.renderLandingRewardsHub():''}</div>`+empty('Пока нет доступных групп. Подключите группу в боте или попросите владельца назначить вас управляющим.','users')+btn('Подключить первую группу','connect-bot','manage','wide primary');
      window.hydrateLandingRewardsHub?.();
      window.handleRewardsStartParam?.(start);
      return;
    }
    let saved=window.GolkaCache?.prefs.get('selectedGroup');
    try{saved=saved||localStorage.getItem('golka.selectedGroup')}catch{}
    await loadGroup(state.groups.some(g=>g.id===saved)?saved:state.groups[0].id);
    window.handleRewardsStartParam?.(start);
  }catch(error){showError(error.message)}
}
let _tgBackBound=false;
function bindTelegramWebApp(){
  tg=window.Telegram?.WebApp;
  try{tg?.ready();tg?.expand();const _bg=document.documentElement.getAttribute('data-theme')==='winter'?'#040914':'#000000';tg?.setHeaderColor(_bg);tg?.setBackgroundColor(_bg);if(tg?.BackButton&&!_tgBackBound){_tgBackBound=true;tg.BackButton.onClick(()=>{if(document.getElementById('tg-lag-prompt')?.open){lagPromptDismissedSession=true;closeLagPrompt();return}if(document.getElementById('dialog').open){dialogBack().catch(error=>toast(error.message));return}if(state.history.length){navDir='back';state.view=state.history.pop();render()}})}}catch{}
  if(!auth&&!isDemoQuery){const recovered=extractTelegramInitData();if(recovered){auth=recovered;if(state.demo){state.demo=false;state.groups=[];state.group=null;state.data=null;state.walletHistory={};initBeta()}}}
}
bindTelegramWebApp();
document.getElementById('tg-sdk')?.addEventListener('load',bindTelegramWebApp);
"""

    tg_tasks_fn = r"""
function aiTasksCard(a){
  if(!manager())return '';
  return `<div class="tg-section-head"><span class="tg-section-title">Задачи ИИ</span><button class="tg-section-link" data-ai-task="new">+ Создать</button></div><div class="card tg-group has-badges">${(a.tasks||[]).length?(a.tasks||[]).map(j=>`<button class="row" data-ai-task="view" data-id="${j.id}">${badge('ai','indigo')}<span class="row-body"><strong>${esc(j.name)}</strong><small>${esc(modelName(j.ai_source))} · ${j.enabled?'Включена':'Пауза'} · ${esc(j.last_status)}</small></span>${chev()}</button>`).join(''):`<div style="padding:14px 16px" class="caption">Расписание промптов ещё не настроено.</div>`}</div>`;
}
"""

    def make_main_script(is_preview: bool) -> str:
        return "\n".join([
            s_helpers_top,
            state_def,
            s_esc_to_heading,
            tg_ui_js.strip(),
            s_core_io,
            make_tg_views_js(is_preview).strip(),
            s_load_to_action,
            tg_wallet_hist_and_guide_js.strip(),
            s_paneltext_to_draw,
            tg_guide_js.strip(),
            s_guide_to_drawpanel,
            tg_panel_demo_js.strip(),
            s_panel_to_demo,
            POWER_AND_LAG_JS.strip(),
            tg_demo_init_js.strip(),
        ])

    tasks_script = "\n".join([tg_tasks_fn.strip(), s_tasks_handlers.strip()])
    return make_main_script(True), make_main_script(False), tasks_script


HTML_BODY_SHARED = r"""
<div id="app-boot" role="status" aria-live="polite"><div class="loader"></div><strong>Загружаем GolkaGTB</strong><span>Подготавливаем интерфейс</span><button id="app-boot-skip" hidden>Пропустить загрузку</button></div>
<script>window.golkaBootStarted=Date.now();setTimeout(()=>{const b=document.getElementById('app-boot-skip');if(b)b.hidden=false},10000);document.getElementById('app-boot-skip').onclick=()=>document.getElementById('app-boot')?.remove();</script>

<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>
<symbol id="i-home" viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z"/></symbol>
<symbol id="i-shield" viewBox="0 0 24 24"><path d="m12 2 9 4v6c0 5-6 8-9 10-3-2-9-5-9-10V6Z"/><path d="m8 12 3 3 5-6"/></symbol>
<symbol id="i-settings" viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2.4" fill="currentColor" stroke="none"/><circle cx="16" cy="12" r="2.4" fill="currentColor" stroke="none"/><circle cx="10" cy="18" r="2.4" fill="currentColor" stroke="none"/></symbol>
<symbol id="i-wallet" viewBox="0 0 24 24"><path d="M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7M20 12h-6v5h6"/><path d="M17 14.5h.1"/></symbol>
<symbol id="i-ai" viewBox="0 0 24 24"><path d="m12 3 2.8 6.2L21 12l-6.2 2.8L12 21l-2.8-6.2L3 12l6.2-2.8ZM20 2v4m-2-2h4"/></symbol>
<symbol id="i-gift" viewBox="0 0 24 24"><path d="M4 10h16v11H4zM2 6h20v4H2zM12 6v15"/><path d="M12 6C5 7 4 0 8 2c2 1 4 4 4 4Zm0 0c7 1 8-6 4-4-2 1-4 4-4 4Z"/></symbol>
<symbol id="i-village" viewBox="0 0 24 24"><path d="m3 11 8-7 8 7v10H4V11m4 10v-7h6v7M18 5l3 4-3 4m3-4v12M2 21h20"/></symbol>
<symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 3a4 4 0 0 1 0 8m2 3a5 5 0 0 1 3 5v2"/></symbol>
<symbol id="i-trash" viewBox="0 0 24 24"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/></symbol>
<symbol id="i-chat" viewBox="0 0 24 24"><path d="M21 15a3 3 0 0 1-3 3H9l-6 4V5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z"/><path d="M7 9h.1M12 9h.1M17 9h.1"/></symbol>
<symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18m-13 5 3 2 5-4"/></symbol>
<symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="7" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/></symbol>
<symbol id="i-arrow" viewBox="0 0 24 24"><path d="M4 12h16m-6-6 6 6-6 6"/></symbol>
<symbol id="i-back" viewBox="0 0 24 24"><path d="M20 12H4m6-6-6 6 6 6"/></symbol>
<symbol id="i-refresh" viewBox="0 0 24 24"><path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/></symbol>
<symbol id="i-bolt" viewBox="0 0 24 24"><path d="m13 2-9 12h7l-1 8 10-13h-8Z"/></symbol>
<symbol id="i-book" viewBox="0 0 24 24"><path d="M12 5C9 2 4 2 2 3v16c4-1 7-1 10 2 3-3 6-3 10-2V3c-2-1-7-1-10 2Zm0 0v16"/></symbol>
<symbol id="i-work" viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V3h8v4M2 12c6 5 14 5 20 0M10 13h4v4h-4Z"/></symbol>
<symbol id="i-send" viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="m22 2-11 11"/></symbol>
<symbol id="i-transfer" viewBox="0 0 24 24"><path d="M7 17 17 7"/><path d="M9 7h8v8"/></symbol>
<symbol id="i-shop" viewBox="0 0 24 24"><path d="M5 7h14l2 14H3Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M6 18 18 6"/></symbol>
<symbol id="i-code" viewBox="0 0 24 24"><path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/></symbol>
<symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 19V5m0 14h16M8 15l3.5-4.5 3.5 3 4.5-6"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
<symbol id="i-megafone" viewBox="0 0 24 24"><path d="M2.5 10v4a2 2 0 0 0 2 2h2.8l5.7 4V4L7.3 8H4.5a2 2 0 0 0-2 2Zm14.5-3a4.5 4.5 0 0 1 0 10"/></symbol>
<symbol id="i-sparkle" viewBox="0 0 24 24"><path d="M12 2.5 14.5 9.5 21.5 12 14.5 14.5 12 21.5 9.5 14.5 2.5 12 9.5 9.5Z"/></symbol>
<symbol id="i-chev-r" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></symbol>
<symbol id="i-chev-d" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
<symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></symbol>
<symbol id="i-coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a3.5 3.5 0 1 0 0 6"/></symbol>
<symbol id="i-token" viewBox="0 0 24 24"><path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9L12 2.5Z"/><path d="m12 7 4.2 2.5v5L12 17l-4.2-2.5v-5L12 7Z"/></symbol>
<symbol id="i-bolt-sm" viewBox="0 0 16 16"><path fill="currentColor" stroke="none" d="M9.4 1 3 9h4.6l-1 6L13 7H8.4l1-6Z"/></symbol>
<symbol id="i-card-coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="rgba(255,255,255,0.14)" stroke="#ffffff" stroke-width="2.1"/><path d="M12 8.2v7.6" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round"/></symbol>
<symbol id="i-bolt-f" viewBox="4 1.5 16 21"><path fill="#ffffff" stroke="none" d="M13.6 2 4.5 13.5h6.7l-1.4 8.5 9.7-12h-6.8l.9-8Z"/></symbol>
<symbol id="i-chip-emv" viewBox="0 0 46 34"><rect x="15.5" y="9.5" width="15" height="15" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.35"/><path d="M0 11.5h15.5M30.5 11.5H46M0 22.5h15.5M30.5 22.5H46M23 0v9.5M23 24.5V34M10 0v11.5M36 0v11.5M10 22.5V34M36 22.5V34" fill="none" stroke="currentColor" stroke-width="1.25"/></symbol>
</defs></svg>

<div class="shell">
<header class="topbar"><button id="group-picker" class="group-picker" data-action="groups" aria-label="Выбрать группу" hidden><span class="group-avatar" id="group-avatar">G</span><span class="group-text"><span class="group-name-line"><span class="group-title" id="group-title">Выберите группу</span><span class="tier" id="group-tier" hidden></span></span><span class="group-sub" id="group-sub">Управление группой</span></span><span class="chevron" aria-hidden="true"><svg class="tg-chev"><use href="#i-chev-d"/></svg></span></button><button class="icon-btn" aria-label="Обновить данные" data-action="refresh"><svg class="icon"><use href="#i-refresh"/></svg></button></header>
<main id="main" aria-live="polite"><div class="loading"><div><div class="loader"></div>Открываем вашу панель…</div></div></main>
</div>

<nav class="bottom-nav" aria-label="Основная навигация" style="--nav-idx:0"><span class="tg-nav-indicator" aria-hidden="true"></span><button class="nav-item active" data-view="home"><svg class="icon"><use href="#i-home"/></svg><span>Главная</span></button><button class="nav-item" data-view="wallet"><svg class="icon"><use href="#i-wallet"/></svg><span>Кошелёк</span></button><button class="nav-item" data-view="events"><svg class="icon"><use href="#i-calendar"/></svg><span>События</span></button><button class="nav-item" data-view="profile"><svg class="icon"><use href="#i-user"/></svg><span>Профиль</span></button></nav>

<dialog id="dialog"><div class="dialog-head"><div class="tg-sheet-grabber" aria-hidden="true"></div><button type="button" class="icon-btn" data-action="dialog-back" aria-label="Назад"><svg class="icon" aria-hidden="true"><use href="#i-back"/></svg></button><h2 id="dialog-title"></h2><button type="button" class="icon-btn" data-action="close-dialog" aria-label="Закрыть"><svg class="icon"><use href="#i-close"/></svg></button></div><div id="dialog-body"></div></dialog>
<dialog id="tg-lag-prompt" class="tg-lag-dialog" aria-labelledby="tg-lag-title">
  <div class="tg-lag-icon" aria-hidden="true"><svg class="icon"><use href="#i-bolt"/></svg></div>
  <h3 id="tg-lag-title" class="tg-lag-title">Похоже у вас лагает.</h3>
  <p class="tg-lag-sub">Отключить анимации?</p>
  <div class="tg-lag-actions">
    <button type="button" class="btn primary wide" data-lag-action="disable">Отключить</button>
    <button type="button" class="btn secondary wide" data-lag-action="keep">Оставить</button>
    <button type="button" class="tg-lag-ghost wide" data-lag-action="never">Больше не показывать</button>
  </div>
</dialog>
<div id="toast" class="toast" role="status"></div>
""".strip()

PREPAINT_HEAD_JS = (
    "<script>try{var _sp=new URLSearchParams(location.search),_d=_sp.get('design');"
    "var _m=String(location.hash||'').match(/(?:^|[#&])tgWebAppData=([^&]+)/)||String(location.search||'').match(/(?:^\\?|&)tgWebAppData=([^&]+)/);"
    "if(_m&&_m[1]){try{sessionStorage.setItem('golka.tgInitData',decodeURIComponent(_m[1]))}catch(_){try{sessionStorage.setItem('golka.tgInitData',_m[1])}catch(__){}}}"
    "if(_d==='legacy'){localStorage.setItem('golka.uiDesign','legacy');var _u=new URL('legacy.html',location.href);"
    "_u.search=location.search;_u.hash=location.hash;location.replace(_u.href);}"
    "else if(_d==='tg'){localStorage.setItem('golka.uiDesign','tg');}"
    "else if(localStorage.getItem('golka.uiDesign')==='legacy'){var _u2=new URL('legacy.html',location.href);"
    "_u2.search=location.search;_u2.hash=location.hash;location.replace(_u2.href);}"
    "if(localStorage.getItem('golka.powerSave')==='1')document.documentElement.classList.add('tg-power-save');"
    "if(localStorage.getItem('golka.theme')==='winter')document.documentElement.setAttribute('data-theme','winter');"
    "var _ql=_sp.get('lang')||localStorage.getItem('golka.lang')||window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code||'';"
    "if(_ql){var _lc=String(_ql).split(/[-_]/)[0].toLowerCase();document.documentElement.lang=(_lc==='ru'?'ru':'en');}"
    "}catch(e){}</script>"
)


def assemble_preview(main_preview_js: str, tasks_js: str):
    parts = [
        ("local-cache (no SW)", LOCAL_CACHE_NO_SW.strip()),
        ("i18n.js", (ROOT / "i18n.js").read_text(encoding="utf-8").strip()),
        ("flows.js", (ROOT / "flows.js").read_text(encoding="utf-8").strip()),
        ("beta UI override", BETA_OVERRIDE_JS.strip()),
        ("subscriptions.js", (ROOT / "subscriptions.js").read_text(encoding="utf-8").strip()),
        ("banners.js", (ROOT / "banners.js").read_text(encoding="utf-8").strip()),
        ("banner UI override", BANNER_OVERRIDE_JS.strip()),
        ("catalog.js", (ROOT / "catalog.js").read_text(encoding="utf-8").strip()),
        ("demo catalog override", DEMO_CATALOG_OVERRIDE_JS.strip()),
        ("controls.js", (ROOT / "controls.js").read_text(encoding="utf-8").strip()),
        ("rewards.js", (ROOT / "rewards.js").read_text(encoding="utf-8").strip()),
    ]
    bundle = "\n\n".join(f"/* === {name} === */\n{code}" for name, code in parts) + "\n"
    OUT_BUNDLE.write_text(bundle, encoding="utf-8", newline="\n")

    html_doc = f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://telegram.org https://sad.adsgram.ai; style-src 'self' 'unsafe-inline' https:; img-src 'self' blob: data: https:; media-src 'self' blob: https:; frame-src 'self' https:; font-src 'self' data: https:; connect-src https:; base-uri 'none'; form-action 'none'">
<meta name="golka-cache-version" content="tg-preview-{PREVIEW_VER}">
{PREPAINT_HEAD_JS}
<title>Golka GTB · Превью дизайна Telegram</title>
<script src="https://telegram.org/js/telegram-web-app.js" async id="tg-sdk"></script>
<script src="https://sad.adsgram.ai/js/sad.min.js" async></script>
<link rel="stylesheet" href="tg-theme.css?v={PREVIEW_VER}">
</head>
<body>
{HTML_BODY_SHARED}

<script>
{main_preview_js}
</script>
<script>
{tasks_js}
</script>
<script src="tg-bundle.js?v={PREVIEW_VER}"></script>
</body>
</html>
"""
    OUT_HTML.write_text(html_doc, encoding="utf-8", newline="\n")

    # Build preview legacy.html without Service Worker registration
    legacy_prod = (ROOT / "legacy.html").read_text(encoding="utf-8")
    legacy_preview = re.sub(
        r'<script src="local-cache\.js\?v=[^"]*"></script>',
        lambda _: f"<script>\n{LOCAL_CACHE_NO_SW.strip()}\n</script>",
        legacy_prod,
        count=1,
    )
    legacy_preview = re.sub(r'\?v=(?:[0-9a-f]{16}|BUILD)\b', f'?v={PREVIEW_VER}', legacy_preview)
    shutil.copyfile(ROOT / "i18n.js", OUT_DIR / "i18n.js")
    shutil.copyfile(ROOT / "rewards.js", OUT_DIR / "rewards.js")
    OUT_LEGACY_HTML.write_text(legacy_preview, encoding="utf-8", newline="\n")
    return bundle


def assemble_production(main_prod_js: str, tasks_js: str):
    shutil.copyfile(OUT_DIR / "tg-theme.css", PROD_CSS)

    overrides = "\n\n".join([
        f"/* === {name} === */\n{code}"
        for name, code in [
            ("banner UI override", BANNER_OVERRIDE_JS.strip()),
            ("demo catalog override", DEMO_CATALOG_OVERRIDE_JS.strip()),
        ]
    ]) + "\n"
    PROD_OVERRIDES.write_text(overrides, encoding="utf-8", newline="\n")

    prod_html = f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#000000">
<meta name="color-scheme" content="dark">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://telegram.org https://sad.adsgram.ai; style-src 'self' 'unsafe-inline' https:; img-src 'self' blob: data: https:; media-src 'self' blob: https:; frame-src 'self' https:; font-src 'self' data: https:; connect-src https:; base-uri 'none'; form-action 'none'">
<meta name="golka-cache-version" content="BUILD">
{PREPAINT_HEAD_JS}
<script src="local-cache.js?v=BUILD"></script>
<title>Golka GTB · Мини-приложение</title>
<script src="https://telegram.org/js/telegram-web-app.js" async id="tg-sdk"></script>
<script src="https://sad.adsgram.ai/js/sad.min.js" async></script>
<link rel="stylesheet" href="tg-theme.css?v=BUILD">
</head>
<body>
{HTML_BODY_SHARED}

<script>
{main_prod_js}
</script>
<script src="i18n.js?v=BUILD"></script>
<script src="flows.js?v=BUILD"></script>
<script>
{BETA_OVERRIDE_JS.strip()}

{tasks_js}
</script>
<script src="subscriptions.js?v=BUILD"></script>
<script src="banners.js?v=BUILD"></script>
<script src="catalog.js?v=BUILD"></script>
<script src="controls.js?v=BUILD"></script>
<script src="rewards.js?v=BUILD"></script>
<script src="tg-overrides.js?v=BUILD"></script>
</body>
</html>
"""
    PROD_HTML.write_text(prod_html, encoding="utf-8", newline="\n")
    return overrides


if __name__ == "__main__":
    main_preview_js, main_prod_js, tasks_js = build_shared_scripts()
    bundle = assemble_preview(main_preview_js, tasks_js)
    overrides = assemble_production(main_prod_js, tasks_js)
    print(f"Built preview: {OUT_BUNDLE.name} ({len(bundle)} chars), {OUT_HTML.name} ({OUT_HTML.stat().st_size} bytes), {OUT_LEGACY_HTML.name} ({OUT_LEGACY_HTML.stat().st_size} bytes)")
    print(f"Built production: {PROD_CSS.name} ({PROD_CSS.stat().st_size} bytes), {PROD_OVERRIDES.name} ({len(overrides)} chars), {PROD_HTML.name} ({PROD_HTML.stat().st_size} bytes)")
    with tempfile.TemporaryDirectory() as tmp:
        checks = [
            ("tg-bundle.js", bundle),
            ("tg-overrides.js", overrides),
            ("preview-main.js", main_preview_js),
            ("prod-main.js", main_prod_js),
            ("tasks.js", tasks_js),
            ("beta-override.js", BETA_OVERRIDE_JS),
        ]
        for name, code in checks:
            p = Path(tmp) / name
            p.write_text(code, encoding="utf-8")
            subprocess.run(["node", "--check", str(p)], check=True)
    print("node --check PASSED for all generated JS bundles and inline scripts")
