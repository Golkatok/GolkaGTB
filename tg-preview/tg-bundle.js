/* === local-cache (no SW) === */
/* Scoped media cache without Service Worker registration so /tg-preview/ never caches stale preview builds. */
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
})();

/* === flows.js === */
/* Restricted block automations and account-bound CAPTCHA. No code evaluation. */
const betaState={catalog:null,draft:null,active:null,range:null,palette:'triggers',captchaChat:null,captchaData:null};
const betaTriggers={message_text:'Если кто-то написал текст',time:'Когда наступит время',channel_post:'При новом посте в подключённом канале',reply_to_user:'Когда на сообщение участника отвечают',reply_from_user:'Когда участник отвечает на сообщение'};
const betaActions={send:'Написать',reply:'Написать в ответ на сообщение',comment:'Написать комментарий под постом'};
const betaInserts={last_post:'Последний пост канала',last_message:'Последнее сообщение чата',last_voice:'Последнее голосовое'};
function betaButtons(){return manager()?`${state.data.group.paid?`<button class="feature-card" data-beta="scripts"><span class="feature-icon">${icon('settings')}</span><strong>Скрипты <span class="beta-badge">Бета</span></strong><small>Триггеры, действия и вставки</small></button>`:''}<button class="feature-card" data-beta="captcha-settings"><span class="feature-icon">${icon('shield')}</span><strong>Капча</strong><small>Проверка новых участников</small></button>`:''}
async function betaScripts(){if(!manager())return;sheet('Скрипты · Бета','<div class="loading"><div class="loader"></div></div>');try{const d=await request('/groups/'+state.group+'/scripts');betaState.catalog=d;sheet('Скрипты · Бета',`<p class="caption">Один триггер запускает цепочку действий. До 20 скриптов и 10 действий в каждом. Не более 10 отправок в минуту на группу.</p><div class="dialog-actions"><button class="btn primary" data-beta="new">Создать скрипт</button><button class="btn secondary" data-beta="channel">${d.channel?'Канал подключён':'Подключить канал'}</button></div><div class="beta-script-list">${d.scripts.length?d.scripts.map(s=>`<button class="row" data-beta="edit" data-id="${s.id}"><span class="row-body"><strong>${esc(s.name)}</strong><small>${s.enabled?'Включён':'Выключен'} · ${esc(betaTriggers[s.trigger.type])}${s.last_error?'<br>'+esc(s.last_error):''}</small></span><span>›</span></button>`).join(''):empty('Скриптов пока нет. Соберите первый из блоков.','settings')}</div>${d.runs.length?`<h3 style="margin-top:24px">Последние запуски</h3>${d.runs.slice(0,8).map(r=>`<div class="row"><div class="row-body"><strong>${esc(r.name)}</strong><small>${esc({done:'Выполнен',pending:'В очереди',sending:'Отправляется',failed:'Ошибка',uncertain:'Нет подтверждения доставки',cancelled:'Отменён'}[r.state]||r.state)} · ${fmtDate(r.created)}${r.error?'<br>'+esc(r.error):''}</small></div></div>`).join('')}`:''}`)}catch(e){sheet('Скрипты',empty(e.message))}}
function betaText(node){let text='';for(const child of node.childNodes){if(child.nodeType===3)text+=child.textContent;else if(child.dataset?.insert)text+='{{'+child.dataset.insert+'}}';else if(child.nodeName==='BR')text+='\n';else text+=(text&&!text.endsWith('\n')&&child.nodeName==='DIV'?'\n':'')+betaText(child)}return text}
function betaHTML(text){return text.split(/(\{\{(?:last_post|last_message|last_voice)\}\})/g).map(part=>{const m=part.match(/^\{\{(.*)\}\}$/);return m?`<span contenteditable="false" class="insert-chip" data-insert="${m[1]}">${betaInserts[m[1]]}</span>`:esc(part).replace(/\n/g,'<br>')}).join('')}
function betaCapture(){const d=betaState.draft;if(!d||!document.getElementById('block-name'))return;d.name=document.getElementById('block-name').value;d.enabled=document.getElementById('block-enabled').checked;if(d.trigger){if(d.trigger.type==='time'){d.trigger.time=document.getElementById('block-time').value;d.trigger.zone=document.getElementById('block-city').value}else if(d.trigger.type==='message_text'){d.trigger.text=document.getElementById('block-trigger-text').value;d.trigger.match=document.getElementById('block-trigger-match').value}else if(['reply_to_user','reply_from_user'].includes(d.trigger.type))d.trigger.user=document.getElementById('block-user').value}document.querySelectorAll('[data-block-text]').forEach(el=>{d.actions[Number(el.dataset.blockText)].text=betaText(el)});document.querySelectorAll('[data-block-ref]').forEach(el=>{d.actions[Number(el.dataset.blockRef)].ref=el.value})}
function betaEditor(){const d=betaState.draft,c=betaState.catalog;betaState.active=null;betaState.range=null;const trig=d.trigger;sheet('Конструктор · Бета',`<form id="block-script-form"><label class="field-label" for="block-name">Название скрипта</label><input id="block-name" maxlength="80" value="${esc(d.name)}" placeholder="Например: вечернее напоминание" required><div class="block-palette-tabs">${[['triggers','Триггеры'],['actions','Действия'],['inserts','Вставки']].map(([key,label])=>`<button type="button" data-beta="palette" data-tab="${key}" aria-pressed="${betaState.palette===key}">${label}</button>`).join('')}</div><div class="block-palette">${betaState.palette==='triggers'?Object.entries(betaTriggers).map(([key,label])=>`<button class="palette-block trigger" type="button" draggable="false" data-beta="trigger" data-kind="${key}">${label}</button>`).join(''):betaState.palette==='actions'?Object.entries(betaActions).map(([key,label])=>`<button class="palette-block action" type="button" draggable="false" data-beta="add-action" data-kind="${key}">${label}</button>`).join(''):Object.entries(betaInserts).map(([key,label])=>`<button class="insert-chip" type="button" draggable="false" data-beta="insert" data-kind="${key}">${label}</button>`).join('')}</div><p class="caption">Перетаскивайте блоки из палитры. Порядок действий меняется за ручку ⠿ — мышью или пальцем. Триггер всегда первый. Вставки переносятся в поле текста.</p><div class="block-workspace" id="block-workspace">${trig?`<section class="script-block trigger"><strong>${betaTriggers[trig.type]}</strong>${trig.type==='time'?`<div class="block-inline"><input id="block-time" aria-label="Время" type="time" value="${esc(trig.time||'09:00')}" required><input id="block-city" aria-label="Город или часовой пояс" list="block-zones" placeholder="Город или Europe/Warsaw" value="${esc(c.cities.find(v=>v.zone===trig.zone)?.label||trig.zone||'Варшава')}" required></div><datalist id="block-zones">${c.cities.map(x=>`<option value="${esc(x.label)}">${esc(x.zone)}</option>`).join('')}${c.timezones.map(z=>`<option value="${esc(z)}"></option>`).join('')}</datalist><small>Каждый день по местному времени. Переход на летнее время учитывается.</small>`:trig.type==='message_text'?`<input id="block-trigger-text" aria-label="Текст триггера" value="${esc(trig.text||'')}" placeholder="Например: привет" maxlength="1000" required><select id="block-trigger-match" aria-label="Способ сравнения"><option value="exact" ${trig.match==='contains'?'':'selected'}>Сообщение совпадает с текстом</option><option value="contains" ${trig.match==='contains'?'selected':''}>Сообщение содержит текст</option></select><small>Без учёта регистра. Сообщения ботов не запускают скрипт.</small>`:trig.type==='channel_post'?'<small>Канал должен быть подключён к этой группе.</small>':`<input id="block-user" aria-label="Участник" value="${esc(trig.user||'')}" placeholder="@username или ID" maxlength="64" required><small>${trig.type==='reply_to_user'?'Кто-то отвечает на сообщение выбранного участника.':'Выбранный участник отвечает на любое сообщение.'}</small>`}</section>`:'<div class="block-empty">Добавьте один триггер сверху</div>'}${d.actions.map((a,i)=>`<section class="script-block action" draggable="false" data-action-index="${i}"><div class="block-title"><button class="block-drag-handle" type="button" data-block-drag="${i}" aria-label="Перетащить действие ${i+1}">⠿</button><strong>${i+1}. ${betaActions[a.type]}</strong><span><button type="button" data-beta="up" data-index="${i}" aria-label="Переместить вверх" ${i?'':'disabled'}>↑</button><button type="button" data-beta="down" data-index="${i}" aria-label="Переместить вниз" ${i+1<d.actions.length?'':'disabled'}>↓</button><button type="button" data-beta="remove" data-index="${i}" aria-label="Удалить действие">×</button></span></div><div class="block-text" data-block-text="${i}" contenteditable="true" role="textbox" aria-label="Текст действия ${i+1}" aria-multiline="true" spellcheck="true">${betaHTML(a.text||'')}</div>${a.type!=='send'?`<label class="caption">${a.type==='comment'?'Под каким постом':'На какое сообщение'}</label><select data-block-ref="${i}">${(a.type==='comment'?[['last_post','Последний пост канала'],...(trig?.type==='channel_post'?[['event','Пост события']]:[])]:[['event','Сообщение события'],['last_message','Последнее сообщение'],['last_voice','Последнее голосовое'],['last_post','Последний пост канала']]).map(([v,t])=>`<option value="${v}" ${a.ref===v?'selected':''}>${t}</option>`).join('')}</select>`:''}</section>`).join('')}${!d.actions.length?'<div class="block-empty">Добавьте действия из палитры</div>':''}</div><label class="block-enable"><input type="checkbox" id="block-enabled" ${d.enabled?'checked':''}> Включить скрипт после сохранения</label><p class="caption">Без галочки скрипт сохраняется выключенным. Вставка поста без другого текста копирует исходный пост; голосовая вставка отправляет аудио. Данные появляются после новых сообщений и постов.</p><p class="commerce-error" id="block-error" hidden></p><div class="dialog-actions"><button class="btn secondary" type="button" data-beta="scripts">Назад</button>${d.id?'<button class="btn danger" type="button" data-beta="delete">Удалить</button>':''}<button class="btn primary" type="submit">Сохранить</button></div></form>`)}
function betaInsert(key){const el=betaState.active;if(!el?.isConnected){toast('Сначала нажмите поле текста нужного действия');return}el.focus();const node=document.createElement('span');node.className='insert-chip';node.contentEditable='false';node.dataset.insert=key;node.textContent=betaInserts[key];let range=betaState.range;if(!range||!el.contains(range.commonAncestorContainer)){range=document.createRange();range.selectNodeContents(el);range.collapse(false)}range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);betaState.range=range.cloneRange()}
async function captchaSettings(){if(!manager())return;sheet('Капча','<div class="loading"><div class="loader"></div></div>');try{const d=await request('/groups/'+state.group+'/captcha-settings');sheet('Капча',`<p>Пазл с ползунком для новых участников.</p><p class="caption">До проверки нельзя писать. На прохождение — 5 минут и 3 попытки. При неудаче участник удаляется, но может вступить снова. Успешная проверка даёт 6 месяцев доверия в этой группе. Затем капча появится при следующем сообщении или вступлении.</p>${d.available?`<form id="captcha-settings-form"><label class="block-enable"><input type="checkbox" name="enabled" ${d.enabled?'checked':''}> Включить капчу</label><p class="caption">Нужны права администратора и ограничения участников. Бот отправляет личное сообщение внутри группы. Если оно не доставлено, капча также открывается при запуске мини-приложения.</p><p class="caption">Ожидают проверки: ${d.pending}</p><button class="btn primary wide" type="submit">Сохранить</button></form>`:`<div class="note">Доступна со «Стандартный доступ»: на 20% дороже обычного доступа на тот же срок. Также входит в VIP и VIP+.</div><button class="btn primary wide" data-action="bot" data-arg="access">Выбрать доступ</button>`}<p class="caption" style="margin-top:20px">Постоянная ссылка на капчу этой группы — её можно закрепить для новичков:</p><input readonly value="${esc(d.link)}" aria-label="Ссылка на капчу">`)}catch(e){sheet('Капча',empty(e.message))}}
let captchaTimer=null,captchaPoll=null;
async function openCaptcha(chat){betaState.captchaChat=chat;document.querySelector('.bottom-nav').hidden=true;document.getElementById('group-picker').hidden=true;try{const d=await request('/captcha/'+chat);drawCaptcha(d)}catch(e){main.innerHTML=empty(e.message,'shield')}}
function drawCaptcha(d){clearInterval(captchaTimer);clearTimeout(captchaPoll);betaState.captchaData=d;const title=`<h2>Проверка участника</h2><p class="caption">${esc(d.group||'')}</p>`;if(d.state!=='pending'){const texts={passed:'Готово! Теперь можно писать в группе.',releasing:'Пазл собран. Возвращаем право писать…',restricting:'Подготавливаем проверку…',failed:'Попытки закончились. После удаления из группы можно вступить и попробовать снова.',expired:'Время вышло. Можно вступить в группу и попробовать снова.',unbanning:'Проверка не пройдена. Разрешаем повторное вступление…',cancelled:'Проверка отменена. Если ограничение ещё действует, обратитесь к администратору.'};main.innerHTML=`<div class="captcha-page">${title}<div class="card">${esc(texts[d.state]||'Проверка завершена.')}</div>${d.state==='passed'?'<button class="btn primary wide" data-beta="normal-app">Открыть приложение</button>':''}</div>`;if(['releasing','restricting','unbanning'].includes(d.state))captchaPoll=setTimeout(()=>openCaptcha(betaState.captchaChat),1500);return}main.innerHTML=`<div class="captcha-page">${title}<div class="card"><p>Сдвиньте ползунок, чтобы фрагмент совпал с пустым местом.</p><div class="captcha-picture" id="captcha-picture"><img class="captcha-background" alt="Картинка с пустым местом для фрагмента" src="data:image/png;base64,${esc(d.background)}"><img id="captcha-piece" class="captcha-piece" draggable="false" alt="Перетаскиваемый фрагмент" src="data:image/png;base64,${esc(d.piece)}"></div><label class="field-label" for="captcha-slider">Передвинуть фрагмент</label><input id="captcha-slider" type="range" min="0" max="276" step="1" value="0"><div class="captcha-count"><span>Попыток: ${d.remaining_attempts}</span><span id="captcha-time"></span></div><button id="captcha-submit" class="btn primary wide" data-beta="solve" disabled>Проверить</button><p class="commerce-error" id="captcha-error" hidden></p></div>${bannerSlot()}<p class="caption">Проверка доступна только вашему Telegram-аккаунту. Обновление страницы не добавляет попыток.</p></div>`;hydrateBanners(betaState.captchaChat);const until=performance.now()+Math.max(0,d.expires-(d.server_now||Date.now()/1000))*1000;const tick=()=>{const left=(until-performance.now())/1000;const label=document.getElementById('captcha-time');if(label)label.textContent=duration(left);if(left<=0){clearInterval(captchaTimer);openCaptcha(betaState.captchaChat)}};tick();captchaTimer=setInterval(tick,1000);const piece=document.getElementById('captcha-piece'),slider=document.getElementById('captcha-slider');let drag=null;piece.addEventListener('pointerdown',e=>{drag={at:e.clientX,x:Number(slider.value)};piece.setPointerCapture(e.pointerId);e.preventDefault()});piece.addEventListener('pointermove',e=>{if(!drag)return;const scale=document.getElementById('captcha-picture').clientWidth/320;slider.value=Math.max(0,Math.min(276,drag.x+(e.clientX-drag.at)/scale));moveCaptcha()});piece.addEventListener('pointerup',()=>drag=null);piece.addEventListener('pointercancel',()=>drag=null)}
function moveCaptcha(){const slider=document.getElementById('captcha-slider');if(!slider)return;document.getElementById('captcha-piece').style.left=(Number(slider.value)/320*100)+'%';document.getElementById('captcha-submit').disabled=Number(slider.value)===0}
document.addEventListener('input',e=>{if(e.target.id==='captcha-slider')moveCaptcha()});
document.addEventListener('focusin',e=>{if(e.target.matches('[data-block-text]'))betaState.active=e.target});
for(const event of ['keyup','mouseup'])document.addEventListener(event,()=>{const selection=getSelection();if(betaState.active&&selection.rangeCount&&betaState.active.contains(selection.anchorNode))betaState.range=selection.getRangeAt(0).cloneRange()});
document.addEventListener('paste',e=>{const el=e.target.closest('[data-block-text]');if(!el)return;e.preventDefault();const text=e.clipboardData.getData('text/plain');const selection=getSelection();if(selection.rangeCount){const range=selection.getRangeAt(0);range.deleteContents();const node=document.createTextNode(text);range.insertNode(node);range.setStartAfter(node);range.collapse(true);selection.removeAllRanges();selection.addRange(range)}});
let betaBlockDrag=null,betaBlockSuppress=0;
function betaDragTarget(d){const hit=document.elementFromPoint(d.x,d.y);document.querySelectorAll('.block-drop-before,.block-drop-after').forEach(el=>el.classList.remove('block-drop-before','block-drop-after'));const workspace=hit?.closest('#block-workspace');d.target=workspace;d.textTarget=hit?.closest('[data-block-text]');d.to=betaState.draft?.actions.length||0;if(!workspace)return;if(d.mode==='reorder'||d.mode==='add-action'){const blocks=[...workspace.querySelectorAll('[data-action-index]')];const before=blocks.find(el=>d.y<el.getBoundingClientRect().top+el.getBoundingClientRect().height/2);if(before){d.to=Number(before.dataset.actionIndex);before.classList.add('block-drop-before')}else blocks.at(-1)?.classList.add('block-drop-after')}workspace.classList.toggle('block-drop-active',true)}
function betaDragFrame(){const d=betaBlockDrag;if(!d?.active)return;const body=document.getElementById('dialog'),r=body.getBoundingClientRect();if(d.y<r.top+55)body.scrollTop-=12;else if(d.y>r.bottom-55)body.scrollTop+=12;document.querySelector('#block-workspace')?.classList.remove('block-drop-active');betaDragTarget(d);d.raf=requestAnimationFrame(betaDragFrame)}
function betaDragEnd(apply){const d=betaBlockDrag;if(!d)return;if(apply&&d.active)betaDragTarget(d);betaBlockDrag=null;cancelAnimationFrame(d.raf);d.ghost?.remove();document.querySelectorAll('.block-drop-before,.block-drop-after,.block-drop-active,.block-drag-source').forEach(el=>el.classList.remove('block-drop-before','block-drop-after','block-drop-active','block-drag-source'));document.body.classList.remove('block-dragging');if(!d.active)return;betaBlockSuppress=performance.now()+400;if(!apply||!d.target?.isConnected)return;betaCapture();if(d.mode==='insert'){if(d.textTarget){betaState.active=d.textTarget;const range=document.caretRangeFromPoint?.(d.x,d.y);betaState.range=range&&d.textTarget.contains(range.commonAncestorContainer)?range:null;betaInsert(d.kind)}else toast('Перетащите вставку в поле текста');return}if(d.mode==='trigger')betaState.draft.trigger={type:d.kind,time:'09:00',zone:'Europe/Warsaw',user:'',text:'',match:'exact'};else if(d.mode==='add-action'){if(betaState.draft.actions.length>=10){toast('Не более 10 действий');return}betaState.draft.actions.splice(d.to,0,{type:d.kind,text:'',ref:d.kind==='comment'?'last_post':'event'})}else if(d.mode==='reorder'){const [item]=betaState.draft.actions.splice(d.index,1);betaState.draft.actions.splice(d.to-(d.index<d.to?1:0),0,item)}const scroll=document.getElementById('dialog').scrollTop;betaEditor();document.getElementById('dialog').scrollTop=scroll}
document.addEventListener('pointerdown',e=>{const handle=e.target.closest('[data-block-drag]'),palette=e.target.closest('.block-palette [data-kind]');if((!handle&&!palette)||e.button!==0||betaBlockDrag)return;const source=handle||palette;betaBlockDrag={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,source,mode:handle?'reorder':palette.dataset.beta,index:handle?Number(handle.dataset.blockDrag):null,kind:palette?.dataset.kind,active:false}});
document.addEventListener('pointermove',e=>{const d=betaBlockDrag;if(!d||e.pointerId!==d.pointer)return;d.x=e.clientX;d.y=e.clientY;if(!d.active){if(Math.hypot(d.x-d.startX,d.y-d.startY)<6)return;d.active=true;d.source.setPointerCapture(e.pointerId);d.source.classList.add('block-drag-source');d.ghost=document.createElement('div');d.ghost.className='block-drag-ghost';d.ghost.textContent=d.mode==='reorder'?betaActions[betaState.draft.actions[d.index].type]:d.source.textContent;document.body.append(d.ghost);document.body.classList.add('block-dragging');betaDragFrame()}e.preventDefault();d.ghost.style.left=(d.x+12)+'px';d.ghost.style.top=(d.y+12)+'px'}, {passive:false});
document.addEventListener('pointerup',e=>{if(e.pointerId===betaBlockDrag?.pointer)betaDragEnd(true)});
document.addEventListener('pointercancel',e=>{if(e.pointerId===betaBlockDrag?.pointer)betaDragEnd(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')betaDragEnd(false)});
document.addEventListener('click',e=>{if(performance.now()<betaBlockSuppress){e.preventDefault();e.stopImmediatePropagation()}},true);
document.addEventListener('click',async e=>{const b=e.target.closest('[data-beta]');if(!b)return;try{const op=b.dataset.beta;if(op==='scripts')return await betaScripts();if(op==='captcha-settings')return await captchaSettings();if(op==='normal-app'){document.querySelector('.bottom-nav').hidden=false;return init()}if(op==='solve'){b.disabled=true;try{const d=await request('/captcha/'+betaState.captchaChat,{method:'POST',body:JSON.stringify({nonce:betaState.captchaData.nonce,x:Number(document.getElementById('captcha-slider').value)})});drawCaptcha(d);if(d.state==='pending'){document.getElementById('captcha-error').hidden=false;document.getElementById('captcha-error').textContent='Фрагмент не совпал. Попробуйте ещё раз.'}}catch(error){toast(error.message);b.disabled=false}return}if(op==='channel'){sheet('Подключить канал','<form id="block-channel-form"><p class="caption">Вы и бот должны быть администраторами канала. Канал должен быть связан с этой группой обсуждения.</p><label class="field-label" for="block-channel">Канал</label><input id="block-channel" placeholder="@username или ID" maxlength="64" required><button class="btn primary wide" type="submit">Подключить</button></form>');return}if(op==='new'){betaState.draft={name:'',trigger:null,actions:[],enabled:false};betaEditor();return}if(op==='edit'){betaState.draft=JSON.parse(JSON.stringify(betaState.catalog.scripts.find(x=>x.id===Number(b.dataset.id))));betaEditor();return}if(op==='delete'){if(!confirm('Удалить этот скрипт?'))return;await request('/groups/'+state.group+'/scripts',{method:'POST',body:JSON.stringify({action:'delete',id:betaState.draft.id})});return betaScripts()}if(op==='insert')return betaInsert(b.dataset.kind);betaCapture();if(op==='palette')betaState.palette=b.dataset.tab;else if(op==='trigger')betaState.draft.trigger={type:b.dataset.kind,time:'09:00',zone:'Europe/Warsaw',user:''};else if(op==='add-action'){if(betaState.draft.actions.length>=10){toast('Не более 10 действий');return}betaState.draft.actions.push({type:b.dataset.kind,text:'',ref:b.dataset.kind==='comment'?'last_post':'event'})}else{const i=Number(b.dataset.index);if(op==='remove')betaState.draft.actions.splice(i,1);if(op==='up'&&i>0)[betaState.draft.actions[i-1],betaState.draft.actions[i]]=[betaState.draft.actions[i],betaState.draft.actions[i-1]];if(op==='down'&&i+1<betaState.draft.actions.length)[betaState.draft.actions[i+1],betaState.draft.actions[i]]=[betaState.draft.actions[i],betaState.draft.actions[i+1]]}betaEditor()}catch(error){toast(error.message)}});
document.addEventListener('submit',async e=>{if(!['block-script-form','block-channel-form','captcha-settings-form'].includes(e.target.id))return;e.preventDefault();const b=e.target.querySelector('[type=submit]');b.disabled=true;try{if(e.target.id==='block-script-form'){betaCapture();await request('/groups/'+state.group+'/scripts',{method:'POST',body:JSON.stringify({...betaState.draft,action:'save'})});await betaScripts()}else if(e.target.id==='block-channel-form'){await request('/groups/'+state.group+'/scripts',{method:'POST',body:JSON.stringify({action:'channel',channel:document.getElementById('block-channel').value})});await betaScripts()}else{await request('/groups/'+state.group+'/captcha-settings',{method:'POST',body:JSON.stringify({enabled:e.target.elements.enabled.checked})});await captchaSettings()}toast('Сохранено')}catch(error){const area=document.getElementById('block-error');if(area){area.hidden=false;area.textContent=error.message}else toast(error.message)}finally{b.disabled=false}});
async function initBeta(){const start=tg?.initDataUnsafe?.start_param||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';const match=String(start).match(/^cp_([0-9]{1,16})$/);if(match){if(!auth){showError('Откройте капчу через Telegram.');return}return openCaptcha('-'+match[1])}if(auth){try{const pending=await request('/captcha',{timeoutMs:4500});if(pending.length)return openCaptcha(pending[0].chat)}catch{}}return init()}

/* === beta UI override === */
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

/* === subscriptions.js === */
const SUB_TIERS={standard:{name:'Обычный доступ',icon:'✨',items:['ИИ-модерация и общая база знаний','Функции платного доступа и скрипты · Бета']},standard_captcha:{name:'Стандартный доступ',icon:'⭐️',items:['Всё из обычного доступа','Капча-пазл и 6 месяцев доверия','Можно отключить все рассылки']},vip:{name:'VIP доступ',icon:'👑',items:['Платные функции, капча и отказ от рассылок','Посёлок с картой и развитием']},vipplus:{name:'VIP+ доступ',icon:'💎',items:['Всё из VIP','Чат DeepSeek для группы']}};
const AI_PLAN_NAMES={aichating_lite:'AIChating Lite',aichating_plus:'AIChating Plus',aichating_pro:'AIChating Pro',aichating_ultra:'AIChating Ultra',aichating_max:'AIChating Max',ai_month:'AIChating',ai_pro_month:'AIChating Pro (архив)',ds_pack:'Проверки модерации'};
function subscriptionView(p){const list=p.buttons?.flat()||[],page=p.page||{};const tiers=list.filter(b=>b.kind==='accessmode'&&b.tier),choices=list.filter(b=>b.subscription),starChoices=list.filter(b=>b.kind==='aistars'&&b.product),starts=list.filter(b=>b.kind==='accessplans'&&b.start_mode);if(!tiers.length&&!choices.length&&!starts.length)return false;state.panel=p;const balance=`<div class="sub-wallet"><span>Ваш баланс</span><strong>${money(state.data.wallet.energy)} ⚡</strong></div>`;
 if(tiers.length){sheet('Доступ для группы',`<p class="commerce-caption">${esc(state.data.group.title)}</p>${balance}<div class="subscription-tiers">${tiers.map(b=>{const t=SUB_TIERS[b.tier];return `<button class="subscription-tier" data-action="panel-step" data-arg="${esc(b.token)}"><span class="sub-tier-heading"><span>${t.icon} ${t.name}</span>${b.from_price!=null?`<strong>от ${money(b.from_price)} ⚡<small>/ месяц</small></strong>`:''}</span><ul>${t.items.map(x=>`<li>${esc(x)}</li>`).join('')}</ul><span class="sub-tier-next">Выбрать <span>›</span></span></button>`}).join('')}</div>${list.filter(b=>!tiers.includes(b)&&b.token).map(b=>btn(b.label,'panel-step',b.token,'secondary wide')).join('')}${subscriptionFooter(p)}`);return true}
 if(starts.length){const t=SUB_TIERS[starts[0].tier]||SUB_TIERS.standard;sheet(t.name,`<p class="commerce-caption">Когда начать действие тарифа?</p><div class="subscription-tiers">${starts.map(b=>`<button class="subscription-tier" data-action="panel-step" data-arg="${esc(b.token)}"><span class="sub-tier-heading">${b.start_mode==='now'?'Начать сразу':'После текущего доступа'}</span><p class="caption">${b.start_mode==='now'?'Новые функции станут доступны после покупки.':'Сначала используйте уже оплаченный срок, затем включится новый тариф.'}</p><span class="sub-tier-next">Выбрать <span>›</span></span></button>`).join('')}</div>${subscriptionFooter(p)}`);return true}
 const q=choices[0].subscription,isAI=q.operation==='ai',t=SUB_TIERS[q.tier]||SUB_TIERS.standard,name=isAI?(AI_PLAN_NAMES[q.product]||'AIChating'):t.name;const base=choices.find(b=>b.subscription.months===1)?.subscription.price;const starBtns=starChoices.length?`<h3 class="sub-term-title">Или за звёзды ⭐</h3><div class="subscription-plans">${starChoices.map(b=>`<button class="subscription-plan" data-action="panel-step" data-arg="${esc(b.token)}"><span>${b.product==='ds_pack'?'1 000 проверок':b.months+' '+(b.months===1?'месяц':b.months<5?'месяца':'месяцев')}</span><strong>${b.stars_price!=null?money(b.stars_price):esc(b.label)} <small>⭐</small></strong></button>`).join('')}</div>`:'';sheet(name,`<div class="sub-plan-heading"><span class="sub-plan-icon">${isAI?'💭':t.icon}</span><div><h3>${name}</h3><p class="caption">${esc(state.data.group.title)}</p></div></div>${balance}<p class="caption">${isAI?(q.product==='ds_pack'?'Пакет из 1 000 проверок сообщений.':'Общий лимит (месяц · неделя · 5 часов) чата, задач и изображений.'):(q.start_mode==='after'?'Начало — после текущего доступа.':'Начало — сразу после покупки.')}</p><h3 class="sub-term-title">Выберите срок (⚡)</h3><div class="subscription-plans">${choices.map(b=>{const v=b.subscription,m=v.months,discount=base&&m>1?Math.round((1-v.price/(base*m))*100):0;return `<button class="subscription-plan" data-action="panel-step" data-arg="${esc(b.token)}"><span>${v.product==='ds_pack'?'1 000 проверок':m?m+' '+(m===1?'месяц':m<5?'месяца':'месяцев'):'Бессрочно'}</span><strong>${money(v.price)} <small>⚡</small></strong>${m>0&&v.product!=='ds_pack'?`<small>${money(Math.round(v.price/m*100)/100)} ⚡ / месяц</small>`:'<small>Один платёж</small>'}${discount>0?`<em>Выгода ${discount}%</em>`:''}</button>`}).join('')}</div>${starBtns}<p class="banner-hint">${isAI?'Покупка относится к выбранной группе.':'Цена рассчитана для числа участников группы.'} Итог — на следующем шаге.</p>${subscriptionFooter(p)}`);return true}

/* === banners.js === */
/* Bounded 21:9 document editor. No arbitrary HTML, scripts or remote media URLs. */
const bannerState={editor:null,selected:null,undo:[],redo:[],urls:new Map(),inflight:new Map(),dirty:false};
const bannerClone=x=>JSON.parse(JSON.stringify(x));
function bannerSlot(){return '<section class="banner-slot" data-banner-slot></section>'}
function bannerMarkdown(text){
 const code=[];let s=esc(text).replace(/`([^`\n]+)`/g,(_,v)=>{code.push('<code>'+v+'</code>');return '\u0001'+(code.length-1)+'\u0001'});
 s=s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,(_,label,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+label+'</a>');
 s=s.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_\n]+)__/g,'<u>$1</u>').replace(/~~([^~\n]+)~~/g,'<s>$1</s>').replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g,'<em>$1</em>');
 return s.replace(/\u0001(\d+)\u0001/g,(_,n)=>code[Number(n)]||'').replace(/\n/g,'<br>');
}
const BANNER_FONTS={system:{label:'По умолчанию',css:'system-ui,sans-serif'},sans:{label:'Простой',family:'GolkaBannerSans',css:'GolkaBannerSans,sans-serif'},serif:{label:'Книжный',family:'GolkaBannerSerif',css:'GolkaBannerSerif,serif'},mono:{label:'Моноширинный',family:'GolkaBannerMono',css:'GolkaBannerMono,monospace'},uploaded:{label:'Из файла',css:'system-ui,sans-serif'},custom:{label:'По ссылке',css:'system-ui,sans-serif'},condensed:{label:'Узкий',family:'GolkaBannerCondensed',css:'GolkaBannerCondensed,sans-serif'}};
const bannerFontLoads=new Map();
const bannerCustomFamilies=new Map();
function bannerFontFamily(element){if(element.font==='uploaded')return /^[a-f0-9]{32}$/.test(element.fontMedia||'')?'GolkaFile'+element.fontMedia+',sans-serif':BANNER_FONTS.system.css;if(element.font!=='custom')return BANNER_FONTS[element.font||'system']?.css||BANNER_FONTS.system.css;const url=element.fontUrl||'';if(!bannerCustomFamilies.has(url))bannerCustomFamilies.set(url,'GolkaCustom'+bannerCustomFamilies.size);return bannerCustomFamilies.get(url)+',sans-serif'}
function bannerCustomFont(url){const key='custom:'+url;if(bannerFontLoads.has(key))return bannerFontLoads.get(key);const task=(async()=>{let parsed;try{parsed=new URL(url)}catch{throw Error('Укажите прямую HTTPS-ссылку на WOFF2, WOFF, TTF или OTF.')}if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Для шрифта нужна HTTPS-ссылка без логина и пароля.');const response=await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('Не удалось скачать шрифт. Проверьте ссылку.');const max=2*1024*1024;if(Number(response.headers.get('content-length'))>max){response.body?.cancel();throw Error('Шрифт должен быть не больше 2 МБ.')}const reader=response.body.getReader(),chunks=[];let size=0;try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Шрифт должен быть не больше 2 МБ.');chunks.push(value)}}catch(error){await reader.cancel();throw error}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}const family=bannerFontFamily({font:'custom',fontUrl:url}).split(',')[0];const face=await new FontFace(family,bytes.buffer).load();document.fonts.add(face)})();bannerFontLoads.set(key,task);task.catch(()=>bannerFontLoads.delete(key));return task}
function bannerUploadedFont(media,base){if(!/^[a-f0-9]{32}$/.test(media||''))return Promise.reject(Error('Загрузите файл шрифта.'));const key='uploaded:'+media;if(bannerFontLoads.has(key))return bannerFontLoads.get(key);const task=(async()=>{const path=API_BASE+'/miniapp/v1'+base+'/media/'+media;const fetchFont=()=>fetch(path,{headers:{Authorization:'tma '+auth},cache:'no-store',signal:AbortSignal.timeout(18000)});let bytes;if(window.GolkaCache)bytes=await (await GolkaCache.blob('font',path,fetchFont,{ttl:7*86400000,max:2*1024*1024})).arrayBuffer();else{const response=await fetchFont();if(!response.ok)throw Error('Не удалось загрузить файл шрифта.');bytes=await response.arrayBuffer();}const face=await new FontFace('GolkaFile'+media,bytes).load();document.fonts.add(face)})();bannerFontLoads.set(key,task);task.catch(()=>bannerFontLoads.delete(key));return task}
function bannerLoadFont(key,url,media,base){if(key==='uploaded')return media?bannerUploadedFont(media,base):Promise.resolve();if(key==='custom')return url?bannerCustomFont(url):Promise.resolve();const f=BANNER_FONTS[key];if(!f?.family)return Promise.resolve();if(bannerFontLoads.has(key))return bannerFontLoads.get(key);const promise=new Promise((resolve,reject)=>{const link=document.createElement('link');link.rel='stylesheet';link.href='banner-font-'+key+'.css?v='+(window.GolkaCache?.version||'050font1');const timer=setTimeout(()=>reject(Error('Font timeout')),10000);link.onload=async()=>{try{await document.fonts.load('24px '+f.family);clearTimeout(timer);resolve()}catch(e){clearTimeout(timer);reject(e)}};link.onerror=()=>{clearTimeout(timer);reject(Error('Font unavailable'))};document.head.append(link)});bannerFontLoads.set(key,promise);return promise}
function bannerNodes(doc,editing=false){return doc.elements.map(e=>`<div class="banner-element" ${e.kind==='text'?`data-banner-font="${esc(e.font||'system')}" ${e.font==='uploaded'?`data-banner-font-media="${esc(e.fontMedia||'')}"`:''} ${e.font==='custom'?`data-banner-font-url="${esc(e.fontUrl||'')}"`:''}`:''} ${editing?`data-banner-element="${esc(e.id)}"`:''} style="left:${Number(e.x)}%;top:${Number(e.y)}%;width:${Number(e.w)}%;height:${Number(e.h)}%;transform:rotate(${Number(e.rotation)}deg);${e.kind==='text'?`font-family:${bannerFontFamily(e)};font-size:calc(${Number(e.fontSize)}px * var(--banner-scale,1));color:${esc(e.color)};text-align:${esc(e.align)};`:''}">${e.kind==='text'?bannerMarkdown(e.text):e.kind==='video'?`<video data-banner-media="${esc(e.media)}" muted autoplay loop playsinline preload="metadata" style="object-fit:${esc(e.fit)}"></video>`:`<img data-banner-media="${esc(e.media)}" draggable="false" alt="" style="object-fit:${esc(e.fit)}">`}</div>`).join('')}
// Lay media out at its displayed size; scaling a whole video layer can leave a compositor seam.
function bannerScale(container){const scene=container.querySelector('.banner-scene');if(scene)scene.style.setProperty('--banner-scale',scene.getBoundingClientRect().width/840)}
const bannerResize=new ResizeObserver(entries=>entries.forEach(e=>bannerScale(e.target)));
async function bannerMediaURL(path){if(bannerState.urls.has(path))return bannerState.urls.get(path);if(bannerState.inflight.has(path))return bannerState.inflight.get(path);const task=(async()=>{const fetchMedia=()=>fetch(API_BASE+'/miniapp/v1'+path,{headers:{Authorization:'tma '+auth},cache:'no-store',signal:AbortSignal.timeout(18000)});const blob=window.GolkaCache?await GolkaCache.blob('banner',API_BASE+'/miniapp/v1'+path,fetchMedia):await (await fetchMedia()).blob();const url=URL.createObjectURL(blob);bannerState.urls.set(path,url);while(bannerState.urls.size>32){const [old,v]=bannerState.urls.entries().next().value;URL.revokeObjectURL(v);bannerState.urls.delete(old)}return url})();bannerState.inflight.set(path,task);try{return await task}finally{bannerState.inflight.delete(path)}}
async function bannerHydrateMedia(container,base){container._bannerFontsReady=false;const fonts=await Promise.allSettled([...container.querySelectorAll('[data-banner-font]')].map(e=>bannerLoadFont(e.dataset.bannerFont,e.dataset.bannerFontUrl,e.dataset.bannerFontMedia,base)));if(container.isConnected&&container.id==='banner-work'&&fonts.some(r=>r.status==='rejected')){const box=document.getElementById('banner-error');if(box)box.textContent='Шрифт не загрузился. Проверьте файл или ссылку. Для ссылки нужна поддержка CORS на сайте шрифта.'}container._bannerFontsReady=true;for(const el of container.querySelectorAll('[data-banner-media]')){try{const url=await bannerMediaURL(base+'/media/'+el.dataset.bannerMedia);if(el.isConnected){el.src=url;if(el.tagName==='VIDEO')el.play().catch(()=>{})}}catch{el.setAttribute('aria-label','Медиа недоступно')}}}
const bannerExposures=new Set();
async function hydrateBanners(chat=state.group){
 if(!auth||!chat)return;const slots=[...document.querySelectorAll('[data-banner-slot]')];if(!slots.length)return;
 try{const data=await request('/groups/'+chat+'/banner/feed');if(!data){slots.forEach(slot=>slot.replaceChildren());return}
 for(const slot of slots){if(!slot.isConnected)continue;const existing=slot.querySelector('.banner-frame');
 if(existing&&existing.dataset.bannerKey===data.key&&existing.dataset.bannerRevision===String(data.revision)){
  if(!existing._bannerCounted&&!existing._bannerBusy)existing._bannerToken=data.impression_token;
  continue;
 }
 slot.innerHTML=`<div class="banner-frame" data-banner-key="${esc(data.key)}" data-banner-revision="${data.revision}" aria-label="${data.advertising?'Реклама':'Баннер группы'}"><div class="banner-scene" style="background:${esc(data.document.background)}">${bannerNodes(data.document)}</div></div>${data.advertising?'<div class="banner-label">Реклама</div>':''}`;
 const frame=slot.firstElementChild;frame._bannerChat=chat;frame._bannerToken=data.impression_token;frame._bannerSince=0;bannerExposures.add(frame);bannerScale(frame);bannerResize.observe(frame);bannerHydrateMedia(frame,'/groups/'+chat+'/banner');
 }}catch{}
}
async function checkBannerExposures(){
 const obscured=document.hidden||document.getElementById('app-boot')||document.getElementById('dialog')?.open;
 for(const frame of bannerExposures){
  if(!frame.isConnected){bannerExposures.delete(frame);bannerResize.unobserve(frame);continue}
  if(frame._bannerCounted||frame._bannerBusy)continue;
  const rect=frame.getBoundingClientRect(),area=Math.max(1,rect.width*rect.height);
  const visible=Math.max(0,Math.min(rect.right,innerWidth)-Math.max(rect.left,0))*Math.max(0,Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0))/area;
  const ready=frame._bannerFontsReady&&[...frame.querySelectorAll('img,video')].every(e=>e.tagName==='IMG'?e.complete&&e.naturalWidth>0:e.readyState>=2);
  if(obscured||visible<.5||!ready){frame._bannerSince=0;continue}
  if(!frame._bannerSince){frame._bannerSince=performance.now();continue}
  if(performance.now()-frame._bannerSince<1000)continue;
  frame._bannerBusy=true;
  try{const result=await request('/groups/'+frame._bannerChat+'/banner/impression',{method:'POST',body:JSON.stringify({token:frame._bannerToken})});
   if(result.counted)frame._bannerCounted=true;
   else if(result.refresh){frame.closest('[data-banner-slot]')?.replaceChildren();await hydrateBanners(frame._bannerChat)}
  }catch{frame._bannerSince=0}finally{frame._bannerBusy=false}
 }
}
setInterval(checkBannerExposures,500);
async function bannerCatalog(){sheet('Баннеры','<div class="loading"><div class="loader"></div></div>');try{const data=await request('/banners');sheet('Баннеры',`<p class="caption">Формат 21:9. Фото, видео, GIF и текст на своих местах. Размещение — доплата 2 ⭐ на месяц без автосписания. Рекламные показы оплачиваются отдельно; один показ баннера списывает один показ из общего остатка.${data.owner?' Для владельца бота — бесплатно.':''}</p>${state.group&&manager()&&state.data.group.paid?`<div class="banner-list-card"><strong>Собственный баннер группы</strong><p class="caption">Только ${esc(state.data.group.title)}: панель и капча. Рекламные показы не списываются.</p><button class="btn secondary wide" data-banner-action="open" data-kind="group" data-target="${esc(state.group)}">Открыть редактор группы</button></div>`:''}${data.ads.map(a=>`<div class="banner-list-card"><strong>Объявление #${a.id}</strong><p class="caption">Баннер показывается в бесплатных группах без ожидания рассылки. Один показ расходует один купленный рекламный показ; 2 ⭐/месяц — доплата.</p><button class="btn secondary wide" data-banner-action="open" data-kind="ad" data-target="${a.id}">Настроить баннер</button></div>`).join('')}${!data.ads.length?'<p class="caption">Для рекламного баннера сначала создайте объявление в рекламном кабинете.</p>':''}${data.review.length?'<h3>Ждут проверки</h3>'+data.review.map(r=>`<button class="row" data-banner-action="open" data-kind="${r.kind}" data-target="${r.target}"><span>Баннер рекламы #${r.target}</span><span>›</span></button>`).join(''):''}<button class="btn secondary wide" data-action="bot" data-arg="ads">Объявления и рассылки</button>`)}catch(e){sheet('Баннеры',empty(e.message))}}
async function openBanner(kind,target){if(!auth){toast('Откройте приложение в Telegram');return}sheet('Баннер 21:9','<div class="loading"><div class="loader"></div></div>');try{const data=await request('/banners/'+kind+'/'+target);bannerState.editor=data;bannerState.selected=null;bannerState.undo=[];bannerState.redo=[];bannerState.dirty=false;bannerEditor()}catch(e){sheet('Баннер',empty(e.message))}}
function bannerPath(){const d=bannerState.editor;return '/banners/'+d.kind+'/'+d.target}
function bannerSnapshot(){if(!bannerState.editor)return;bannerState.undo.push(bannerClone(bannerState.editor.draft));if(bannerState.undo.length>30)bannerState.undo.shift();bannerState.redo=[];bannerState.dirty=true;const undo=document.querySelector('[data-banner-action="undo"]');if(undo)undo.disabled=false;const redo=document.querySelector('[data-banner-action="redo"]');if(redo)redo.disabled=true}
function bannerSelected(){return bannerState.editor?.draft.elements.find(e=>e.id===bannerState.selected)}
function bannerBackgroundParts(value){const m=String(value).match(/^linear-gradient\(([0-9.]+)deg,\s*(#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)$/i);return m?{type:'gradient',angle:Number(m[1]),first:m[2],second:m[3]}:{type:'solid',angle:180,first:/^#[0-9a-f]{6}$/i.test(value)?value:'#202020',second:'#725497'}}
function bannerBackgroundControls(value){const b=bannerBackgroundParts(value),gradient=b.type==='gradient';return `<div class="banner-bg-controls" id="banner-bg-controls"><div class="banner-bg-heading"><strong>Фон баннера</strong><select id="banner-bg-type" aria-label="Тип фона"><option value="solid" ${gradient?'':'selected'}>Один цвет</option><option value="gradient" ${gradient?'selected':''}>Градиент</option></select></div><div class="banner-bg-colors"><label><span>${gradient?'Первый цвет':'Цвет фона'}</span><input type="color" id="banner-bg-first" value="${esc(b.first)}" aria-label="Первый цвет фона"></label><label ${gradient?'':'hidden'}><span>Второй цвет</span><input type="color" id="banner-bg-second" value="${esc(b.second)}" aria-label="Второй цвет фона"></label><button type="button" data-banner-action="bg-swap" ${gradient?'':'hidden'} aria-label="Поменять цвета местами">⇄</button></div><div class="banner-bg-angle" ${gradient?'':'hidden'}><label for="banner-bg-angle">Направление градиента</label><div><input type="range" id="banner-bg-range" min="0" max="360" step="1" value="${b.angle}" aria-label="Угол градиента"><input type="number" id="banner-bg-angle" min="0" max="360" step="1" value="${b.angle}" aria-label="Угол в градусах"><span>°</span></div><small>0° — вверх · 90° — вправо · 180° — вниз · 270° — влево</small></div></div>`}
function bannerReadBackground(){const type=document.getElementById('banner-bg-type').value,first=document.getElementById('banner-bg-first').value,second=document.getElementById('banner-bg-second').value;const angle=Math.max(0,Math.min(360,Number(document.getElementById('banner-bg-angle').value)||0));return type==='gradient'?`linear-gradient(${angle}deg,${first},${second})`:first}
function bannerRefreshBackgroundControls(){document.getElementById('banner-bg-controls').outerHTML=bannerBackgroundControls(bannerState.editor.draft.background)}
function bannerEditor(){const d=bannerState.editor;if(!d)return;if(!d.license.active){sheet('Баннер в мини-приложении',`<div class="banner-license"><h3>Месяц размещения · 2 ⭐</h3><p class="caption">Фото, видео или GIF, текст с форматированием и свободное расположение элементов. Формат 21:9.</p><p class="caption">${d.kind==='ad'?'2 ⭐ — доплата за месяц размещения. Каждый показ баннера расходует один показ из общего рекламного остатка.':'Собственный баннер на страницах этой группы и под её капчей.'} Без автосписания.</p><button class="btn primary wide" data-banner-action="pay">Оплатить 2 ⭐</button></div>`);return}
 const labels={draft:'Черновик',pending:'На проверке',approved:'Одобрен',rejected:'Изменения отклонены'};
 sheet('Баннер 21:9',`<div class="banner-editor-top"><button class="btn secondary" data-banner-action="text">+ Текст</button><button class="btn secondary" data-banner-action="media">+ Фото / видео / GIF</button><input id="banner-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4" hidden><button class="btn secondary" aria-label="Отменить изменение" data-banner-action="undo" ${bannerState.undo.length?'':'disabled'}>↶</button><button class="btn secondary" aria-label="Вернуть изменение" data-banner-action="redo" ${bannerState.redo.length?'':'disabled'}>↷</button><span class="banner-edit-status">${labels[d.state]||'Черновик'}</span></div><div id="banner-work" class="banner-work"><div class="banner-scene" style="background:${esc(d.draft.background)}">${bannerNodes(d.draft,true)}</div>${d.draft.elements.length?'':'<div class="banner-empty-canvas">Добавьте фото или текст.<br>Перемещайте элементы пальцем.</div>'}<div id="banner-selection" class="banner-selection" hidden><button class="banner-handle" data-banner-handle="resize" aria-label="Изменить размер"></button><button class="banner-handle rotate" data-banner-handle="rotate" aria-label="Повернуть"></button></div></div>${bannerBackgroundControls(d.draft.background)}<div class="banner-tools"><button data-banner-action="duplicate">Копия</button><button data-banner-action="front">Вперёд</button><button data-banner-action="back">Назад</button><button data-banner-action="delete">Удалить элемент</button></div><div id="banner-layers" class="banner-layers"></div><div id="banner-properties"></div><p class="banner-hint">Перетащите элемент. Нижняя точка меняет размер, верхняя — поворот. Видео проигрывается без звука. JPG, PNG, WebP, GIF и MP4 — до 6 МБ.</p>${d.reason?`<p class="banner-error">${esc(d.reason)}</p>`:''}${d.remaining_impressions!=null?`<p class="banner-hint">Осталось рекламных показов: <b>${money(d.remaining_impressions)}</b>. Один показ баннера = один рекламный показ.${d.remaining_impressions===0?' Купите показы в /adpanel; месячная доплата их не добавляет.':''}</p>`:''}<p class="banner-preview-caption">${d.license.free?'Размещение бесплатно':`Оплачено до ${fmtDate(d.license.until)}`} · ${d.enabled?'Показ включён':'Показ выключен'}</p><p id="banner-error" class="banner-error" role="alert"></p><div class="banner-editor-bottom"><button class="btn secondary" data-banner-action="save">Сохранить</button><button class="btn primary" data-banner-action="publish">${d.kind==='ad'&&state.user?.id!==6496113132?'На одобрение':'Опубликовать'}</button></div>${state.user?.id===6496113132&&d.state==='pending'?'<div class="dialog-actions"><button class="btn primary" data-banner-action="approve">Одобрить баннер</button><button class="btn danger" data-banner-action="reject">Отклонить</button></div><label class="field-label" for="banner-reject-reason">Причина отказа</label><textarea id="banner-reject-reason" maxlength="1000"></textarea>':''}<div class="dialog-actions"><button class="btn secondary" data-banner-action="toggle">${d.enabled?'Выключить показ':'Включить показ'}</button>${d.license.free?'':'<button class="btn secondary" data-banner-action="pay">Продлить · 2 ⭐</button>'}<button class="btn secondary" data-banner-action="send-editor">Ссылка в боте</button><button class="btn secondary" data-banner-action="cleanup">Очистить лишние файлы</button></div>`);
 document.getElementById('dialog').classList.add('banner-editor-dialog');const work=document.getElementById('banner-work');bannerScale(work);bannerResize.observe(work);bannerHydrateMedia(work,bannerPath());bannerProperties();bannerSelection();}
function bannerProperties(){const d=bannerState.editor,e=bannerSelected();const layers=document.getElementById('banner-layers');if(layers)layers.innerHTML=d.draft.elements.map((v,i)=>`<button class="banner-layer" data-banner-action="select" data-id="${esc(v.id)}" aria-pressed="${v.id===bannerState.selected}">${i+1}. ${esc(v.kind==='text'?(v.text.slice(0,18)||'Текст'):{image:'Фото',video:'Видео',gif:'GIF'}[v.kind])}</button>`).join('');const box=document.getElementById('banner-properties');if(!box)return;if(!e){box.innerHTML='<p class="banner-hint">Выберите элемент на баннере или в списке слоёв.</p>';return}box.innerHTML=`<div class="banner-properties">${e.kind==='text'?`<label class="field-label" for="banner-text">Текст</label><textarea id="banner-text" maxlength="2000">${esc(e.text)}</textarea><p class="banner-hint">**жирный**, *курсив*, __подчёркнутый__, ~~зачёркнутый~~, \`код\`, [ссылка](https://…). Размер и цвет — ниже.</p>`:''}<div class="banner-property-grid">${[['x','X, %',-100,100],['y','Y, %',-100,100],['w','Ширина, %',2,200],['h','Высота, %',2,200],['rotation','Поворот, °',-180,180],...(e.kind==='text'?[['fontSize','Размер текста',12,140]]:[])].map(([key,title,min,max])=>`<label>${title}<input type="number" data-banner-prop="${key}" value="${Number(e[key]).toFixed(1)}" min="${min}" max="${max}" step="1"></label>`).join('')}${e.kind==='text'?`<label>Шрифт<select data-banner-prop="font">${Object.entries(BANNER_FONTS).map(([key,f])=>`<option value="${key}" ${key===(e.font||'system')?'selected':''}>${f.label}</option>`).join('')}</select></label>${e.font==='uploaded'?`<div class="banner-font-upload"><span>${esc(e.fontName||'Свой шрифт')}</span><button type="button" class="btn secondary" data-banner-action="font-upload">${e.fontMedia?'Заменить файл':'Загрузить шрифт'}</button><input type="file" id="banner-font-file" accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2" hidden><small>TTF, OTF, WOFF или WOFF2 — до 2 МБ.</small></div>`:''}${e.font==='custom'?`<label class="banner-font-url">Ссылка на шрифт<input type="url" data-banner-prop="fontUrl" value="${esc(e.fontUrl||'')}" placeholder="https://…/font.woff2" maxlength="2048"><small>Прямой файл WOFF2, WOFF, TTF или OTF, до 2 МБ. Сайт должен разрешать загрузку шрифта.</small></label>`:''}<label>Цвет<input type="color" data-banner-prop="color" value="${esc(e.color)}"></label><label>Выравнивание<select data-banner-prop="align">${[['left','Слева'],['center','По центру'],['right','Справа']].map(([v,t])=>`<option value="${v}" ${e.align===v?'selected':''}>${t}</option>`).join('')}</select></label>`:`<label>Масштабирование<select data-banner-prop="fit"><option value="contain" ${e.fit==='contain'?'selected':''}>Вместить</option><option value="cover" ${e.fit==='cover'?'selected':''}>Заполнить</option></select></label>`}</div></div>`}
function bannerDraw(){const work=document.getElementById('banner-work');if(!work)return;const scene=work.querySelector('.banner-scene');scene.style.background=bannerState.editor.draft.background;scene.innerHTML=bannerNodes(bannerState.editor.draft,true);work.querySelector('.banner-empty-canvas')?.remove();bannerHydrateMedia(work,bannerPath());bannerSelection()}
function bannerSelection(){const e=bannerSelected(),sel=document.getElementById('banner-selection');if(!sel)return;sel.hidden=!e;if(e)Object.assign(sel.style,{left:e.x+'%',top:e.y+'%',width:e.w+'%',height:e.h+'%',transform:'rotate('+e.rotation+'deg)'})}
async function bannerSave(){await Promise.all(bannerState.editor.draft.elements.filter(e=>e.kind==='text'&&e.font==='uploaded').map(e=>bannerUploadedFont(e.fontMedia,bannerPath())));await Promise.all(bannerState.editor.draft.elements.filter(e=>e.kind==='text'&&e.font==='custom').map(e=>bannerCustomFont(e.fontUrl))); const result=await request(bannerPath(),{method:'POST',body:JSON.stringify({action:'save',revision:bannerState.editor.revision,document:bannerState.editor.draft})});bannerState.editor=result;bannerState.dirty=false;return result}
async function bannerAction(action,button){const d=bannerState.editor;if(action==='catalog')return bannerCatalog();if(action==='open')return openBanner(button.dataset.kind,Number(button.dataset.target));if(!d)return;try{
 if(action==='bg-swap'){bannerSnapshot();const first=document.getElementById('banner-bg-first'),second=document.getElementById('banner-bg-second');[first.value,second.value]=[second.value,first.value];d.draft.background=bannerReadBackground();bannerDraw();return}
 if(action==='pay'){const result=await request(bannerPath(),{method:'POST',body:JSON.stringify({action:'checkout'})});if(!tg?.openInvoice)throw Error('Оплата доступна внутри Telegram.');tg.openInvoice(result.invoice,async status=>{if(status==='paid'){for(let n=0;n<6;n++){await new Promise(r=>setTimeout(r,800));const updated=await request(bannerPath());if(updated.license.active){bannerState.editor=updated;bannerEditor();return}}toast('Оплата обрабатывается. Откройте редактор немного позже.')}});return}
 if(action==='select'){bannerState.selected=button.dataset.id;bannerProperties();bannerSelection();return}
 if(action==='font-upload'){document.getElementById('banner-font-file').click();return}
 if(action==='media'){document.getElementById('banner-file').click();return}
 if(action==='text'){if(d.draft.elements.length>=12)throw Error('До 12 элементов в баннере.');bannerSnapshot();const id='e'+crypto.randomUUID().replaceAll('-','').slice(0,16);d.draft.elements.push({id,kind:'text',text:'Ваш текст',x:7,y:25,w:80,h:45,rotation:0,fontSize:54,color:'#ffffff',align:'left'});bannerState.selected=id;bannerDraw();bannerProperties();return}
 if(action==='undo'||action==='redo'){const from=action==='undo'?bannerState.undo:bannerState.redo,to=action==='undo'?bannerState.redo:bannerState.undo;if(!from.length)return;to.push(bannerClone(d.draft));d.draft=from.pop();bannerState.dirty=true;bannerState.selected=null;bannerEditor();return}
 if(['delete','duplicate','front','back'].includes(action)){const e=bannerSelected();if(!e)return;bannerSnapshot();const i=d.draft.elements.indexOf(e);if(action==='delete'){d.draft.elements.splice(i,1);bannerState.selected=null}else if(action==='duplicate'){if(d.draft.elements.length>=12)throw Error('До 12 элементов.');const copy={...e,id:'e'+crypto.randomUUID().slice(0,18),x:Math.min(95,e.x+3),y:Math.min(95,e.y+3)};d.draft.elements.push(copy);bannerState.selected=copy.id}else{d.draft.elements.splice(i,1);action==='front'?d.draft.elements.push(e):d.draft.elements.unshift(e)}bannerDraw();bannerProperties();return}
 if(action==='save'){await bannerSave();bannerEditor();toast('Черновик сохранён');return}
 if(action==='publish'){await bannerSave();bannerState.editor=await request(bannerPath(),{method:'POST',body:JSON.stringify({action:'publish',revision:bannerState.editor.revision})});bannerEditor();toast(bannerState.editor.state==='pending'?'Баннер отправлен на одобрение':'Баннер опубликован');hydrateBanners();return}
 if(action==='approve'||action==='reject'){if(bannerState.dirty)throw Error('Обновите исходную заявку перед решением.');bannerState.editor=await request(bannerPath(),{method:'POST',body:JSON.stringify({action:'review',revision:d.revision,approved:action==='approve',reason:document.getElementById('banner-reject-reason')?.value||''})});bannerEditor();return}
 if(action==='toggle'){bannerState.editor=await request(bannerPath(),{method:'POST',body:JSON.stringify({action:'enabled',enabled:!d.enabled})});bannerEditor();hydrateBanners();return}
 if(action==='cleanup'&&bannerState.dirty)throw Error('Сначала сохраните черновик.');
 if(['cleanup','send-editor'].includes(action)){await request(bannerPath(),{method:'POST',body:JSON.stringify({action})});toast(action==='cleanup'?'Лишние файлы удалены':'Кнопка отправлена в личные сообщения бота');return}
 }catch(e){const box=document.getElementById('banner-error');if(box)box.textContent=e.message;else toast(e.message)}}
document.addEventListener('click',e=>{const button=e.target.closest('[data-banner-action]');if(!button||button.disabled)return;e.preventDefault();bannerAction(button.dataset.bannerAction,button)});
document.addEventListener('input',e=>{if(!bannerState.editor)return;if(e.target.id==='banner-text'){const item=bannerSelected();if(!item)return;if(!e.target.dataset.started){bannerSnapshot();e.target.dataset.started='1'}item.text=e.target.value;bannerDraw()}else if(['banner-bg-first','banner-bg-second','banner-bg-angle','banner-bg-range'].includes(e.target.id)){if(!e.target.dataset.started){bannerSnapshot();e.target.dataset.started='1'}if(e.target.id==='banner-bg-range')document.getElementById('banner-bg-angle').value=e.target.value;if(e.target.id==='banner-bg-angle'){const v=Math.max(0,Math.min(360,Number(e.target.value)||0));document.getElementById('banner-bg-range').value=v}bannerState.editor.draft.background=bannerReadBackground();bannerDraw()}});
document.addEventListener('change',async e=>{if(e.target.id!=='banner-font-file')return;const file=e.target.files[0],editor=bannerState.editor,item=bannerSelected(),base=bannerPath();if(!file||!item||item.kind!=='text')return;const error=document.getElementById('banner-error');try{if(file.size>2*1024*1024)throw Error('Шрифт должен быть не больше 2 МБ.');if(error)error.textContent='Загружаем шрифт…';await new FontFace('GolkaFontCheck',await file.arrayBuffer()).load();const response=await fetch(API_BASE+'/miniapp/v1'+base+'/media',{method:'POST',headers:{Authorization:'tma '+auth,'Content-Type':file.type||'application/octet-stream'},body:file,signal:AbortSignal.timeout(60000)});const data=await response.json();if(!response.ok)throw Error(data.error||'Не удалось загрузить шрифт.');if(data.kind!=='font')throw Error('Выберите файл шрифта.');if(bannerState.editor!==editor||!editor.draft.elements.includes(item))return;await bannerUploadedFont(data.id,base);bannerSnapshot();item.font='uploaded';item.fontMedia=data.id;item.fontName=file.name.replace(/[\x00-\x1f]/g,'').slice(0,100)||'Свой шрифт';if(error)error.textContent='';bannerDraw();bannerProperties()}catch(err){if(error&&error.isConnected)error.textContent=err.name==='SyntaxError'||err.name==='NetworkError'?'Не удалось прочитать шрифт. Выберите TTF, OTF, WOFF или WOFF2.':err.message}finally{e.target.value=''}});
document.addEventListener('change',async e=>{if(e.target.id==='banner-bg-type'){bannerSnapshot();bannerState.editor.draft.background=bannerReadBackground();bannerRefreshBackgroundControls();bannerDraw();return}if(['banner-bg-first','banner-bg-second','banner-bg-angle','banner-bg-range'].includes(e.target.id)){delete e.target.dataset.started;return}if(e.target.matches('[data-banner-prop]')){const item=bannerSelected();if(!item)return;bannerSnapshot();const key=e.target.dataset.bannerProp;let v=e.target.value;if(!['font','fontUrl','color','align','fit'].includes(key)){v=Number(v);if(!Number.isFinite(v))return;v=Math.max(Number(e.target.min),Math.min(Number(e.target.max),v))}item[key]=v;bannerDraw();if(key==='font')bannerProperties();return}if(e.target.id!=='banner-file')return;const file=e.target.files[0];if(!file)return;try{if(file.size>6*1024*1024)throw Error('Файл должен быть не больше 6 МБ.');if(bannerState.editor.draft.elements.length>=12)throw Error('В баннере уже 12 элементов.');const error=document.getElementById('banner-error');if(error)error.textContent='Загружаем медиа…';const response=await fetch(API_BASE+'/miniapp/v1'+bannerPath()+'/media',{method:'POST',headers:{Authorization:'tma '+auth,'Content-Type':file.type||'application/octet-stream'},body:file,signal:AbortSignal.timeout(60000)});const media=await response.json();if(!response.ok)throw Error(media.error||'Не удалось загрузить файл');if(media.kind==='font')throw Error('Шрифт загружается через поле «Шрифт» → «Из файла».');bannerSnapshot();const id='e'+crypto.randomUUID().slice(0,18);bannerState.editor.draft.elements.push({id,kind:media.kind,media:media.id,x:10,y:10,w:60,h:80,rotation:0,fit:'contain'});bannerState.selected=id;bannerDraw();bannerProperties();if(error)error.textContent=''}catch(err){const box=document.getElementById('banner-error');if(box)box.textContent=err.message}});
let bannerDrag=null;
document.addEventListener('pointerdown',event=>{const work=event.target.closest('#banner-work');if(!work||!bannerState.editor)return;const node=event.target.closest('[data-banner-element]'),handle=event.target.closest('[data-banner-handle]');if(!node&&!handle){bannerState.selected=null;bannerProperties();bannerSelection();return}if(node)bannerState.selected=node.dataset.bannerElement;const item=bannerSelected();if(!item)return;bannerSnapshot();bannerDrag={pointer:event.pointerId,startX:event.clientX,startY:event.clientY,item:bannerClone(item),mode:handle?.dataset.bannerHandle||'move',rect:work.getBoundingClientRect()};work.setPointerCapture(event.pointerId);event.preventDefault();bannerProperties();bannerSelection()});
document.addEventListener('pointermove',event=>{if(!bannerDrag||event.pointerId!==bannerDrag.pointer)return;const e=bannerSelected(),d=bannerDrag;if(!e)return;const dx=(event.clientX-d.startX)/d.rect.width*100,dy=(event.clientY-d.startY)/d.rect.height*100;if(d.mode==='move'){e.x=Math.max(-100,Math.min(100,d.item.x+dx));e.y=Math.max(-100,Math.min(100,d.item.y+dy))}else if(d.mode==='resize'){const angle=d.item.rotation*Math.PI/180;const px=(event.clientX-d.startX)*Math.cos(angle)+(event.clientY-d.startY)*Math.sin(angle),py=-(event.clientX-d.startX)*Math.sin(angle)+(event.clientY-d.startY)*Math.cos(angle);e.w=Math.max(2,Math.min(200,d.item.w+px/d.rect.width*100));e.h=Math.max(2,Math.min(200,d.item.h+py/d.rect.height*100))}else{const cx=d.rect.left+(d.item.x+d.item.w/2)*d.rect.width/100,cy=d.rect.top+(d.item.y+d.item.h/2)*d.rect.height/100;e.rotation=Math.max(-180,Math.min(180,Math.atan2(event.clientY-cy,event.clientX-cx)*180/Math.PI+90))}bannerDraw()});
function bannerEnd(){if(!bannerDrag)return;bannerDrag=null;bannerProperties()}document.addEventListener('pointerup',bannerEnd);document.addEventListener('pointercancel',bannerEnd);
async function initBanners(){const start=tg?.initDataUnsafe?.start_param||new URLSearchParams(location.search).get('tgWebAppStartParam')||'';const match=String(start).match(/^bn_(ad|group)_([0-9]{1,16})$/);if(match){if(!auth){showError('Откройте редактор через Telegram.');return}try{const me=await request('/me');state.user=me.user;state.groups=me.groups||[];if(state.groups.length){const wanted=match[1]==='group'?'-'+match[2]:state.groups[0].id;await loadGroup(wanted)}else{main.innerHTML=heading('Баннеры','gift')+'<p class="caption">Создавайте баннеры для своих объявлений.</p><button class="btn secondary wide" data-banner-action="catalog">Ваши баннеры</button>';document.querySelector('.bottom-nav').hidden=true;document.querySelector('.bottom-nav').style.display='none'}}catch{};await openBanner(match[1],Number(match[2])*(match[1]==='group'?-1:1));return}return initBeta()}
setInterval(()=>{if(!document.hidden&&document.querySelector('[data-banner-slot]'))hydrateBanners(betaState.captchaChat||state.group)},60000);
async function finishBannerBoot(){try{if(auth){const paths=['/me/avatar',...(state.group?['/groups/'+state.group+'/avatar']:[])];await Promise.allSettled(paths.map(imageAsset));await Promise.allSettled([...document.querySelectorAll('[data-avatar]')].map(paintAvatar))}}finally{document.getElementById('app-boot')?.remove()}}
(async()=>{try{await initBanners()}catch(e){showError(e.message)}await finishBannerBoot()})();

/* === banner UI override === */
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

/* === catalog.js === */
/* Owner-curated model selection. Authoritative prices, permissions and dates come from API. */
let catalogSession=0,catalogTimer=null,catalogMode='chat',catalogTaskId=null;
const catalogFilters={query:'',company:'',sort:'default',section:'chat',tier:'all'};
function isAutoSource(source){const cat=state.data?.ai?.catalog;if(!source||!cat)return false;if(cat.auto_source&&cat.auto_source===source)return true;return !!(cat.models||[]).find(m=>m.source===source&&m.is_auto)}
function modelName(source){if(isAutoSource(source))return 'Auto';return ({off:'Выключено',flash:'DeepSeek Flash',pro:'DeepSeek Pro'}[source]||(state.data?.ai?.catalog?.models||[]).find(m=>m.source===source)?.name||'Каталог')}
function modelPicker(){if(aiHidden())return;const cat=state.data?.ai?.catalog,rec=cat?.recommended_models||[],opts=[],seen=new Set();for(const m of rec){if(!m?.source||seen.has(m.source))continue;seen.add(m.source);opts.push([m.source,m.is_auto?'★ Auto · powered by OpenRouter':'BEST · '+m.name])}for(const [v,t] of [['flash','DeepSeek Flash'],['pro','DeepSeek Pro']]){if(!seen.has(v)){seen.add(v);opts.push([v,t])}}if(state.data.ai.source?.startsWith('catalog:')&&!seen.has(state.data.ai.source)){seen.add(state.data.ai.source);opts.push([state.data.ai.source,modelName(state.data.ai.source)])}opts.push(['off','Выключить чат с ИИ']);sheet('Модель ИИ',`<form id="ai-model-form"><p class="caption">Выбор применяется после сохранения.</p><select id="model-select" aria-label="Модель ИИ">${opts.map(([v,t])=>`<option value="${esc(v)}" ${state.data.ai.source===v?'selected':''}>${esc(t)}</option>`).join('')}</select><p class="model-powered-by" style="margin:6px 2px 12px">Auto — автоматический выбор модели · powered by OpenRouter</p><button class="btn secondary wide" type="button" data-catalog="chat">Каталог моделей <span>›</span></button><p id="model-save-error" class="commerce-error" role="alert" hidden></p><button type="submit" class="btn primary wide">Сохранить</button></form>`)}
function modelScale(value,glyph,label){return value==null?`<span class="model-unknown">Нет данных</span>`:`<span class="model-scale" role="img" aria-label="${esc(label)}: ${value} из 5">${Array.from({length:5},(_,i)=>`<span class="${i<value?'filled':''}" aria-hidden="true">${glyph}</span>`).join('')}</span>`}
async function openCatalog(mode='chat',taskId=null){if(aiHidden())return;catalogMode=mode;catalogTaskId=taskId;if(mode==='image')catalogFilters.section='image';if(mode==='task')catalogFilters.section='chat';const session=++catalogSession,group=state.group;clearInterval(catalogTimer);sheet('Каталог моделей','<div class="loading"><div class="loader"></div></div>');try{const cat=state.demo?{owner:false,locked:true,opens_at:1794438000,server_now:Date.now()/1000,models:[],recommended_picks:[],recommended_models:[]}:await request('/catalog');if(session!==catalogSession||group!==state.group||!document.getElementById('dialog').open||document.getElementById('dialog-title').textContent!=='Каталог моделей')return;state.data.ai.catalog=cat;paintCatalog(cat,mode,taskId,session)}catch(error){if(session===catalogSession)document.getElementById('dialog-body').innerHTML=`<p class="commerce-error">${esc(error.message)}</p>`}}
function paintCatalog(cat,mode,taskId,session){catalogMode=mode;catalogTaskId=taskId;const body=document.getElementById('dialog-body');if(cat.locked){body.innerHTML=`<div class="catalog-launch"><span class="catalog-symbol">${icon('ai')}</span><h3>Скоро больше моделей</h3><p class="caption">Каталог откроется 12 ноября 2026<br>в 00:00 по Варшаве</p><div id="catalog-countdown" class="catalog-countdown" role="timer"></div><p class="caption">Пока доступны DeepSeek Flash и Pro.</p></div>`;const start=performance.now();function tick(){if(session!==catalogSession||!document.getElementById('catalog-countdown')||!document.getElementById('dialog').open){clearInterval(catalogTimer);return}let left=Math.max(0,Math.ceil(cat.opens_at-cat.server_now-(performance.now()-start)/1000));const d=Math.floor(left/86400),h=Math.floor(left%86400/3600),m=Math.floor(left%3600/60),s=left%60;document.getElementById('catalog-countdown').textContent=`${d} д · ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;if(!left){clearInterval(catalogTimer);if(!state.demo)openCatalog(mode,taskId)}}tick();catalogTimer=setInterval(tick,1000);return}
 const companies=[...new Set(cat.models.map(m=>m.company).filter(Boolean))].sort((a,b)=>catalogCompany(a).localeCompare(catalogCompany(b),'ru'));
 if(!companies.includes(catalogFilters.company))catalogFilters.company='';
 body.innerHTML=`<p class="caption">Модели используют общий лимит подписки ИИ для чата, задач и изображений.</p><div class="catalog-tabs" role="tablist" aria-label="Раздел каталога"><button class="btn secondary" type="button" role="tab" data-catalog-section="chat" aria-selected="${catalogFilters.section==='chat'}">Чат</button><button class="btn secondary" type="button" role="tab" data-catalog-section="image" aria-selected="${catalogFilters.section==='image'}" ${mode==='task'?'disabled':''}>Изображения</button></div><div class="catalog-tabs" role="tablist" aria-label="Уровень моделей" style="margin-top:8px">${[['all','Все'],['free','Free'],['standard','Basic'],['pro','Pro'],['max','Max']].map(([t,l])=>`<button class="btn secondary" type="button" role="tab" data-catalog-tier="${t}" aria-selected="${catalogFilters.tier===t}">${l}</button>`).join('')}</div><div id="catalog-recommended" class="catalog-recommended" hidden></div><section class="catalog-filters" aria-label="Поиск и фильтры моделей"><label class="field-label" for="catalog-search">Поиск</label><input id="catalog-search" type="search" maxlength="190" placeholder="Название, ID или компания" value="${esc(catalogFilters.query)}" autocomplete="off"><div class="catalog-filter-row"><label>Компания<select id="catalog-company" aria-label="Компания"><option value="">Все компании</option>${companies.map(c=>`<option value="${esc(c)}" ${catalogFilters.company===c?'selected':''}>${esc(catalogCompany(c))}</option>`).join('')}</select></label><label>Сортировка<select id="catalog-sort" aria-label="Сортировка">${[['default','По умолчанию'],['cost','Сначала дешевле'],['expensive','Сначала дороже'],['quality','По качеству'],['speed','По скорости'],['name','По названию']].map(([v,n])=>`<option value="${v}" ${catalogFilters.sort===v?'selected':''}>${n}</option>`).join('')}</select></label></div><div class="catalog-filter-summary"><span id="catalog-result-count" class="caption" role="status" aria-live="polite"></span><button class="btn secondary" id="catalog-reset" type="button">Сбросить</button></div></section><div class="catalog-list" id="catalog-results"></div>${cat.owner?'<button class="btn primary wide" data-catalog-edit="new">Добавить модель</button>':''}<p class="commerce-error" id="catalog-error" role="alert"></p>`;
 const recBox=document.getElementById('catalog-recommended');
 const renderRec=()=>{
  const showRec=catalogFilters.section==='chat'&&catalogFilters.tier==='all'&&!catalogFilters.query.trim()&&!catalogFilters.company;
  if(!showRec){recBox.hidden=true;recBox.innerHTML='';return new Set()}
  const recItems=cat.recommended_models||[];
  const bySource=new Map(cat.models.map(m=>[m.source,m]));
  const shown=new Set();
  const cards=recItems.map(item=>{
   shown.add(item.source);
   const full=bySource.get(item.source);
   if(full)return catalogCard(full,cat,mode,taskId);
   return builtinRecommendedCard(item,mode,taskId);
  }).join('');
  const ownerBox=cat.owner?recommendedOwnerPanel(cat):'';
  if(!cards&&!ownerBox){recBox.hidden=true;recBox.innerHTML='';return new Set()}
  recBox.hidden=false;
  recBox.innerHTML=`<div class="catalog-section-title">Рекомендуемые</div><div class="catalog-list">${cards}</div>${ownerBox}`;
  return shown;
 };
 const refresh=()=>{
  const shownRec=renderRec();
  const section=cat.models.filter(m=>(m.image_generation?'image':'chat')===catalogFilters.section);
  const models=filterCatalogModels(section);
  document.getElementById('catalog-result-count').textContent=`Показано: ${models.length} из ${section.length}`;
  document.getElementById('catalog-reset').hidden=!catalogFilters.query&&!catalogFilters.company&&catalogFilters.sort==='default'&&catalogFilters.tier==='all';
  const rest=shownRec.size?models.filter(m=>!shownRec.has(m.source)):models;
  const heading=shownRec.size&&rest.length?'<div class="catalog-section-title">Все модели</div>':'';
  document.getElementById('catalog-results').innerHTML=rest.length?heading+rest.map(m=>catalogCard(m,cat,mode,taskId)).join(''):(shownRec.size?'':empty(section.length?'Модели не найдены. Измените поиск или сбросьте фильтры.':catalogFilters.section==='image'?'В каталоге пока нет моделей для изображений.':'В каталоге пока нет моделей для чата.','ai'));
 };
 body.querySelectorAll('[data-catalog-section]').forEach(b=>b.addEventListener('click',()=>{catalogFilters.section=b.dataset.catalogSection;body.querySelectorAll('[data-catalog-section]').forEach(t=>t.setAttribute('aria-selected',String(t===b)));refresh()}));
 body.querySelectorAll('[data-catalog-tier]').forEach(b=>b.addEventListener('click',()=>{catalogFilters.tier=b.dataset.catalogTier;body.querySelectorAll('[data-catalog-tier]').forEach(t=>t.setAttribute('aria-selected',String(t===b)));refresh()}));
 const search=document.getElementById('catalog-search'),company=document.getElementById('catalog-company'),sort=document.getElementById('catalog-sort');
 search.addEventListener('input',()=>{catalogFilters.query=search.value;refresh()});
 company.addEventListener('change',()=>{catalogFilters.company=company.value;refresh()});
 sort.addEventListener('change',()=>{catalogFilters.sort=sort.value;refresh()});
 document.getElementById('catalog-reset').addEventListener('click',()=>{catalogFilters.query='';catalogFilters.company='';catalogFilters.sort='default';catalogFilters.tier='all';search.value='';company.value='';sort.value='default';body.querySelectorAll('[data-catalog-tier]').forEach(t=>t.setAttribute('aria-selected',String(t.dataset.catalogTier==='all')));company.dispatchEvent(new Event('change',{bubbles:true}));sort.dispatchEvent(new Event('change',{bubbles:true}));refresh()});
 refresh();
}
function catalogCompany(company){return ({openrouter:'OpenRouter',mistralai:'Mistral AI',moonshotai:'Moonshot AI',openai:'OpenAI',anthropic:'Anthropic',google:'Google',meta:'Meta','meta-llama':'Meta',deepseek:'DeepSeek',qwen:'Qwen',xai:'xAI','x-ai':'xAI'}[company]||company)}
function recommendedOwnerPanel(cat){
 const picks=cat.recommended_picks||[];
 const choices=[['','— Не выбрана —'],['flash','DeepSeek Flash (Стандарт)'],['pro','DeepSeek Pro (Pro)'],...cat.models.filter(m=>!m.image_generation&&!m.is_auto).map(m=>[m.source,`${m.name}${m.requires_max?' · Max':m.requires_pro?' · Pro':''}`])];
 const opts=(sel)=>choices.map(([v,t])=>`<option value="${esc(v)}" ${sel===v?'selected':''}>${esc(t)}</option>`).join('');
 return `<form id="catalog-recommended-form" class="rec-owner-card"><div class="rec-owner-head"><strong>Настройка рекомендуемых</strong><small class="caption">1-я модель — Auto (OpenRouter). Выберите ещё до двух моделей из существующих:</small></div><div class="rec-owner-fixed"><span>1. Auto</span><span class="model-powered-by">powered by OpenRouter</span></div><label class="field-label" for="rec-slot-1">Рекомендуемая модель #2 (BEST)</label><select id="rec-slot-1" name="rec1" aria-label="Рекомендуемая модель #2">${opts(picks[0]||'')}</select><label class="field-label" for="rec-slot-2">Рекомендуемая модель #3 (BEST)</label><select id="rec-slot-2" name="rec2" aria-label="Рекомендуемая модель #3">${opts(picks[1]||'')}</select><p id="catalog-rec-error" class="commerce-error" role="alert"></p><button type="submit" class="btn secondary wide">Сохранить рекомендуемые</button></form>`;
}
function builtinRecommendedCard(m,mode,taskId){
 const selected=state.data.ai.source===m.source;
 return `<article class="model-card is-recommended"><div class="model-heading"><span class="model-logo">${esc((m.name||'D')[0])}</span><div><h3>${esc(m.name)}</h3><div class="model-subline"><small>${esc(catalogCompany(m.company||'deepseek'))}</small><div class="model-badges"><span class="model-best">BEST</span>${m.requires_pro?'<span class="model-pro">Pro</span>':''}</div></div></div>${selected?'<span class="model-selected">Выбрана</span>':''}</div><button class="btn primary wide" style="margin-top:16px" data-catalog-choose="${esc(m.source)}" data-mode="${mode}" data-task="${taskId||''}">${mode==='task'?'Выбрать для задачи':'Использовать в чате'}</button></article>`;
}
function filterCatalogModels(models){
 const words=catalogFilters.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 return models.map((m,index)=>({m,index})).filter(({m})=>(catalogFilters.tier==='all'||(catalogFilters.tier==='free'?!!m.is_free:(m.tier||(m.requires_max?'max':m.requires_pro?'pro':'standard'))===catalogFilters.tier))&&(!catalogFilters.company||m.company===catalogFilters.company)&&words.every(w=>[m.name,m.model_id,m.company,catalogCompany(m.company)].join(' ').toLocaleLowerCase().includes(w))).sort((a,b)=>{
  const key=catalogFilters.sort;if(key==='name')return a.m.name.localeCompare(b.m.name,'ru',{sensitivity:'base'})||a.index-b.index;
  const field=key==='expensive'?'cost':key;if(!['cost','quality','speed'].includes(field))return a.index-b.index;
  const av=a.m[field],bv=b.m[field];if(av==null||bv==null)return (av==null)-(bv==null)||a.index-b.index;
  return (key==='cost'?av-bv:bv-av)||a.index-b.index;
 }).map(({m})=>m);
}
function catalogCard(m,cat,mode,taskId){
 const isAuto=!!m.is_auto,isRec=!!m.recommended;
 const selected=(m.image_generation?state.data.ai.image_source:state.data.ai.source)===m.source;
 const logoHtml=m.icon?`<img data-model-icon="${esc(m.icon)}" hidden onload="this.hidden=false;this.nextElementSibling.hidden=true" alt="" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span>${esc(m.name[0])}</span>`:(isAuto?'✦':esc(m.name[0]));
 const badges=(m.is_free?'<span class="model-free">FREE</span>':'')+(isAuto?'<span class="model-rec">Рекомендуемая</span>':`${isRec?'<span class="model-best">BEST</span>':''}${m.new?'<span class="model-new">NEW</span>':''}${m.requires_max?'<span class="model-max">Max</span>':m.requires_pro?'<span class="model-pro">Pro</span>':''}`);
 const subline=isAuto?`<div class="model-subline"><small class="model-powered-by">powered by OpenRouter</small><div class="model-badges">${badges}</div></div>`:`<div class="model-subline"><small title="${esc(m.company)}">${esc(m.company)}</small>${badges?`<div class="model-badges">${badges}</div>`:''}</div>`;
 const bodyHtml=isAuto?`<p class="model-auto-desc">Автоматический подбор оптимальной модели OpenRouter под каждый запрос.</p>${modelModalities(m)}`:`${modelModalities(m)}<div class="model-metrics"><div><span>Стоимость</span>${modelScale(m.cost,'$','Стоимость')}</div><div><span>Качество</span>${modelScale(m.quality,'★','Качество')}</div><div><span>Скорость</span>${modelScale(m.speed,'▰','Скорость')}</div></div>${catalogReviewNotice(m)}<details class="model-details"><summary>Об оценках</summary><p>${m.image_generation?'Стоимость — абсолютная цена генерации одного изображения; она не сравнивается с ценой текстовых токенов.':'Стоимость — абсолютная цена, а не соотношение цены и качества.'} Больше $ — дороже. Качество оценивает DeepSeek по открытым источникам. Скорость — по медианным измерениям провайдеров OpenRouter: задержке первого токена и токенам в секунду. При проверке модели ИИ также проверяет эти показатели. Скорость зависит от нагрузки.</p>${m.quality==null?`<p>${m.quality_state==='pending'?'DeepSeek проверяет качество.':'Для оценки качества пока недостаточно данных.'}</p>`:''}${m.latency!=null||m.throughput!=null?`<p>${m.latency!=null?'Задержка: '+Number(m.latency).toFixed(2)+' с. ':''}${m.throughput!=null?'Генерация: '+Math.round(m.throughput)+' токенов/с.':''}</p>`:''}${m.speed!=null?`<p><a href="${esc(m.speed_source||'https://openrouter.ai/'+m.model_id+'/performance')}" target="_blank" rel="noopener noreferrer">Данные OpenRouter</a>${m.speed_updated?' · '+fmtDate(m.speed_updated):''}${m.speed_ai_checked?' · проверены ИИ':''}</p>`:''}${m.quality_sources?.length?`<p>Источники: ${m.quality_sources.map((url,i)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${i+1}</a>`).join(' · ')}</p>`:''}</details>`;
 const freeBtn=cat.owner&&!m.image_generation?`<button class="btn ${m.is_free?'primary':'secondary'} wide" style="margin-top:8px" data-catalog-free="${m.id}" data-free="${m.is_free?'0':'1'}">${m.is_free?'✓ Free-модель GolkaAI (убрать)':'Отметить как Free-модель'}</button>`:'';
 const adminHtml=cat.owner?(isAuto?`<div class="model-admin"><button class="btn secondary" data-catalog-edit="${m.id}">Изменить</button><button class="btn secondary" data-catalog-icon="${m.id}">Иконка компании</button></div>${freeBtn}`:`<div class="model-admin"><button class="btn secondary" data-catalog-edit="${m.id}">Изменить</button><button class="btn secondary" data-catalog-delete="${m.id}" data-version="${m.version}">Убрать</button></div><button class="btn secondary wide model-icon-action" data-catalog-icon="${m.id}">Иконка компании</button>${freeBtn}`):'';
 return `<article class="model-card${isRec&&!isAuto?' is-recommended':''}${isAuto?' is-auto':''}"><div class="model-heading"><span class="model-logo">${logoHtml}</span><div><h3>${esc(m.name)}</h3>${subline}</div>${selected?'<span class="model-selected">Выбрана</span>':''}</div>${bodyHtml}<button class="btn primary wide" data-catalog-choose="${esc(m.source)}" data-mode="${m.image_generation?'image':mode}" data-task="${taskId||''}">${m.image_generation?'Для генерации изображений':mode==='task'?'Выбрать для задачи':'Использовать в чате'}</button>${adminHtml}</article>`;
}

function catalogEditor(identifier){const m=(state.data.ai.catalog.models||[]).find(x=>x.id===Number(identifier));const isAuto=!!m?.is_auto;sheet(m?'Изменить модель':'Добавить модель',`<form id="catalog-editor" data-id="${m?.id||''}" data-version="${m?.version||''}"><label class="field-label" for="catalog-name">Название в каталоге</label><input id="catalog-name" name="name" maxlength="80" required value="${esc(m?.name||'')}" placeholder="Например: Mistral Large"><label class="field-label" for="catalog-id">ID модели OpenRouter</label><input id="catalog-id" name="model_id" maxlength="190" required value="${esc(m?.model_id||'')}" ${m?'readonly':''} placeholder="mistralai/mistral-large-4-0"><p class="caption">${isAuto?'Модель Auto автоматически подбирает лучшую модель OpenRouter под запрос (powered by OpenRouter).':'Цены и скорость загрузятся автоматически. DeepSeek проверяет качество и данные скорости OpenRouter. Новую модель перед проверкой сохраним в каталог.'}</p><p id="catalog-form-error" class="commerce-error" role="alert"></p><p id="catalog-quality-status" class="caption" role="status">${!isAuto&&m?.quality_state==='pending'?'Проверка качества уже в очереди.':''}</p>${isAuto?'':`<button id="catalog-quality-details" class="btn secondary wide catalog-review-details" type="button" data-catalog-report="${m?.id||''}" hidden>Подробнее</button><button class="btn secondary wide" type="submit" name="action" value="assess" ${m?.quality_state==='pending'?'disabled':''}>Отправить ИИ на проверку качества</button>`}<button class="btn primary wide" type="submit" name="action" value="save">Сохранить модель</button></form>`);if(m&&!isAuto)renderAssessmentStatus(m);if(m&&!isAuto&&m?.quality_state==='pending')watchCatalogQuality(m.id)}
function companyIconEditor(identifier){const m=(state.data.ai.catalog.models||[]).find(x=>x.id===Number(identifier));if(!m)return;sheet('Иконка компании',`<form id="company-icon-editor" data-id="${m.id}" data-version="${m.company_icon_version||0}"><p class="caption">${esc(m.company)} · иконка применяется ко всем моделям этой компании в каталоге.</p><label class="field-label" for="company-icon-url">Ссылка на изображение</label><input id="company-icon-url" name="url" type="url" maxlength="2000" placeholder="https://example.com/logo.png" value="${esc(m.company_icon_override||'')}"><div class="company-icon-preview"><img id="company-icon-preview" src="${esc(m.icon||'')}" alt="Предпросмотр иконки" referrerpolicy="no-referrer" ${m.icon?'':'hidden'}><span id="company-icon-preview-note">${m.icon?'':'Нет изображения'}</span></div><p class="caption">PNG, JPG, WebP или SVG по публичной HTTPS-ссылке. Пустое поле вернёт автоматическую иконку.</p><p class="commerce-error" id="company-icon-error" role="alert"></p><button class="btn primary wide" type="submit">Сохранить иконку</button></form>`);const img=document.getElementById('company-icon-preview');img.onerror=()=>{img.hidden=true;document.getElementById('company-icon-preview-note').textContent='Изображение не загрузилось. Проверьте ссылку.'};img.onload=()=>{img.hidden=false;document.getElementById('company-icon-preview-note').textContent=''}}
function catalogReviewNotice(m){const c=m.quality_check;if(!c||m.quality_state!=='error')return '';return `<div class="catalog-review-notice"><p>${esc(c.error||'Проверка качества не завершена.')}</p><button class="btn secondary" data-catalog-report="${m.id}">Подробнее</button></div>`}
function renderAssessmentStatus(m,announce=false){const f=document.getElementById('catalog-editor');if(!f||Number(f.dataset.id)!==m.id)return;const note=document.getElementById('catalog-quality-status'),error=document.getElementById('catalog-form-error'),details=document.getElementById('catalog-quality-details'),check=m.quality_check||{};if(!details)return;details.dataset.catalogReport=String(m.id);details.hidden=!(check.has_reply||m.quality_state==='error');error.textContent='';if(m.quality_state==='pending'){note.textContent=check.state==='running'?'ИИ проверяет модель…':'Проверка качества в очереди.';return}if(m.quality_state==='ready'){note.textContent=`Проверка завершена. Качество: ${m.quality}/5.${m.speed!=null?' Скорость: '+m.speed+'/5.':''}`;return}note.textContent=m.speed!=null?'Скорость OpenRouter обновлена.':'';error.textContent=check.error||'Оценку качества подтвердить не удалось. Повторите проверку, чтобы сохранить ответ ИИ.';if(announce&&['no_response','api_auth','api_quota','api_rate_limit','api_error','api_model_disabled','configuration'].includes(check.error_code))toast(error.textContent)}
async function showAssessmentDetails(identifier,button){let area=button.nextElementSibling;if(!area?.classList.contains('catalog-check-panel')){area=document.createElement('section');area.className='catalog-check-panel';button.after(area)}else if(area.dataset.loaded){area.hidden=!area.hidden;return}area.hidden=false;area.innerHTML='<p class="caption">Загружаем ответ ИИ…</p>';button.disabled=true;try{const d=await request('/catalog/'+Number(identifier)+'/assessment');if(!area.isConnected)return;const stages={start:'Начало проверки',search_queries:'Подготовка поисковых запросов',search:'Сбор источников',assessment:'Оценка модели',done:'Проверка завершена'};area.innerHTML=`<div class="catalog-check-heading">${d.previous?'Предыдущая проверка':'Ответ ИИ'}${d.updated?`<small>${fmtDate(d.updated)}</small>`:''}</div>${d.error?`<p class="commerce-error">${esc(d.error)}</p>`:''}${d.stage?`<p class="caption">Этап: ${esc(stages[d.stage]||d.stage)}</p>`:''}${d.responses.length?d.responses.map(r=>`<div class="catalog-check-response"><strong>${esc(r.label)}</strong><pre>${esc(r.text)}</pre>${r.truncated?'<p class="caption">Показаны первые 16 000 символов ответа.</p>':''}</div>`).join(''):d.error_code==='legacy'?'':'<p class="caption">ИИ не вернул текстовый ответ.</p>'}`;area.dataset.loaded='1'}catch(error){area.innerHTML=`<p class="commerce-error">${esc(error.message)}</p>`}finally{button.disabled=false}}
let catalogQualityTimer=null;
function watchCatalogQuality(identifier){clearTimeout(catalogQualityTimer);const started=Date.now();async function poll(){const f=document.getElementById('catalog-editor');if(!f||Number(f.dataset.id)!==identifier||!document.getElementById('dialog').open)return;if(Date.now()-started>180000){document.getElementById('catalog-form-error').textContent='Не удалось получить результат проверки. Обновите каталог и откройте «Подробнее».';f.querySelector('[value=assess]').disabled=false;return}try{const cat=await request('/catalog'),current=document.getElementById('catalog-editor');if(current!==f)return;state.data.ai.catalog=cat;const m=cat.models.find(x=>x.id===identifier);if(!m)return;f.dataset.version=String(m.version);renderAssessmentStatus(m,m.quality_state!=='pending');if(m.quality_state!=='pending'){f.querySelector('[value=assess]').disabled=false;return}}catch(error){}catalogQualityTimer=setTimeout(poll,4000)}catalogQualityTimer=setTimeout(poll,4000)}
function showModelPlanUpgrade(plan='aichating_pro'){const arg=['aichating_pro','ai_pro'].includes(plan)?'aichating_pro':plan==='aichating_plus'?'aichating_plus':'ai';sheet('Недоступно на вашем плане',`<button class="btn primary wide" data-action="bot" data-arg="${arg}">Выбрать подписку AIChating</button>`)}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-catalog],[data-catalog-choose],[data-catalog-edit],[data-catalog-delete],[data-catalog-icon],[data-catalog-report],[data-catalog-free]');if(!b)return;try{if(b.dataset.catalog)return openCatalog(b.dataset.catalog);if(b.dataset.catalogEdit)return catalogEditor(b.dataset.catalogEdit);if(b.dataset.catalogIcon)return companyIconEditor(b.dataset.catalogIcon);if(b.dataset.catalogReport)return showAssessmentDetails(b.dataset.catalogReport,b);b.disabled=true;if(b.dataset.catalogFree){const want=b.dataset.free==='1';const cat=await request('/catalog',{method:'POST',body:JSON.stringify({action:'set_free',id:Number(b.dataset.catalogFree),is_free:want})});state.data.ai.catalog=cat;paintCatalog(cat,catalogMode,catalogTaskId,catalogSession);toast(want?'Модель отмечена как Free':'Убрано из Free-моделей');return}if(b.dataset.catalogDelete){if(!confirm('Убрать модель из каталога?'))return;await request('/catalog',{method:'POST',body:JSON.stringify({action:'delete',id:Number(b.dataset.catalogDelete),version:Number(b.dataset.version)})});return openCatalog()}if(b.dataset.mode==='task'){const group=state.group,latest=await request('/groups/'+group);if(group!==state.group)return;state.data=latest;const chosen=b.dataset.catalogChoose,mlvl=Number(latest.ai.model_level||0);if(chosen==='flash'||chosen==='pro'){const req=chosen==='pro'?2:1;if(mlvl<req){showModelPlanUpgrade(req>=2?'aichating_plus':'ai');return}aiTaskEditor(b.dataset.task,chosen);return}const selected=(latest.ai.catalog?.models||[]).find(m=>m.source===chosen);if(!selected)throw Error('Модель больше недоступна. Обновите каталог.');const req=Number(selected.model_level||(selected.requires_max?3:selected.requires_pro?2:1));if(mlvl<req){showModelPlanUpgrade(req>=3?'aichating_pro':req>=2?'aichating_plus':'ai');return}aiTaskEditor(b.dataset.task,chosen);return}await save(b.dataset.mode==='image'?'ai_image_source':'ai_chat_source',b.dataset.catalogChoose);closeDialog();toast('Модель сохранена')}catch(error){if(error.code==='plan_required'){showModelPlanUpgrade(error.requiredPlan);return}const area=document.getElementById('catalog-error');if(area)area.textContent=error.message;else toast(error.message)}finally{b.disabled=false}});
document.addEventListener('submit',async e=>{if(!['catalog-editor','company-icon-editor','catalog-recommended-form'].includes(e.target.id))return;e.preventDefault();const f=e.target,buttons=[...f.querySelectorAll('[type=submit]')],action=e.submitter?.value||'save',data=new FormData(f);if(f.id==='catalog-recommended-form'){const r1=(data.get('rec1')||'').toString().trim(),r2=(data.get('rec2')||'').toString().trim(),err=document.getElementById('catalog-rec-error');if(err)err.textContent='';if(r1&&r2&&r1===r2){if(err)err.textContent='Выберите две разные модели.';return}buttons.forEach(b=>b.disabled=true);try{const cat=await request('/catalog',{method:'POST',body:JSON.stringify({action:'recommended',sources:[r1,r2].filter(Boolean)})});state.data.ai.catalog=cat;paintCatalog(cat,catalogMode,catalogTaskId,catalogSession);toast('Рекомендуемые модели сохранены')}catch(error){if(err)err.textContent=error.message;else toast(error.message)}finally{buttons.forEach(b=>b.disabled=false)}return}buttons.forEach(b=>b.disabled=true);let pending=false;try{let payload;if(f.id==='company-icon-editor')payload={action:'icon',id:Number(f.dataset.id),icon_version:Number(f.dataset.version),url:data.get('url')};else if(action==='assess')payload={action:'assess',...(f.dataset.id?{id:Number(f.dataset.id),version:Number(f.dataset.version)}:{name:data.get('name'),model_id:data.get('model_id')})};else payload={action:'save',name:data.get('name'),model_id:data.get('model_id')};const cat=await request('/catalog',{method:'POST',body:JSON.stringify(payload)});state.data.ai.catalog=cat;if(f.id==='catalog-editor'&&action==='assess'){const m=cat.models.find(x=>x.model_id===data.get('model_id'));if(m){f.dataset.id=String(m.id);f.dataset.version=String(m.version);f.querySelector('[name=model_id]').readOnly=true;pending=m.quality_state==='pending';document.querySelectorAll('#catalog-editor .catalog-check-panel').forEach(p=>p.remove());renderAssessmentStatus(m);watchCatalogQuality(m.id)}document.getElementById('catalog-form-error').textContent=''}else{await openCatalog(catalogMode,catalogTaskId);toast(f.id==='company-icon-editor'?'Иконка компании сохранена':'Модель сохранена')}}catch(error){const area=document.getElementById(f.id==='company-icon-editor'?'company-icon-error':'catalog-form-error');if(area)area.textContent=error.message}finally{buttons.forEach(b=>b.disabled=pending&&b.value==='assess')}});
let companyIconPreviewTimer=null;
document.addEventListener('input',e=>{if(e.target.id!=='company-icon-url')return;clearTimeout(companyIconPreviewTimer);const field=e.target;companyIconPreviewTimer=setTimeout(()=>{if(!field.isConnected)return;const img=document.getElementById('company-icon-preview'),note=document.getElementById('company-icon-preview-note');try{const url=new URL(field.value);if(url.protocol!=='https:'||url.username||url.password)throw Error();img.hidden=false;img.src=url.href;note.textContent=''}catch(error){img.hidden=true;note.textContent=field.value?'Введите HTTPS-ссылку':'Будет использована автоматическая иконка'}},350)});
document.addEventListener('change',e=>{if(e.target.matches('#ai-task-editor select[name=source]')&&e.target.value==='catalog'){const f=e.target.closest('form'),d=new FormData(f);catalogTaskDraft={name:d.get('name'),prompt:d.get('prompt'),interval:Number(d.get('interval'))*60,search_query:d.get('search_query')};openCatalog('task',f.dataset.id)}});
document.getElementById('dialog').addEventListener('close',()=>{if(document.getElementById('dialog').open)return;catalogSession++;clearInterval(catalogTimer);clearTimeout(catalogQualityTimer);clearTimeout(companyIconPreviewTimer)});

function modelModalities(m){const labels={text:'Текст',image:'Изображения',audio:'Аудио',video:'Видео',file:'Документы'};const paths={text:'M4 5h16M12 5v15M8 20h8',image:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8h.01',audio:'M4 9v6M8 5v14M12 2v20M16 5v14M20 9v6',video:'M3 5h13v14H3zM16 10l5-3v10l-5-3',file:'M5 2h9l5 5v15H5zM14 2v6h5M8 13h8M8 17h8'};const parts=(values)=>values.map(v=>`<span class="modality" title="${esc(labels[v]||v)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[v]||paths.file}"/></svg><span class="sr-only">${esc(labels[v]||v)}</span></span>`).join('');return `<div class="model-modalities" aria-label="Поддерживаемые форматы"><div><small>Вход</small><div>${parts(m.input_modalities||['text'])}</div></div><span class="modality-arrow" aria-hidden="true">→</span><div><small>Выход</small><div>${parts(m.output_modalities||['text'])}</div></div></div>`}

/* === demo catalog override === */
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

/* === controls.js === */
/* Keep original inputs as the source of truth for existing form handlers. */
(()=>{let popup=null,anchor=null;const enhanced=new WeakMap();
function close(focus=false){popup?.remove();popup=null;if(anchor){anchor.setAttribute('aria-expanded','false');if(focus)anchor.focus()}anchor=null}
function place(box,b){const r=b.getBoundingClientRect(),width=Math.min(innerWidth-24,Math.max(r.width,box.classList.contains('color-editor')?250:180));box.style.width=width+'px';box.style.left=Math.max(12,Math.min(r.left,innerWidth-width-12))+'px';const h=Math.min(box.scrollHeight,310);box.style.top=(innerHeight-r.bottom>h+12?r.bottom+5:Math.max(12,r.top-h-5))+'px'}
function show(box,b){close();popup=box;anchor=b;(b.closest('dialog[open]')||document.body).append(box);b.setAttribute('aria-expanded','true');place(box,b)}
function dispatch(input){input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))}
function label(input){return input.getAttribute('aria-label')||document.querySelector(`label[for="${CSS.escape(input.id)}"]`)?.textContent||input.previousElementSibling?.textContent||'Выбрать'}
function select(input){if(input.multiple||input.size>1)return;const wrap=document.createElement('span');wrap.className='select-control';input.before(wrap);wrap.append(input);input.classList.add('native-control');input.tabIndex=-1;input.setAttribute('aria-hidden','true');const b=document.createElement('button');b.type='button';b.className='select-button';b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false');wrap.append(b);const update=()=>{const text=input.selectedOptions[0]?.textContent||'Выбрать';b.replaceChildren();const name=document.createElement('span');name.textContent=text;const arrow=document.createElement('span');arrow.textContent='⌄';arrow.setAttribute('aria-hidden','true');b.append(name,arrow);b.disabled=input.disabled;b.setAttribute('aria-label',label(input)+': '+text)};enhanced.set(input,update);update();input.addEventListener('change',update);input.addEventListener('invalid',()=>b.focus());b.addEventListener('click',()=>{if(anchor===b){close();return}const box=document.createElement('div');box.className='control-popup';box.setAttribute('role','listbox');box.setAttribute('aria-label',label(input));for(const option of input.options){const item=document.createElement('button');item.type='button';item.className='control-option';item.setAttribute('role','option');item.setAttribute('aria-selected',String(option.selected));item.disabled=option.disabled;const name=document.createElement('span');name.textContent=option.textContent;item.append(name);if(option.selected){const check=document.createElement('span');check.textContent='✓';item.append(check)}item.onclick=()=>{input.value=option.value;close(true);dispatch(input)};box.append(item)}show(box,b);const selected=box.querySelector('[aria-selected=true]');(selected||box.querySelector('button:not(:disabled)'))?.focus();selected?.scrollIntoView({block:'nearest'});place(box,b)});b.addEventListener('keydown',e=>{if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();b.click()}})}
function color(input){const b=document.createElement('button');b.type='button';b.className='color-button';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');input.before(b);input.classList.add('native-control');input.tabIndex=-1;input.setAttribute('aria-hidden','true');const update=()=>{b.replaceChildren();const swatch=document.createElement('i');swatch.style.background=input.value;b.append(swatch);const text=document.createElement('span');text.textContent=input.value.toUpperCase();b.append(text);b.disabled=input.disabled;b.setAttribute('aria-label',label(input)+': '+input.value)};enhanced.set(input,update);update();input.addEventListener('input',update);input.addEventListener('change',update);b.onclick=()=>{if(anchor===b){close();return}const box=document.createElement('div');box.className='control-popup color-editor';box.setAttribute('role','dialog');box.setAttribute('aria-label','Цвет');const preview=document.createElement('div');preview.className='color-preview';box.append(preview);const hex=document.createElement('input');hex.type='text';hex.maxLength=7;hex.setAttribute('aria-label','HEX цвет');const sliders=[];const rgb=()=>[1,3,5].map(i=>parseInt(input.value.slice(i,i+2),16));function refresh(){preview.style.background=input.value;hex.value=input.value.toUpperCase();rgb().forEach((v,i)=>sliders[i].value=v)}function set(value){input.value=value;dispatch(input);if(input.isConnected)refresh();else close()}['Красный','Зелёный','Синий'].forEach((name,i)=>{const l=document.createElement('label');l.textContent=name;const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='255';slider.setAttribute('aria-label',name);sliders.push(slider);slider.oninput=()=>{const values=rgb();values[i]=Number(slider.value);set('#'+values.map(v=>v.toString(16).padStart(2,'0')).join(''))};l.append(slider);box.append(l)});hex.onchange=()=>{const value=hex.value.startsWith('#')?hex.value:'#'+hex.value;if(/^#[0-9a-f]{6}$/i.test(value))set(value);else refresh()};box.append(hex);const palette=document.createElement('div');palette.className='color-palette';['#000000','#ffffff','#ff5353','#ffc857','#8fd5ad','#67b4ff','#ac87ef','#ff91c0'].forEach(value=>{const item=document.createElement('button');item.type='button';item.style.background=value;item.setAttribute('aria-label',value);item.onclick=()=>set(value);palette.append(item)});box.append(palette);refresh();show(box,b);hex.focus()}}
function scan(){if(anchor&&!anchor.isConnected)close();document.querySelectorAll('select,input[type=color]').forEach(input=>{if(enhanced.has(input))return;if(input.tagName==='SELECT')select(input);else color(input)})}
let scheduled=false;new MutationObserver(records=>{for(const record of records){const input=record.target.closest?.('select,input[type=color]');if(input&&enhanced.has(input))enhanced.get(input)()}if(!scheduled){scheduled=true;queueMicrotask(()=>{scheduled=false;scan()})}}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','value','selected']});
document.addEventListener('pointerdown',e=>{if(popup&&!popup.contains(e.target)&&!anchor?.contains(e.target))close()},true);document.addEventListener('keydown',e=>{if(!popup)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true)}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)&&popup.getAttribute('role')==='listbox'){e.preventDefault();const options=[...popup.querySelectorAll('button:not(:disabled)')];const i=options.indexOf(document.activeElement);const n=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;options[n]?.focus()}},true);document.addEventListener('scroll',e=>{if(popup&&!popup.contains(e.target))close()},true);window.addEventListener('resize',()=>close());document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',()=>close()));scan();
})();

/* === rewards.js === */
/* GTBucks, AdsGram Rewarded (block 63941), GolkaAI Free ad reset/topup, Friend 3-ad Promo, & Winter Theme */
(() => {
'use strict';

window.golkaRewards = {
  snapshot: null,
  proofs: null,
  dmSettings: null,
  proofsFilter: 'all',
  theme: { active: 'default', unlocked: ['default'], winter_unlocked: false, winter_available: true, winter_price_gtbucks: 10 },
  gtbucks: 0,
  busy: false,
  promoTimer: null,
};

function escR(v) {
  return typeof esc === 'function'
    ? esc(v)
    : String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function durR(sec) {
  sec = Math.max(0, Math.ceil(Number(sec) || 0));
  if (!sec) return 'Доступно сейчас';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h ? h + 'ч' : '', m ? m + 'м' : '', (!h && !m) || s ? s + 'с' : ''].filter(Boolean).join(' ');
}

function ensureSnowLayer(active) {
  let el = document.getElementById('golka-winter-snow');
  const reduced = typeof isReducedMotion === 'function'
    ? isReducedMotion()
    : document.documentElement.classList.contains('tg-power-save');
  if (!active || reduced) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'golka-winter-snow';
    el.className = 'winter-snow';
    el.setAttribute('aria-hidden', 'true');
    let flakes = '';
    for (let i = 0; i < 18; i++) flakes += '<i></i>';
    el.innerHTML = flakes;
    document.body.prepend(el);
  }
}

window.applyGolkaTheme = function applyGolkaTheme(themeInfo) {
  if (!themeInfo) return;
  window.golkaRewards.theme = { ...window.golkaRewards.theme, ...themeInfo };
  const active = themeInfo.active === 'winter' && themeInfo.winter_unlocked ? 'winter' : 'default';
  if (active === 'winter') {
    document.documentElement.setAttribute('data-theme', 'winter');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  try { localStorage.setItem('golka.theme', active); } catch {}
  try {
    const color = active === 'winter' ? '#040914' : '#000000';
    window.Telegram?.WebApp?.setHeaderColor?.(color);
    window.Telegram?.WebApp?.setBackgroundColor?.(color);
  } catch {}
  ensureSnowLayer(active === 'winter');
};

window.syncRewardsFromMe = function syncRewardsFromMe(me) {
  if (!me) return;
  if (typeof me.gtbucks === 'number') window.golkaRewards.gtbucks = me.gtbucks;
  if (me.theme) window.applyGolkaTheme(me.theme);
};

async function fetchRewardsSnapshot(promoToken = '') {
  if (state.demo) {
    const unlocked = [...window.golkaRewards.theme.unlocked];
    const snap = {
      block_id: '63941',
      gtbucks: {
        balance: window.golkaRewards.gtbucks || 12,
        per_ad: 1,
        per_energy: 5,
        price_prem_3d: 20,
        price_winter_theme: 10,
        hour_used: 0,
        hour_max: 2,
        day_used: 1,
        day_max: 5,
        can_watch: true,
        wait_sec: 0,
      },
      energy_balance: state.data?.wallet?.energy ?? 42,
      theme: { ...window.golkaRewards.theme, unlocked },
      gtb_premium: { active: false, ad_tier: 'none', is_friend_promo: false },
      free_ai: {
        month_percent: 45,
        week_percent: 20,
        window_percent: 0,
        can_reset: true,
        reset_cooldown_left: 0,
        can_topup: true,
        topup_cooldown_left: 0,
        topup_month_count: 1,
        topup_month_max: 5,
        topup_step_usd: 0.007,
        month_bonus_nano: 7000000,
      },
      promo_ads: promoToken
        ? { token: promoToken, views: 1, required: 3, cooldown_left: 0, eligible: true, error: '' }
        : null,
    };
    window.golkaRewards.snapshot = snap;
    return snap;
  }
  const q = promoToken ? '?promo=' + encodeURIComponent(promoToken) : '';
  const snap = await request('/rewards' + q);
  window.golkaRewards.snapshot = snap;
  if (snap?.gtbucks) window.golkaRewards.gtbucks = snap.gtbucks.balance;
  if (snap?.theme) window.applyGolkaTheme(snap.theme);
  return snap;
}

async function fetchRewardProofs() {
  if (state.demo) {
    const now = Date.now() / 1000;
    const demo = {
      summary: { total_payouts: 24, unique_users: 11, gtbucks_issued: 85, premium_issued: 3, themes_issued: 2, channel_url: '' },
      items: [
        { tx_id: 'GTB-104', recipient: '@gol… (ID •••3132)', is_me: true, title: 'Просмотр рекламы AdsGram', reward: '+1 GTBucks', source: 'AdsGram / GTBucks', created: now - 180 },
        { tx_id: 'PREM-19', recipient: '@ale… (ID •••4821)', is_me: false, title: 'Выдан GTBPremium · 3 дня (за GTBucks)', reward: '3 дн. Premium', source: 'GTBPremium', created: now - 1600 },
        { tx_id: 'THM-7', recipient: '@mar… (ID •••9014)', is_me: false, title: 'Открыта Зимняя тема (за GTBucks)', reward: '❄️ Навсегда', source: 'Магазин тем', created: now - 5400 },
      ],
      my_history: [
        { tx_id: 'GTB-104', recipient: '@gol… (ID •••3132)', is_me: true, title: 'Просмотр рекламы AdsGram', reward: '+1 GTBucks', source: 'AdsGram / GTBucks', created: now - 180 },
      ],
      leaderboard: [
        { rank: 1, recipient: '@ale… (ID •••4821)', is_me: false, gtbucks: 24, rewards_count: 9 },
        { rank: 2, recipient: '@gol… (ID •••3132)', is_me: true, gtbucks: 15, rewards_count: 6 },
      ],
    };
    window.golkaRewards.proofs = demo;
    return demo;
  }
  const res = await request('/rewards/proofs');
  window.golkaRewards.proofs = res;
  return res;
}

async function fetchDmSettings() {
  if (state.demo) {
    const snap = window.golkaRewards.snapshot || await fetchRewardsSnapshot();
    const dm = {
      dm_ai: {
        plan_title: 'GolkaAI Free ($0.07/мес)',
        is_paid: false,
        sub: null,
        free: snap.free_ai || { month_percent: 45, week_percent: 20, window_percent: 0, can_reset: true, reset_cooldown_left: 0, can_topup: true, topup_cooldown_left: 0, topup_month_count: 1, topup_month_max: 5 },
        model_level: 0,
        ai_chat_source: 'flash',
        ai_chat_search: true,
        ai_images_enabled: true,
        ai_chat_prompt: 'Помогай пользователю кратко и по делу.',
        tokens_text: '12 Т',
      },
      gtb_premium: snap.gtb_premium || { active: false, force_adult_consent: false },
      reminders: { enabled: true, can_disable: false },
      ad_consent: true,
      theme: window.golkaRewards.theme,
      gtbucks: window.golkaRewards.gtbucks || 12,
    };
    window.golkaRewards.dmSettings = dm;
    return dm;
  }
  const dm = await request('/dm-settings');
  window.golkaRewards.dmSettings = dm;
  if (typeof dm?.gtbucks === 'number') window.golkaRewards.gtbucks = dm.gtbucks;
  if (dm?.theme) window.applyGolkaTheme(dm.theme);
  return dm;
}

async function runDmSettingsAction(payload) {
  if (state.demo) {
    const dm = window.golkaRewards.dmSettings || await fetchDmSettings();
    if (payload.action === 'dm_ai_field') dm.dm_ai[payload.field] = payload.value;
    else if (payload.action === 'reminders') dm.reminders.enabled = !!payload.enabled;
    else if (payload.action === 'force_adult_consent') dm.gtb_premium.force_adult_consent = !!payload.enabled;
    else if (payload.action === 'ad_consent') dm.ad_consent = true;
    toast('Обновлено в демонстрации');
    return dm;
  }
  const dm = await request('/dm-settings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  window.golkaRewards.dmSettings = dm;
  if (typeof dm?.gtbucks === 'number') window.golkaRewards.gtbucks = dm.gtbucks;
  if (dm?.theme) window.applyGolkaTheme(dm.theme);
  return dm;
}

function fmtProofDate(ts) {
  try {
    return new Date(Number(ts || 0) * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function renderAdPlacementsCard() {
  return `
    <div class="ad-placement-box">
      <strong>Места показа рекламы (AdsGram Rewarded · #63941)</strong>
      <small>
        1) Главный экран и окно «GTBucks и награды» — кнопка <b>«🎬 Смотреть рекламу · +1 GTBucks»</b>;<br>
        2) Раздел <b>GolkaAI Free</b> — кнопки сброса лимита и пополнения +10%;<br>
        3) Экран активации <b>GTBPremium от друга</b> (?startapp=prem_ad_…) — 3 просмотра.<br>
        Реклама запускается только по нажатию кнопки пользователем.
      </small>
    </div>
  `;
}

async function waitForAdsgram(timeoutMs = 3500) {
  if (window.Adsgram) return window.Adsgram;
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    await new Promise(r => setTimeout(r, 100));
    if (window.Adsgram) return window.Adsgram;
  }
  return null;
}

async function watchAdsgram(purpose, target = '', promoToken = '') {
  if (window.golkaRewards.busy) return;
  window.golkaRewards.busy = true;
  try {
    if (state.demo) {
      await new Promise(r => setTimeout(r, 600));
      if (purpose === 'gtbucks') {
        window.golkaRewards.gtbucks = (window.golkaRewards.gtbucks || 12) + 1;
        toast('+1 GTBucks начислен (демо)');
      } else {
        toast('Реклама просмотрена (демо)');
      }
      return { ok: true };
    }
    const sdk = await waitForAdsgram();
    if (!sdk) {
      throw new Error('Модуль рекламы не загрузился. Отключите блокировщик рекламы и попробуйте снова.');
    }
    const intent = await request('/adsgram/intent', {
      method: 'POST',
      body: JSON.stringify({ purpose, target }),
    });
    const controller = sdk.init({ blockId: String(intent.block_id || '63941') });
    await controller.show();

    const deadline = Date.now() + 9000;
    let status = null;
    while (Date.now() < deadline) {
      status = await request(
        '/adsgram/status?intent_id=' + encodeURIComponent(intent.intent_id) +
        (promoToken ? '&promo=' + encodeURIComponent(promoToken) : '')
      );
      if (status.state !== 'pending') break;
      await new Promise(r => setTimeout(r, 850));
    }
    if (status?.snapshot) {
      window.golkaRewards.snapshot = status.snapshot;
      if (status.snapshot.gtbucks) window.golkaRewards.gtbucks = status.snapshot.gtbucks.balance;
      if (status.snapshot.theme) window.applyGolkaTheme(status.snapshot.theme);
    }
    if (status?.state === 'completed') {
      toast(status.result?.message || 'Награда начислена!');
      return status.result;
    }
    if (status?.state === 'rejected') {
      throw new Error(status.result?.error || 'Не удалось начислить награду.');
    }
    toast('Просмотр проверяется, баланс обновится через пару секунд.');
    return null;
  } catch (err) {
    const msg = err?.message || (err?.description ? String(err.description) : 'Реклама была закрыта или недоступна.');
    toast(msg);
    return null;
  } finally {
    window.golkaRewards.busy = false;
  }
}

async function runRewardsAction(payload) {
  if (state.demo) {
    if (payload.action === 'set_theme') {
      window.applyGolkaTheme({ active: payload.theme });
      toast(payload.theme === 'winter' ? '❄️ Зимняя тема включена' : 'Стандартная тема включена');
      if (typeof render === 'function' && state.data) render();
      return window.golkaRewards.snapshot;
    }
    if (payload.action === 'buy_winter_theme') {
      window.golkaRewards.gtbucks = Math.max(0, (window.golkaRewards.gtbucks || 12) - 10);
      window.applyGolkaTheme({ active: 'winter', winter_unlocked: true, unlocked: ['default', 'winter'] });
      toast('❄️ Зимняя тема куплена! (демо)');
      if (typeof render === 'function' && state.data) render();
      return fetchRewardsSnapshot();
    }
    toast('В демонстрации действие не изменяет аккаунт.');
    return window.golkaRewards.snapshot;
  }
  const res = await request('/rewards/action', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (res?.snapshot) {
    window.golkaRewards.snapshot = res.snapshot;
    if (res.snapshot.gtbucks) window.golkaRewards.gtbucks = res.snapshot.gtbucks.balance;
    if (res.snapshot.theme) window.applyGolkaTheme(res.snapshot.theme);
  }
  if (typeof render === 'function' && state.data) render();
  return res;
}

function renderRewardsHtml(snap, focus = '') {
  const g = snap.gtbucks || {};
  const th = snap.theme || {};
  const fr = snap.free_ai || {};
  const energy = Number(snap.energy_balance ?? state.data?.wallet?.energy ?? 0);
  const prem = snap.gtb_premium || {};
  const resetHint = fr.reset_cooldown_left > 0
    ? 'Доступно через ' + durR(fr.reset_cooldown_left)
    : (fr.can_reset ? 'Сбросит 5ч / недельное окно (в рамках месяца)' : 'Лимит окон полный или исчерпан месячный лимит');
  const topupHint = fr.topup_month_count >= (fr.topup_month_max || 5)
    ? `Максимум на этот месяц (${fr.topup_month_count}/${fr.topup_month_max || 5})`
    : fr.topup_cooldown_left > 0
      ? `Через ${durR(fr.topup_cooldown_left)} (${fr.topup_month_count}/${fr.topup_month_max || 5} в мес.)`
      : `+$0.007 к месячному лимиту (${fr.topup_month_count || 0}/${fr.topup_month_max || 5} в мес., 1/день)`;

  const capsLine = g.can_watch
    ? `Сегодня: ${g.day_used || 0}/${g.day_max || 5} · За час: ${g.hour_used || 0}/${g.hour_max || 2}`
    : `Лимит достигнут · подождите ${durR(g.wait_sec || 0)}`;

  return `
    <div class="tg-seg" role="tablist" style="--seg-idx:0;--seg-count:2;margin-bottom:14px">
      <span class="tg-seg-thumb" aria-hidden="true"></span>
      <button type="button" role="tab" class="is-active" data-action="open-rewards" aria-pressed="true">Награды</button>
      <button type="button" role="tab" data-action="open-proofs" aria-pressed="false">Выплаты и лидеры</button>
    </div>
    <div class="gtb-hero-card">
      <div class="gtb-hero-top">
        <span class="gtb-pill">GTBucks · Блок 63941</span>
        <span class="caption">${escR(capsLine)}</span>
      </div>
      <div class="gtb-balance">${escR(g.balance ?? 0)} <span>GTBucks</span></div>
      <button type="button" class="btn primary wide" data-reward-watch="gtbucks" ${g.can_watch ? '' : 'disabled'}>
        🎬 Смотреть рекламу · +1 GTBucks
      </button>
    </div>

    ${renderAdPlacementsCard()}

    <div class="tg-section-title">Магазин за GTBucks</div>
    <div class="card tg-group">
      <div class="row">
        <div class="row-body">
          <strong>💎 GTBPremium · 3 дня</strong>
          <small>${prem.active && prem.ad_tier === 'full' ? 'Подписка уже активна (продлит срок)' : 'Убирает рекламу и включает привилегии'}</small>
        </div>
        <button type="button" class="btn secondary" data-reward-action="buy_prem_3d" ${(g.balance || 0) >= (g.price_prem_3d || 20) ? '' : 'disabled'}>
          ${g.price_prem_3d || 20} GTB
        </button>
      </div>
      <div class="row">
        <div class="row-body">
          <strong>❄️ Зимняя тема</strong>
          <small>${th.winter_unlocked
            ? (th.active === 'winter' ? 'Куплена и активна' : 'Куплена навсегда · выключена')
            : (th.winter_available ? 'Эксклюзив до 1 января · остаётся навсегда' : 'Продажа завершилась 1 января')}</small>
        </div>
        ${th.winter_unlocked
          ? `<button type="button" class="btn secondary" data-reward-theme="${th.active === 'winter' ? 'default' : 'winter'}">${th.active === 'winter' ? 'Выключить' : 'Включить'}</button>`
          : (th.winter_available
            ? `<button type="button" class="btn secondary" data-reward-action="buy_winter_theme" ${(g.balance || 0) >= (g.price_winter_theme || 10) ? '' : 'disabled'}>${g.price_winter_theme || 10} GTB</button>`
            : '<span class="caption">Закрыто</span>')}
      </div>
    </div>

    <div class="tg-section-title">Обмен молний ⚡ → GTBucks</div>
    <div class="card">
      <p class="caption" style="margin-top:0">Курс: 1 ⚡ = 5 GTBucks · Ваш баланс: <b>${escR(energy)} ⚡</b></p>
      <div class="gtb-energy-grid">
        ${[1, 2, 4, 10].map(n => `
          <button type="button" class="btn secondary" data-reward-buy-energy="${n}" ${energy >= n ? '' : 'disabled'}>
            <strong>${n * 5} GTB</strong>
            <small>${n} ⚡</small>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="tg-section-title">GolkaAI в ЛС</div>
    <div class="card tg-group">
      <button type="button" class="row" data-action="open-dm-settings">
        <div class="row-body">
          <strong>🤖 Лимиты GolkaAI Free и настройки ЛС</strong>
          <small>${escR(fr.month_percent ?? 100)}% мес · ${escR(fr.week_percent ?? 100)}% нед · ${escR(fr.window_percent ?? 100)}% 5ч · сброс и +10%</small>
        </div>
        <span>›</span>
      </button>
    </div>
    ${!state.groups?.length ? `<div style="margin-top:12px"><button type="button" class="btn secondary wide" data-action="connect-bot">Подключить группу в боте</button></div>` : ''}
  `;
}

function renderDmSettingsHtml(dm, focus = '') {
  const ai = dm?.dm_ai || {};
  const fr = ai.free || {};
  const gp = dm?.gtb_premium || {};
  const rem = dm?.reminders || { enabled: true, can_disable: false };
  const ps = typeof isPowerSaveOn === 'function' ? isPowerSaveOn() : document.documentElement.classList.contains('tg-power-save');

  const winData = ai.is_paid && ai.sub ? ai.sub : fr;
  const resetHint = fr.reset_cooldown_left > 0
    ? 'Через ' + durR(fr.reset_cooldown_left)
    : (fr.can_reset ? 'Сбросит 5ч / недельное окно за рекламу' : 'Лимит окон полный или исчерпан месяц');
  const topupHint = fr.topup_month_count >= (fr.topup_month_max || 5)
    ? `Максимум на этот месяц (${fr.topup_month_count}/${fr.topup_month_max || 5})`
    : fr.topup_cooldown_left > 0
      ? `Через ${durR(fr.topup_cooldown_left)} (${fr.topup_month_count}/${fr.topup_month_max || 5} в мес.)`
      : `+$0.007 к месяцу за рекламу (${fr.topup_month_count || 0}/${fr.topup_month_max || 5}, 1/день)`;

  const botUser = state?.bot || 'GolMod_bot';
  return `
    <div class="tg-section-title">GolkaAI в личных сообщениях</div>
    <div class="card${focus === 'free_ai' ? ' is-highlighted' : ''}">
      <div class="row" style="padding:0 0 8px;border:0;min-height:0">
        <div class="row-body">
          <strong>${escR(ai.plan_title || 'GolkaAI Free ($0.07/мес)')}</strong>
          <small>ИИ Токены: ${escR(ai.tokens_text || '0 Т')}</small>
        </div>
        <span class="chip ${ai.is_paid ? 'on' : ''}">${ai.is_paid ? 'Подписка' : 'Free'}</span>
      </div>
      <div class="ai-windows" style="margin-top:4px">
        <div class="ai-win"><strong>${escR(winData.month_percent ?? 100)}%</strong><small>месяц</small></div>
        <div class="ai-win"><strong>${escR(winData.week_percent ?? 100)}%</strong><small>неделя</small></div>
        <div class="ai-win"><strong>${escR(winData.window_percent ?? 100)}%</strong><small>${escR(winData.window_short || '5 часов')}</small></div>
      </div>
      ${!ai.is_paid ? `
        <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
          <button type="button" class="btn secondary wide" data-reward-watch="free_reset" data-from-dm="1" ${fr.can_reset ? '' : 'disabled'}>
            🔄 Сбросить окно (5ч / нед.) за рекламу
          </button>
          <small class="caption">${escR(resetHint)}</small>
          <button type="button" class="btn secondary wide" data-reward-watch="free_topup" data-from-dm="1" ${fr.can_topup ? '' : 'disabled'}>
            ➕ +10% к месячному лимиту за рекламу
          </button>
          <small class="caption">${escR(topupHint)}</small>
        </div>
      ` : ''}
    </div>

    <div class="card tg-group">
      <div class="row">
        <div class="row-body"><strong>Поиск в интернете (ЛС)</strong><small>Веб-поиск для ответов ИИ в личных сообщениях</small></div>
        <button type="button" class="switch" role="switch" aria-label="Поиск в интернете" aria-checked="${!!ai.ai_chat_search}" data-dm-toggle="ai_chat_search"></button>
      </div>
      <div class="row">
        <div class="row-body"><strong>Генерация изображений (ЛС)</strong><small>Создание картинок в личном чате с ботом</small></div>
        <button type="button" class="switch" role="switch" aria-label="Генерация изображений" aria-checked="${!!ai.ai_images_enabled}" data-dm-toggle="ai_images_enabled"></button>
      </div>
      <button type="button" class="row" data-action="dm-prompt-edit">
        <div class="row-body"><strong>Свой промпт ИИ в ЛС</strong><small>${escR((ai.ai_chat_prompt || 'Стандартный промпт').slice(0, 72))}</small></div>
        <span>›</span>
      </button>
      <button type="button" class="row" data-dm-action="dm_ai_clear">
        <div class="row-body"><strong>Очистить историю в ЛС</strong><small>Сбросить контекст диалога с ботом</small></div>
        <span>›</span>
      </button>
      <button type="button" class="row" data-action="panel-url" data-arg="https://t.me/${escR(botUser)}?start=ask">
        <div class="row-body"><strong>Модели, приватность и подписки ИИ</strong><small>Открыть меню GolkaAI в личном чате бота</small></div>
        <span>›</span>
      </button>
    </div>

    <div class="tg-section-title">Личные сообщения и приватность</div>
    <div class="card tg-group">
      <div class="row">
        <div class="row-body">
          <strong>Напоминания бота в ЛС</strong>
          <small>${rem.can_disable ? 'Отключены или доступны к отключению' : 'Отключаются после оплаты доступа, покупки в боте или в группе >10 активных'}</small>
        </div>
        <button type="button" class="switch" role="switch" aria-label="Напоминания в ЛС" aria-checked="${!!rem.enabled}" data-dm-toggle="reminders"></button>
      </div>
      <div class="row">
        <div class="row-body">
          <strong>Принудительное согласие 18+ РП</strong>
          <small>${gp.active ? 'Запрос согласия в РП 18+ во всех группах' : 'Доступно с активной подпиской GTBPremium'}</small>
        </div>
        <button type="button" class="switch" role="switch" aria-label="Принудительное согласие 18+" aria-checked="${!!gp.force_adult_consent}" data-dm-toggle="force_adult_consent" ${gp.active ? '' : 'disabled'}></button>
      </div>
      <div class="row">
        <div class="row-body"><strong>Согласие на показ рекламы</strong><small>${dm.ad_consent ? 'Подтверждено в боте и приложении' : 'Требуется перед использованием бота в ЛС'}</small></div>
        ${dm.ad_consent ? '<span class="proof-verified">✓ Активно</span>' : '<button type="button" class="btn secondary" data-dm-action="ad_consent">Подтвердить</button>'}
      </div>
    </div>

    <div class="tg-section-title">Интерфейс приложения</div>
    <div class="card tg-group">
      <div class="row">
        <div class="row-body"><strong>Режим энергосбережения</strong><small>Отключает все анимации интерфейса</small></div>
        <button type="button" class="switch" role="switch" aria-label="Режим энергосбережения" aria-checked="${!!ps}" data-ui-pref="power-save"></button>
      </div>
    </div>
  `;
}

function renderThemesHtml(snap) {
  const th = snap?.theme || window.golkaRewards.theme || {};
  const gtb = Number(snap?.gtbucks?.balance ?? window.golkaRewards.gtbucks ?? 0);
  const price = Number(snap?.gtbucks?.price_winter_theme ?? th.winter_price_gtbucks ?? 10);
  const isLegacy = /legacy\.html$/i.test(location.pathname);

  return `
    <div class="tg-section-title">Цветовая тема</div>
    <div class="card tg-group">
      <button type="button" class="row" data-theme-pick="default">
        <div class="row-body">
          <strong>🌑 Стандартная (OLED Dark)</strong>
          <small>Строгая чёрная тема Telegram</small>
        </div>
        ${th.active !== 'winter' ? '<span class="proof-verified">✓ Выбрана</span>' : '<span>›</span>'}
      </button>
      ${th.winter_unlocked ? `
        <button type="button" class="row" data-theme-pick="winter">
          <div class="row-body">
            <strong>❄️ Зимняя тема</strong>
            <small>Ледяной градиент и мягкий снегопад · куплена навсегда</small>
          </div>
          ${th.active === 'winter' ? '<span class="proof-verified">✓ Выбрана</span>' : '<span>›</span>'}
        </button>
      ` : `
        <div class="row">
          <div class="row-body">
            <strong>❄️ Зимняя тема · ${escR(price)} GTBucks</strong>
            <small>${th.winter_available ? 'Эксклюзив к покупке до 1 января · остаётся навсегда' : 'Продажа завершилась 1 января'}</small>
          </div>
          ${th.winter_available ? (
            gtb >= price
              ? `<button type="button" class="btn primary" data-theme-buy="winter">Купить за ${escR(price)} GTB</button>`
              : `<button type="button" class="btn secondary" data-action="open-rewards">${escR(gtb)}/${escR(price)} GTB</button>`
          ) : '<span class="caption">Закрыто</span>'}
        </div>
      `}
    </div>

    <div class="tg-section-title">Дизайн мини-приложения</div>
    <div class="card tg-group">
      <button type="button" class="row" data-design-pick="tg">
        <div class="row-body">
          <strong>✨ Telegram дизайн</strong>
          <small>Современный интерфейс в стиле Telegram</small>
        </div>
        ${!isLegacy ? '<span class="proof-verified">✓ Выбран</span>' : '<span>›</span>'}
      </button>
      <button type="button" class="row" data-design-pick="legacy">
        <div class="row-body">
          <strong>🗂 Легаси дизайн</strong>
          <small>Классическое оформление предыдущей версии</small>
        </div>
        ${isLegacy ? '<span class="proof-verified">✓ Выбран</span>' : '<span>›</span>'}
      </button>
    </div>
  `;
}

function renderPromoAdsHtml(snap, token) {
  const p = snap?.promo_ads || { views: 0, required: 3, cooldown_left: 0, eligible: true, error: '' };
  if (p.error) {
    return `<div class="card">${empty(p.error, 'gift')}</div>` +
      `<div style="margin-top:10px"><button type="button" class="btn secondary wide" data-action="open-gtb-premium">В меню GTBPremium</button></div>`;
  }
  const cd = Number(p.cooldown_left || 0);
  const done = (p.views || 0) >= (p.required || 3);
  return `
    <div class="gtb-hero-card">
      <div class="gtb-hero-top">
        <span class="gtb-pill">💎 GTBPremium от друга</span>
        <span class="caption">${done ? 'Готово' : `${p.views || 0} / ${p.required || 3}`}</span>
      </div>
      <p class="caption" style="margin:6px 0 12px">
        Посмотрите ${p.required || 3} рекламы (не чаще 1 в минуту) для активации GTBPremium на 1 месяц — или оплатите 1 ⭐ в боте.
        Промо-подписка от друга уменьшает количество рекламы в 3 раза.
      </p>
      <div class="progress" style="margin-bottom:12px"><i style="width:${Math.min(100, ((p.views || 0) / (p.required || 3)) * 100)}%"></i></div>
      <button type="button" class="btn primary wide" data-reward-watch="prem_promo" data-target="${escR(token)}" ${(!p.eligible || cd > 0 || done) ? 'disabled' : ''}>
        ${done ? '✓ GTBPremium активирован' : cd > 0 ? `Подождите ${durR(cd)}` : `🎬 Смотреть рекламу (${p.views || 0}/${p.required || 3})`}
      </button>
    </div>
    <div style="margin-top:12px">
      <button type="button" class="btn secondary wide" data-action="bot-prem-promo" data-arg="${escR(token)}">⭐ Оплатить 1 ⭐ в боте вместо рекламы</button>
    </div>
  `;
}

function renderProofsHtml(proofs, filter = 'all') {
  const s = proofs?.summary || {};
  const list = filter === 'my' ? (proofs?.my_history || []) : (proofs?.items || []);
  const leaders = proofs?.leaderboard || [];
  return `
    <div class="tg-seg" role="tablist" style="--seg-idx:1;--seg-count:2;margin-bottom:14px">
      <span class="tg-seg-thumb" aria-hidden="true"></span>
      <button type="button" role="tab" data-action="open-rewards" aria-pressed="false">Награды</button>
      <button type="button" role="tab" class="is-active" data-action="open-proofs" aria-pressed="true">Выплаты и лидеры</button>
    </div>

    <div class="proof-summary-grid">
      <div class="proof-stat"><strong>${escR(s.total_payouts ?? 0)}</strong><small>Выдано наград</small></div>
      <div class="proof-stat"><strong>${escR(s.unique_users ?? 0)}</strong><small>Получателей</small></div>
      <div class="proof-stat"><strong>${escR(s.gtbucks_issued ?? 0)}</strong><small>GTBucks</small></div>
    </div>

    ${s.channel_url ? `<div style="margin-bottom:12px"><button type="button" class="btn secondary wide" data-action="panel-url" data-arg="${escR(s.channel_url)}">📢 Открыть публичный канал выплат</button></div>` : ''}

    <div class="tg-section-title">Публичный список лидеров</div>
    <div class="card tg-group">
      ${leaders.length ? leaders.map(l => `
        <div class="row">
          <span class="leader-rank">${l.rank <= 3 ? ['🥇', '🥈', '🥉'][l.rank - 1] : '#' + escR(l.rank)}</span>
          <div class="row-body">
            <strong>${escR(l.recipient)}${l.is_me ? ' · Вы' : ''}</strong>
            <small>Получено наград: ${escR(l.rewards_count)}</small>
          </div>
          <span class="gtb-pill">${escR(l.gtbucks)} GTB</span>
        </div>
      `).join('') : '<div style="padding:14px" class="caption">Лидеры появятся сразу после первых начислений.</div>'}
    </div>

    <div class="tg-section-title">Подтверждения выплат</div>
    <div class="tg-seg" role="tablist" aria-label="Фильтр выплат" style="--seg-idx:${filter === 'my' ? 1 : 0};--seg-count:2;margin-bottom:10px">
      <span class="tg-seg-thumb" aria-hidden="true"></span>
      <button type="button" role="tab" class="${filter === 'all' ? 'is-active' : ''}" data-proof-filter="all" aria-pressed="${filter === 'all'}">Все выплаты</button>
      <button type="button" role="tab" class="${filter === 'my' ? 'is-active' : ''}" data-proof-filter="my" aria-pressed="${filter === 'my'}">Мои</button>
    </div>
    <div class="card tg-group">
      ${list.length ? list.map(it => `
        <div class="row proof-row">
          <div class="row-body">
            <strong>${escR(it.title)}</strong>
            <small>${escR(it.recipient)} · <span class="proof-tx">#${escR(it.tx_id)}</span> · ${escR(fmtProofDate(it.created))}</small>
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div><strong style="font-size:13px">${escR(it.reward)}</strong></div>
            <span class="proof-verified">✓ Подтверждено</span>
          </div>
        </div>
      `).join('') : '<div style="padding:14px" class="caption">Операций по этому фильтру пока нет.</div>'}
    </div>

    ${renderAdPlacementsCard()}
  `;
}

window.renderLandingRewardsHub = function renderLandingRewardsHub() {
  const snap = window.golkaRewards.snapshot;
  const proofs = window.golkaRewards.proofs;
  const g = snap?.gtbucks || { balance: window.golkaRewards.gtbucks || 0, day_used: 0, day_max: 5, hour_used: 0, hour_max: 2, can_watch: true };
  const s = proofs?.summary || snap?.proofs_summary || { total_payouts: 0, unique_users: 0, gtbucks_issued: 0 };
  const recent = (proofs?.items || []).slice(0, 3);
  return `
    <div class="gtb-hero-card">
      <div class="gtb-hero-top">
        <span class="gtb-pill">🎬 AdsGram Rewarded · #63941</span>
        <span class="caption">${escR(g.day_used || 0)}/${escR(g.day_max || 5)} сегодня</span>
      </div>
      <div class="gtb-balance">${escR(g.balance ?? 0)} <span>GTBucks</span></div>
      <p class="caption" style="margin:0 0 10px">Смотрите короткую рекламу AdsGram и получайте GTBucks, GTBPremium на 3 дня, Зимнюю тему или сброс лимита GolkaAI Free.</p>
      <button type="button" class="btn primary wide" data-reward-watch="gtbucks" ${g.can_watch === false ? 'disabled' : ''}>
        🎬 Смотреть рекламу · +1 GTBucks
      </button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <button type="button" class="btn secondary" data-action="open-rewards">🎁 Магазин GTB</button>
        <button type="button" class="btn secondary" data-action="open-proofs">🏆 Выплаты (${escR(s.total_payouts ?? 0)})</button>
        <button type="button" class="btn secondary" data-action="open-dm-settings">⚙️ Настройки ЛС</button>
        <button type="button" class="btn secondary" data-action="open-themes">🎨 Темы</button>
      </div>
    </div>
    <div class="tg-section-title">Подтверждения выплат и лидеры</div>
    <div class="card tg-group">
      ${recent.length ? recent.map(it => `
        <div class="row proof-row">
          <div class="row-body">
            <strong>${escR(it.title)}</strong>
            <small>${escR(it.recipient)} · <span class="proof-tx">#${escR(it.tx_id)}</span></small>
          </div>
          <span class="proof-verified">${escR(it.reward)} ✓</span>
        </div>
      `).join('') : `<div style="padding:14px" class="caption">Подтверждённых выплат: ${escR(s.total_payouts ?? 0)} · Участников: ${escR(s.unique_users ?? 0)}</div>`}
      <button type="button" class="row" data-action="open-proofs">
        <span class="row-body"><strong style="color:var(--tg-blue-text)">Открыть все подтверждения и топ лидеров ›</strong></span>
      </button>
    </div>
  `;
};

window.hydrateLandingRewardsHub = async function hydrateLandingRewardsHub() {
  const host = document.getElementById('golka-landing-hub');
  if (!host) return;
  try {
    await Promise.all([fetchRewardsSnapshot(), fetchRewardProofs()]);
    if (host.isConnected) host.innerHTML = window.renderLandingRewardsHub();
  } catch {}
};

window.openProofsSheet = async function openProofsSheet(filter = null) {
  if (window.golkaRewards.promoTimer) { clearInterval(window.golkaRewards.promoTimer); window.golkaRewards.promoTimer = null; }
  if (filter) window.golkaRewards.proofsFilter = filter;
  sheet('Выплаты и лидеры', '<div class="loading"><div class="loader"></div></div>');
  try {
    const proofs = await fetchRewardProofs();
    if (document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderProofsHtml(proofs, window.golkaRewards.proofsFilter);
    }
  } catch (e) {
    document.getElementById('dialog-body').innerHTML = empty(e.message, 'gift');
  }
};

window.openRewardsSheet = async function openRewardsSheet(focus = '') {
  if (window.golkaRewards.promoTimer) { clearInterval(window.golkaRewards.promoTimer); window.golkaRewards.promoTimer = null; }
  const epoch = typeof sheetEpoch !== 'undefined' ? sheetEpoch + 1 : 0;
  sheet('GTBucks и награды', '<div class="loading"><div class="loader"></div></div>');
  try {
    const snap = await fetchRewardsSnapshot();
    if (typeof sheetEpoch !== 'undefined' && document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderRewardsHtml(snap, focus);
    }
  } catch (e) {
    document.getElementById('dialog-body').innerHTML = empty(e.message, 'gift');
  }
  void epoch;
};

window.openDmSettingsSheet = async function openDmSettingsSheet(focus = '') {
  if (window.golkaRewards.promoTimer) { clearInterval(window.golkaRewards.promoTimer); window.golkaRewards.promoTimer = null; }
  sheet('Настройки ЛС', '<div class="loading"><div class="loader"></div></div>');
  try {
    const dm = await fetchDmSettings();
    if (document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderDmSettingsHtml(dm, focus);
    }
  } catch (e) {
    document.getElementById('dialog-body').innerHTML = empty(e.message, 'settings');
  }
};

window.openThemesSheet = async function openThemesSheet() {
  if (window.golkaRewards.promoTimer) { clearInterval(window.golkaRewards.promoTimer); window.golkaRewards.promoTimer = null; }
  sheet('Темы', '<div class="loading"><div class="loader"></div></div>');
  try {
    const snap = await fetchRewardsSnapshot();
    if (document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderThemesHtml(snap);
    }
  } catch (e) {
    document.getElementById('dialog-body').innerHTML = empty(e.message, 'sparkle');
  }
};

window.openPromoAdsSheet = async function openPromoAdsSheet(token) {
  if (window.golkaRewards.promoTimer) { clearInterval(window.golkaRewards.promoTimer); window.golkaRewards.promoTimer = null; }
  sheet('GTBPremium · Промо от друга', '<div class="loading"><div class="loader"></div></div>');
  const paint = async () => {
    try {
      const snap = await fetchRewardsSnapshot(token);
      if (!document.getElementById('dialog')?.open) {
        clearInterval(window.golkaRewards.promoTimer);
        window.golkaRewards.promoTimer = null;
        return;
      }
      document.getElementById('dialog-body').innerHTML = renderPromoAdsHtml(snap, token);
      if (!snap?.promo_ads?.cooldown_left && window.golkaRewards.promoTimer) {
        clearInterval(window.golkaRewards.promoTimer);
        window.golkaRewards.promoTimer = null;
      }
    } catch (e) {
      document.getElementById('dialog-body').innerHTML = empty(e.message, 'gift');
    }
  };
  await paint();
  window.golkaRewards.promoTimer = setInterval(() => {
    const p = window.golkaRewards.snapshot?.promo_ads;
    if (!document.getElementById('dialog')?.open || !p || p.cooldown_left <= 0) {
      clearInterval(window.golkaRewards.promoTimer);
      window.golkaRewards.promoTimer = null;
      return;
    }
    p.cooldown_left = Math.max(0, p.cooldown_left - 1);
    document.getElementById('dialog-body').innerHTML = renderPromoAdsHtml(window.golkaRewards.snapshot, token);
  }, 1000);
};

window.handleRewardsStartParam = function handleRewardsStartParam(start) {
  const s = String(start || '').trim();
  if (!s) return false;
  if (s === 'rewards' || s === 'gtbucks') {
    setTimeout(() => window.openRewardsSheet('gtbucks'), 60);
    return true;
  }
  if (s === 'proofs' || s === 'payouts') {
    setTimeout(() => window.openProofsSheet(), 60);
    return true;
  }
  if (s === 'free_ad' || s === 'dm_settings') {
    setTimeout(() => window.openDmSettingsSheet('free_ai'), 60);
    return true;
  }
  if (s === 'themes') {
    setTimeout(() => window.openThemesSheet(), 60);
    return true;
  }
  const m = s.match(/^prem_ad_([A-Za-z0-9_-]{6,64})$/);
  if (m) {
    setTimeout(() => window.openPromoAdsSheet(m[1]), 60);
    return true;
  }
  return false;
};

document.addEventListener('click', async e => {
  const openBtn = e.target.closest('[data-action="open-rewards"]');
  if (openBtn) {
    e.stopImmediatePropagation();
    window.openRewardsSheet(openBtn.dataset.arg || '');
    return;
  }

  const proofsBtn = e.target.closest('[data-action="open-proofs"]');
  if (proofsBtn) {
    e.stopImmediatePropagation();
    window.openProofsSheet();
    return;
  }

  const dmSetBtn = e.target.closest('[data-action="open-dm-settings"]');
  if (dmSetBtn) {
    e.stopImmediatePropagation();
    window.openDmSettingsSheet(dmSetBtn.dataset.arg || '');
    return;
  }

  const themesBtn = e.target.closest('[data-action="open-themes"]');
  if (themesBtn) {
    e.stopImmediatePropagation();
    window.openThemesSheet();
    return;
  }

  const promptBtn = e.target.closest('[data-action="dm-prompt-edit"]');
  if (promptBtn) {
    e.stopImmediatePropagation();
    const cur = window.golkaRewards.dmSettings?.dm_ai?.ai_chat_prompt || '';
    sheet('Свой промпт ИИ в ЛС', `
      <form id="dm-prompt-form">
        <label class="field-label" for="dm-prompt-input">Промпт помощника в личных сообщениях</label>
        <textarea id="dm-prompt-input" maxlength="4000" required>${escR(cur)}</textarea>
        <div class="dialog-actions">
          <button type="button" class="btn secondary" data-action="dialog-back">Отмена</button>
          <button type="submit" class="btn primary">Сохранить</button>
        </div>
      </form>
    `);
    return;
  }

  const dmToggle = e.target.closest('[data-dm-toggle]');
  if (dmToggle && !dmToggle.disabled) {
    e.stopImmediatePropagation();
    const key = dmToggle.dataset.dmToggle;
    const next = dmToggle.getAttribute('aria-checked') !== 'true';
    dmToggle.disabled = true;
    try {
      let dm;
      if (key === 'reminders' || key === 'force_adult_consent') {
        dm = await runDmSettingsAction({ action: key, enabled: next });
      } else {
        dm = await runDmSettingsAction({ action: 'dm_ai_field', field: key, value: next });
      }
      document.getElementById('dialog-body').innerHTML = renderDmSettingsHtml(dm);
      toast('Настройка ЛС сохранена');
    } catch (err) {
      toast(err.message);
    } finally {
      if (dmToggle.isConnected) dmToggle.disabled = false;
    }
    return;
  }

  const dmAct = e.target.closest('[data-dm-action]');
  if (dmAct && !dmAct.disabled) {
    e.stopImmediatePropagation();
    const act = dmAct.dataset.dmAction;
    dmAct.disabled = true;
    try {
      const dm = await runDmSettingsAction({ action: act });
      document.getElementById('dialog-body').innerHTML = renderDmSettingsHtml(dm);
      toast(act === 'dm_ai_clear' ? 'История диалога в ЛС очищена' : 'Согласие на рекламу сохранено');
    } catch (err) {
      toast(err.message);
    } finally {
      if (dmAct.isConnected) dmAct.disabled = false;
    }
    return;
  }

  const themePick = e.target.closest('[data-theme-pick]');
  if (themePick && !themePick.disabled) {
    e.stopImmediatePropagation();
    const next = themePick.dataset.themePick;
    themePick.disabled = true;
    try {
      const res = await runRewardsAction({ action: 'set_theme', theme: next });
      const snap = res?.snapshot || await fetchRewardsSnapshot();
      document.getElementById('dialog-body').innerHTML = renderThemesHtml(snap);
      toast(next === 'winter' ? '❄️ Зимняя тема включена' : '🌑 Стандартная тема включена');
    } catch (err) {
      toast(err.message);
    } finally {
      if (themePick.isConnected) themePick.disabled = false;
    }
    return;
  }

  const themeBuy = e.target.closest('[data-theme-buy]');
  if (themeBuy && !themeBuy.disabled) {
    e.stopImmediatePropagation();
    themeBuy.disabled = true;
    try {
      const res = await runRewardsAction({ action: 'buy_winter_theme' });
      const snap = res?.snapshot || await fetchRewardsSnapshot();
      document.getElementById('dialog-body').innerHTML = renderThemesHtml(snap);
      toast('❄️ Зимняя тема куплена и включена!');
    } catch (err) {
      toast(err.message);
    } finally {
      if (themeBuy.isConnected) themeBuy.disabled = false;
    }
    return;
  }

  const designPick = e.target.closest('[data-design-pick]');
  if (designPick && !designPick.disabled) {
    e.stopImmediatePropagation();
    const design = designPick.dataset.designPick === 'legacy' ? 'legacy' : 'tg';
    try { localStorage.setItem('golka.uiDesign', design); } catch {}
    const u = new URL(design === 'legacy' ? 'legacy.html' : 'index.html', location.href);
    u.search = location.search;
    u.hash = location.hash;
    const sp = new URLSearchParams(u.search);
    sp.delete('design');
    u.search = sp.toString() ? '?' + sp.toString() : '';
    location.replace(u.href);
    return;
  }

  const pfBtn = e.target.closest('[data-proof-filter]');
  if (pfBtn) {
    e.stopImmediatePropagation();
    const f = pfBtn.dataset.proofFilter || 'all';
    window.golkaRewards.proofsFilter = f;
    if (window.golkaRewards.proofs && document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderProofsHtml(window.golkaRewards.proofs, f);
    }
    return;
  }

  const botPromoBtn = e.target.closest('[data-action="bot-prem-promo"]');
  if (botPromoBtn) {
    e.stopImmediatePropagation();
    const tok = botPromoBtn.dataset.arg || '';
    const botUser = state?.bot || 'GolMod_bot';
    const url = 'https://t.me/' + botUser + '?start=' + encodeURIComponent('prem_' + tok);
    if (window.Telegram?.WebApp?.openTelegramLink) {
      window.Telegram.WebApp.openTelegramLink(url);
      window.Telegram.WebApp.close?.();
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  const prefTheme = e.target.closest('[data-ui-pref="winter-theme"]');
  if (prefTheme && !prefTheme.disabled) {
    e.stopImmediatePropagation();
    const next = prefTheme.getAttribute('aria-checked') === 'true' ? 'default' : 'winter';
    prefTheme.disabled = true;
    try {
      await runRewardsAction({ action: 'set_theme', theme: next });
      prefTheme.setAttribute('aria-checked', String(next === 'winter'));
      toast(next === 'winter' ? '❄️ Зимняя тема включена' : 'Стандартная тема включена');
    } catch (err) {
      toast(err.message);
    } finally {
      if (prefTheme.isConnected) prefTheme.disabled = false;
    }
    return;
  }

  const watchBtn = e.target.closest('[data-reward-watch]');
  if (watchBtn && !watchBtn.disabled) {
    e.stopImmediatePropagation();
    const purpose = watchBtn.dataset.rewardWatch;
    const target = watchBtn.dataset.target || (purpose === 'free_reset' ? 'auto' : '');
    const orig = watchBtn.innerHTML;
    watchBtn.disabled = true;
    watchBtn.textContent = 'Загрузка рекламы…';
    try {
      const promoToken = purpose === 'prem_promo' ? target : '';
      await watchAdsgram(purpose, target, promoToken);
      if (purpose === 'prem_promo') {
        await window.openPromoAdsSheet(target);
      } else if (watchBtn.dataset.fromDm === '1') {
        const dm = await fetchDmSettings();
        if (document.getElementById('dialog')?.open) {
          document.getElementById('dialog-body').innerHTML = renderDmSettingsHtml(dm, 'free_ai');
        }
        window.hydrateLandingRewardsHub?.();
      } else {
        const snap = await fetchRewardsSnapshot();
        if (document.getElementById('dialog')?.open) {
          document.getElementById('dialog-body').innerHTML = renderRewardsHtml(snap, purpose.startsWith('free_') ? 'free_ai' : '');
        }
        window.hydrateLandingRewardsHub?.();
      }
    } finally {
      if (watchBtn.isConnected) {
        watchBtn.disabled = false;
        watchBtn.innerHTML = orig;
      }
    }
    return;
  }

  const buyEnergyBtn = e.target.closest('[data-reward-buy-energy]');
  if (buyEnergyBtn && !buyEnergyBtn.disabled) {
    e.stopImmediatePropagation();
    const n = Number(buyEnergyBtn.dataset.rewardBuyEnergy);
    buyEnergyBtn.disabled = true;
    try {
      const res = await runRewardsAction({ action: 'buy_energy', energy: n });
      toast(`Куплено +${n * 5} GTBucks за ${n} ⚡`);
      const snap = res?.snapshot || await fetchRewardsSnapshot();
      document.getElementById('dialog-body').innerHTML = renderRewardsHtml(snap);
      if (typeof refreshAfterPanel === 'function' && state?.group) refreshAfterPanel();
    } catch (err) {
      toast(err.message);
    } finally {
      if (buyEnergyBtn.isConnected) buyEnergyBtn.disabled = false;
    }
    return;
  }

  const themeBtn = e.target.closest('[data-reward-theme]');
  if (themeBtn && !themeBtn.disabled) {
    e.stopImmediatePropagation();
    const next = themeBtn.dataset.rewardTheme;
    themeBtn.disabled = true;
    try {
      const res = await runRewardsAction({ action: 'set_theme', theme: next });
      toast(next === 'winter' ? '❄️ Зимняя тема включена' : 'Стандартная тема включена');
      document.getElementById('dialog-body').innerHTML = renderRewardsHtml(res?.snapshot || await fetchRewardsSnapshot());
    } catch (err) {
      toast(err.message);
    } finally {
      if (themeBtn.isConnected) themeBtn.disabled = false;
    }
    return;
  }

  const actBtn = e.target.closest('[data-reward-action]');
  if (actBtn && !actBtn.disabled) {
    e.stopImmediatePropagation();
    const act = actBtn.dataset.rewardAction;
    actBtn.disabled = true;
    try {
      const res = await runRewardsAction({ action: act });
      toast(act === 'buy_prem_3d' ? '💎 GTBPremium активирован на 3 дня!' : '❄️ Зимняя тема куплена и включена!');
      document.getElementById('dialog-body').innerHTML = renderRewardsHtml(res?.snapshot || await fetchRewardsSnapshot());
    } catch (err) {
      toast(err.message);
    } finally {
      if (actBtn.isConnected) actBtn.disabled = false;
    }
  }
}, true);

document.addEventListener('submit', async e => {
  if (e.target.id !== 'dm-prompt-form') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  const btn = e.target.querySelector('[type=submit]');
  const val = document.getElementById('dm-prompt-input')?.value?.trim() || '';
  if (btn) btn.disabled = true;
  try {
    await runDmSettingsAction({ action: 'dm_ai_field', field: 'ai_chat_prompt', value: val });
    toast('Промпт ИИ в ЛС обновлён');
    await dialogBack();
    await window.openDmSettingsSheet();
  } catch (err) {
    toast(err.message);
  } finally {
    if (btn?.isConnected) btn.disabled = false;
  }
}, true);

  if (document.documentElement.getAttribute('data-theme') === 'winter') {
    ensureSnowLayer(true);
  }
})();
