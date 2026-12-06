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

/* === i18n.js === */
/* Bilingual RU/EN localization synced with the language selected in the Telegram bot. */
(() => {
'use strict';

const STORAGE_KEY = 'golka.lang';
const BOT_LANGS = new Set(['ru', 'en', 'uk', 'es']);

function normalizeBotLang(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return '';
  const code = s.split(/[-_]/)[0];
  if (BOT_LANGS.has(code)) return code;
  return 'en';
}

function initialBotLang() {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q) return normalizeBotLang(q);
  } catch {}
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeBotLang(saved);
  } catch {}
  const tgCode = window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code;
  if (tgCode) return normalizeBotLang(tgCode);
  return 'ru';
}

let currentBotLang = initialBotLang();
let observing = false;
let internalMutation = false;
let titleOriginal = null;
const origConfirm = typeof window.confirm === 'function' ? window.confirm.bind(window) : null;

const EXACT = {
  // App shell, boot & navigation
  'Golka GTB · Мини-приложение': 'Golka GTB · Mini App',
  'Golka GTB · Превью дизайна Telegram': 'Golka GTB · Telegram Design Preview',
  'Загружаем GolkaGTB': 'Loading GolkaGTB',
  'Подготавливаем приложение и аватарки': 'Preparing app and avatars',
  'Подготавливаем интерфейс': 'Preparing interface',
  'Пропустить загрузку': 'Skip loading',
  'Выберите группу': 'Select a group',
  'Выбрать группу': 'Select group',
  'Управление группой': 'Group management',
  'Обновить данные': 'Refresh data',
  'Основная навигация': 'Main navigation',
  'Демонстрация интерфейса · действия не изменяют бота': 'Interface preview · actions do not change the bot',
  'Тестовый стенд Telegram UI · релиз не затронут': 'Telegram UI test bench · live bot unaffected',
  'Открываем вашу панель…': 'Opening your panel…',
  'Синхронизируем группу…': 'Syncing group…',
  'Главная': 'Home',
  'Кошелёк': 'Wallet',
  'События': 'Events',
  'Профиль': 'Profile',
  'Загрузка': 'Loading',
  'Закрыть': 'Close',
  'Отмена': 'Cancel',
  'Назад': 'Back',
  'Сохранить': 'Save',
  'Продолжить': 'Continue',
  'Подтвердить': 'Confirm',
  'Удалить': 'Delete',
  'Изменить': 'Edit',
  'Выбрать': 'Select',
  'Настроить': 'Configure',
  'Открыть': 'Open',
  'Создать': 'Create',
  'Сбросить': 'Reset',
  'Поиск': 'Search',
  'Подробнее': 'Details',
  'Готово': 'Done',
  'Не удалось открыть панель': 'Failed to open panel',
  'Пока нет доступных групп. Подключите группу в боте или попросите владельца назначить вас управляющим.': 'No groups available yet. Connect a group in the bot or ask the owner to assign you as a manager.',
  'Подключить первую группу': 'Connect your first group',
  'Подключить группу в боте': 'Connect a group in the bot',
  'Ваши группы': 'Your groups',
  'Найти группу': 'Find a group',
  'Демонстрация': 'Demo mode',
  'Этот раздел работает с настоящими данными при открытии через Telegram.': 'This section works with live data when opened inside Telegram.',
  'В Telegram здесь откроется нужный раздел бота.': 'This opens the corresponding bot section inside Telegram.',
  'Изменено в демонстрации': 'Updated in demo',
  'Настройка сохранена': 'Setting saved',
  'Обновлено в демонстрации': 'Updated in demo',
  'В демонстрации действие не изменяет аккаунт.': 'In demo mode this action does not change your account.',
  'Сделано для ваших сообществ.': 'Built for your communities.',
  'Сделано для ваших сообществ ❤️': 'Built for your communities ❤️',

  // Roles & tiers
  'владелец бота': 'bot owner',
  'управляющий': 'manager',
  'участник': 'member',
  'Обычный доступ': 'Basic Access',
  'Стандартный доступ': 'Standard Access',
  'Бесплатный': 'Free',

  // Home & Village
  'Наш посёлок': 'Our Village',
  'Посёлок группы': 'Group Village',
  'Посёлок': 'Village',
  'Карта посёлка ещё не создана': 'Village map not created yet',
  'Карта ещё не создана.': 'No map has been created yet.',
  'Загружаем карту…': 'Loading map…',
  'Карта сейчас недоступна. Попробуйте обновить страницу.': 'Map is currently unavailable. Try refreshing.',
  'Карта посёлка вашей группы': 'Your group village map',
  'Создайте свой посёлок вместе с участниками группы.': 'Build a village together with your group members.',
  'Открыть →': 'Open →',
  'Создать →': 'Create →',
  'Открыть посёлок': 'Open Village',
  'Создать посёлок': 'Create Village',
  'Управление посёлком': 'Manage Village',
  'Посёлок ещё не создан. Опишите его — и появится настоящая карта.': 'Village has not been created yet. Describe it and a real map will be generated.',
  'Опыт за активность группы': 'XP from group activity',
  'Постройки': 'Buildings',
  'Здесь появятся ваши постройки.': 'Your buildings will appear here.',
  'Бот работает': 'Bot active',
  'Бот приостановлен': 'Bot paused',
  'Пауза': 'Paused',
  'Обзор группы': 'Group Overview',
  'За сегодня · UTC': 'Today · UTC',
  'Активность за сегодня': "Today's activity",
  'Проверено': 'Checked',
  'Срабатываний': 'Triggered',
  'Удалено': 'Removed',
  'Участников': 'Members',
  'Разделы группы': 'Group Sections',
  'Автоматизация': 'Automation',
  'Модерация': 'Moderation',
  'Защита, фильтры и правила': 'Protection, filters, and rules',
  'Настройки': 'Settings',
  'Функции и уведомления': 'Features & notifications',
  'Функции, уведомления и оформление': 'Features, notifications & look',
  'Экономика': 'Economy',
  'Магазин, работа, фермы': 'Shop, work, farms',
  'ИИ': 'AI',
  'Модели, промпт и лимиты': 'Models, prompt, and limits',
  'Розыгрыши': 'Giveaways',
  'Призы и события группы': 'Prizes and group events',
  'Карта, здания и развитие': 'Map, buildings & growth',
  'Демонстрационные данные': 'Demo data',
  'Синхронизировано с ботом': 'Synced with bot',
  'В разработке': 'In development',

  // Moderation & AI rules
  'Изменять модерацию могут владелец доступа и назначенные управляющие.': 'Only the access owner and assigned managers can change moderation settings.',
  'Бесплатный тариф: доступны встроенные проверки. ИИ-модерация и общая база знаний подключаются с полным доступом.': 'Free plan: built-in checks are active. AI moderation and global knowledge base require paid access.',
  'Защита чата': 'Chat Protection',
  'ИИ-модерация': 'AI Moderation',
  'Режим ИИ Модерации': 'AI Moderation Mode',
  'Реакция бота на нарушения': 'Bot action on violations',
  'Действия при нарушении': 'Actions on violation',
  'Тест: сообщения остаются в чате': 'Dry run: messages stay in chat',
  'Тест — оставить сообщение': 'Dry run — keep messages',
  'Тест (не удалять)': 'Dry run (do not delete)',
  'Удаление нарушений': 'Delete violations',
  'Удалять нарушения': 'Delete violations',
  'Удаление': 'Delete',
  'Удаление и настроенные наказания': 'Delete and configured penalties',
  'Удалять и применять наказания': 'Delete and apply penalties',
  'Удаление и наказания': 'Delete & penalties',
  'Не выбран': 'Not selected',
  'Правила для ИИ': 'AI Rules',
  'По ним бот оценивает сообщения': 'Used by the bot to evaluate messages',
  'Категории и действия': 'Categories & actions',
  'Точные действия для каждой категории настраиваются в боте.': 'Exact actions per category are configured in the bot.',
  'Точные наказания по каждой категории нарушений настраиваются в меню бота.': 'Exact penalties per violation category are configured in the bot menu.',
  'Сохранить режим': 'Save mode',
  'Промпт помощника': 'Assistant Prompt',
  'Текст, по которому ИИ модерирует сообщения.': 'Text used by AI to moderate messages.',
  'Опишите поведение и задачи помощника.': 'Describe the assistant behavior and tasks.',
  'До 4000 символов': 'Up to 4000 characters',
  'Отключить всю модерацию в этой группе?': 'Disable all moderation in this group?',

  // Group Settings (LABELS & FEATURE_LABELS)
  'Основные': 'General',
  'Ролевые игры и команды': 'Roleplay & Commands',
  'ИИ Токены': 'AI Tokens',
  'ИИ Токены ›': 'AI Tokens ›',
  'Баланс ИИ Токенов': 'AI Token Balance',
  'Токены': 'Tokens',
  'Функции группы': 'Group Features',
  'Управление': 'Management',
  'Баннер группы': 'Group Banner',
  'Оформление карточки в приложении': 'Card appearance in the Mini App',
  'Управляющие и права': 'Managers & Permissions',
  'Назначение помощников и доступ': 'Assign helpers & permissions',
  'Настройки доступны управляющим группы.': 'Settings are available to group managers.',
  'Настройки группы доступны управляющим.': 'Group settings are available to managers.',
  'Отказ от рассылок доступен со Стандартного доступа, VIP и VIP+.': 'Opting out of broadcasts requires Standard Access, VIP, or VIP+.',
  'Отключение рассылок доступно со Стандартного доступа, VIP и VIP+.': 'Disabling broadcasts requires Standard Access, VIP, or VIP+.',

  'Администраторы группы — управляющие бота': 'Group admins are bot managers',
  'Автоматические права по текущему статусу в Telegram. Ручные назначения сохраняются': 'Automatic permissions from Telegram admin status. Manual assignments remain.',
  'Выключить и убрать все ИИ-функции': 'Disable and hide all AI features',
  'Скрыть ИИ и остановить его работу в этой группе. Задачи после возврата включаются вручную': 'Hide AI and pause it in this group. Tasks must be re-enabled manually.',
  'Генерация изображений': 'Image Generation',
  'Разрешить создание и редактирование изображений через выбранную модель': 'Allow creating and editing images via the selected model',
  'РП 18+': '18+ Roleplay',
  'Только по согласию, без откровенных описаний': 'Consensual only, without explicit descriptions',
  'Запрос согласия в РП 18+': '18+ RP consent prompt',
  'Спрашивать подтверждение второго участника перед действиями 18+': 'Ask the second user for confirmation before 18+ RP actions',
  'РП с матом': 'RP with profanity',
  'Отдельная категория, по умолчанию выключена': 'Separate category, off by default',
  'Смягчения в РП': 'RP softenings',
  'Добавлять «понарошку», «игровой», «в шуточной потасовке» и т.п. в РП-командах': 'Add "pretend", "playful", etc. in RP commands',
  'РП с небольшой жёсткостью': 'Mild rough RP',
  'Вымышленные игровые действия без подробностей': 'Fictional playful actions without graphic detail',
  'Команды без !': 'Commands without !',
  'Например: баланс или пожать руку. По умолчанию выключено': 'E.g. balance or shake hands. Off by default',
  'Антимат': 'Profanity Filter',
  'Удалять сообщения с нецензурной лексикой': 'Delete messages with profanity',
  'Восстанавливать админку': 'Restore admin rights',
  'Возвращать прежние права после добровольного выхода и повторного входа. Ручное снятие прав отменяет восстановление': 'Restore previous rights after voluntarily leaving and rejoining. Manual demotion cancels restoration.',
  'Получать рассылки': 'Receive broadcasts',
  'Все рассылки и объявления в эту группу, включая запланированные': 'All broadcasts and announcements to this group, including scheduled ones',
  'Удалять сообщения со ссылками': 'Delete messages with links',
  'Обычные и скрытые ссылки, в том числе в подписях': 'Regular and hidden links, including in captions',
  'Вся модерация': 'All Moderation',
  'ИИ и встроенные проверки сообщений': 'AI and built-in message checks',
  'Проверка по вашим правилам и категориям': 'Checking against your rules and categories',
  'Антиспам': 'Antispam',
  'Одинаковые сообщения и обходы символами': 'Repeated messages and character bypasses',
  'Антифлуд': 'Antiflood',
  'Слишком частые сообщения участников': 'Excessively rapid member messages',
  'Уведомления об удалении': 'Deletion notifications',
  'Сообщать в группе о сработавшей проверке': 'Notify in the group when a check triggers',
  'Команда -соо': '-соо Quick Delete',
  'Удалять сообщение и команду при ответе «-соо» от управляющих и владельца чата': 'Delete target message and command when replying "-соо" as a manager or owner',
  'Удаление рекламы GTBPremium': 'GTBPremium Ad Removal',
  'Разрешить участникам с GTBPremium удалять рекламу бота кнопкой': 'Allow GTBPremium subscribers to delete bot ads via button',
  'Поиск в интернете': 'Web Search',
  'Использовать веб-поиск в ответах ИИ': 'Use web search in AI answers',

  'Все игры': 'All Games',
  'Ролевые команды': 'Roleplay Commands',
  'Работа': 'Work',
  'Обучение': 'Study',
  'Депозит': 'Deposit',
  'Слоты DpC': 'DpC Slots',
  'Кубики': 'Dice',
  'Баскетбол': 'Basketball',
  'Кегли': 'Bowling',
  'ИИ — обращения и задачи AIChating': 'AI — requests and AIChating tasks',
  'DeepSeek Flash (!флеш)': 'DeepSeek Flash (!flash)',
  'DeepSeek Pro (!про)': 'DeepSeek Pro (!pro)',
  'Задачи AIChating': 'AIChating Tasks',
  'Магазин': 'Shop',
  'Маркет ферм': 'Farm Market',
  'Автофермы': 'Autofarms',
  'Инвестиции': 'Investments',

  // Wallet & Economy
  'Монеты C₲': 'C₲ Coins',
  'Монеты группы': 'Group Coins',
  'Молнии': 'Bolts',
  'Молнии ⚡': 'Bolts ⚡',
  'Молнии · все группы': 'Bolts · All Groups',
  '· общий баланс GolkaGTB': '· shared GolkaGTB balance',
  'Общий баланс для всех групп': 'Shared balance across all groups',
  'Общий баланс на все группы': 'Shared balance across all groups',
  'МОЛНИЙ': 'BOLTS',
  'Карты валют': 'Currency cards',
  'Выбрать валюту': 'Select currency',
  'Валюта': 'Currency',
  'Перевести': 'Transfer',
  'Перевести C₲': 'Transfer C₲',
  'Обменять': 'Exchange',
  'Пополнить': 'Top up',
  'Пополнить ⚡': 'Top up ⚡',
  'Пополнить молнии': 'Top up Bolts',
  'Обменять C₲ на': 'Exchange C₲ to',
  'Обменять C₲ на ⚡': 'Exchange C₲ to ⚡',
  'Операции': 'Transactions',
  'История': 'History',
  'Все': 'All',
  'Все ›': 'All ›',
  'Все операции': 'All',
  'Зачисления': 'Income',
  'Списания': 'Expenses',
  'Фильтр операций': 'Transaction filter',
  'Операций по фильтру нет.': 'No matching transactions.',
  'Операций пока нет.': 'No transactions yet.',
  'Загружаем операции…': 'Loading transactions…',
  'Ещё операции': 'Load more',
  'Прогресс и заработок': 'Progress & Earnings',
  'Уровень': 'Level',
  'Прогресс уровня': 'Level Progress',
  'Доступно сейчас': 'Available now',
  'Работать': 'Work',
  'Учиться': 'Study',
  'Обучение завершено': 'Study completed',
  'Операция': 'Operation',
  'Перевод': 'Transfer',
  'Доход фермы': 'Farm income',
  'Покупка / обмен': 'Purchase / exchange',
  'Пополнение': 'Top up',
  'Пополнение молний': 'Bolt top-up',
  'Возврат': 'Refund',
  'Награда': 'Reward',
  'Розыгрыш': 'Giveaway',
  'Начисление': 'Credit',
  'Перевод отправлен': 'Transfer sent',
  'Перевод получен': 'Transfer received',
  'Покупка фермы': 'Farm purchase',
  'Покупка товара': 'Item purchase',
  'Покупка в магазине': 'Shop purchase',
  'Доступ группе': 'Group Access',
  'Продление доступа': 'Access renewal',
  'Подписка ИИ': 'AI subscription',
  'Обмен валюты': 'Currency exchange',
  'Улучшение таймера': 'Timer upgrade',
  'Улучшение обучения': 'Study upgrade',
  'Покупка': 'Purchase',
  'C₲ и обучение отдельные для каждой группы. Баланс ⚡ общий.': 'C₲ and Study are per group. Bolt balance ⚡ is shared.',
  'Разделы экономики': 'Economy Sections',
  'Баланс, работа и обучение': 'Balance, work, and study',
  'Баланс C₲, молнии, работа и обучение': 'C₲ balance, bolts, work, and study',
  'Товары и улучшения': 'Items & upgrades',
  'Товары группы, роли и улучшения': 'Group items, roles, and upgrades',
  'Покупка и продажа': 'Buy and sell',
  'Покупка и продажа ферм': 'Buy and sell farms',
  'Ваш ежедневный доход': 'Your daily income',
  'Управление и настройка цен': 'Manage & set prices',
  'Компании и доли': 'Companies & shares',
  'Компании, доли и графики цен': 'Companies, shares & price charts',
  'Игры': 'Games',
  'Кубики, деп и слоты': 'Dice, bet & slots',
  'Кубики, депозит и слоты DpC': 'Dice, deposit, and DpC slots',
  'График цены доли': 'Share price chart',
  'Посёлки доступны для групп VIP и VIP+.': 'Villages are available for VIP and VIP+ groups.',

  // Topup, Commerce & Shop
  'На общий баланс для всех групп': 'To your shared balance across all groups',
  'Количество молний': 'Number of Bolts',
  'От 2 ⚡ · только целое количество': 'From 2 ⚡ · whole numbers only',
  'К оплате': 'Total',
  'Оплатить': 'Pay',
  'Укажите количество': 'Enter amount',
  'Введите целое количество от 2 до 1 000 000': 'Enter a whole number from 2 to 1,000,000',
  'Молнии начислятся после оплаты': 'Bolts will be credited after payment',
  'Завершите оплату в окне Telegram.': 'Complete payment in the Telegram popup.',
  'Другая сумма': 'Other amount',
  'Оплата прошла. Обновляем баланс.': 'Payment completed. Updating balance.',
  'Оплата доступна внутри Telegram.': 'Payments are available inside Telegram.',
  'Казна группы': 'Group treasury',
  'Доступно': 'Available',
  'Укажите получателя и сумму перевода.': 'Enter the recipient and transfer amount.',
  '⚡ поступят в казну выбранной группы.': '⚡ will be credited to the selected group treasury.',
  'Получатель': 'Recipient',
  '@username или ID': '@username or ID',
  'Группа-получатель': 'Target group',
  'Другая группа…': 'Other group…',
  '@username или ID группы': '@username or group ID',
  'Сумма перевода': 'Transfer amount',
  'Сколько ⚡ получить': 'How many ⚡ to receive',
  'Половина': 'Half',
  'Всё': 'All',
  'Стоимость в C₲ покажем перед подтверждением.': 'Cost in C₲ will be shown before confirmation.',
  'Рассчитать стоимость': 'Calculate cost',
  'Группа': 'Group',
  'Подписка': 'Subscription',
  'Срок': 'Duration',
  'Бессрочно': 'Lifetime',
  'Начало': 'Starts',
  'После текущего доступа': 'After current access',
  'Сразу': 'Immediately',
  'Списание': 'Deducted from',
  'Из казны группы': 'From group treasury',
  'В казну группы': 'To group treasury',
  'В казне': 'Treasury',
  'Ваш баланс': 'Your balance',
  'Оплатить из казны': 'Pay from treasury',
  'Оплатить с моего баланса': 'Pay from my balance',
  'Перевод выполнен': 'Transfer completed',
  'Обмен выполнен': 'Exchange completed',
  'Покупка оплачена': 'Purchase completed',
  'Укажите @username или ID без пробелов.': 'Enter @username or ID without spaces.',
  'Купить ⚡': 'Buy ⚡',
  'Пополнить баланс за звёзды': 'Top up with Stars',
  'Поддержать проект': 'Support the Project',
  'На любую сумму звёзд': 'Any amount of Stars',
  'Обычный, Стандартный, VIP и VIP+': 'Basic, Standard, VIP, and VIP+',
  'Подписка на 3 месяца': '3-month subscription',
  'Доход каждый день': 'Daily income',
  'Пополнение казны группы': 'Top up group treasury',
  'Улучшения': 'Upgrades',
  'Работа и обучение': 'Work and study',
  'Товары группы': 'Group Items',
  'Товары и звания': 'Items and ranks',
  'Валюта магазина': 'Shop currency',
  'За ⭐': 'With ⭐',
  'За ⚡': 'With ⚡',
  'За C₲': 'With C₲',
  'Выберите, чем хотите оплатить покупку.': 'Choose how you want to pay.',
  'За звёзды': 'With Stars',
  'За молнии': 'With Bolts',
  'За монеты': 'With Coins',
  'Покупка ⚡ и поддержка проекта': 'Buy ⚡ and support the project',
  'Покупки с вашего баланса': 'Purchases from your balance',
  'Проверки модерации': 'Moderation Checks',
  'DeepSeek · 1 000 сообщений': 'DeepSeek · 1,000 messages',
  'Чат с ИИ для группы': 'Group AI Chat',
  'Найти товар': 'Search items',
  'Добровольная поддержка развития GolkaGTB': 'Voluntary support for GolkaGTB development',
  'Сумма в звёздах': 'Amount in Stars',
  'Поддержать': 'Donate',
  'Подтвердите поддержку в окне оплаты Telegram.': 'Confirm your donation in the Telegram payment popup.',
  'Спасибо за поддержку!': 'Thank you for your support!',
  'Введите ответ': 'Enter your reply',

  // Subscriptions
  'Доступ для группы': 'Group Access',
  'Обычный доступ · Basic': 'Basic Access',
  'ИИ-модерация и общая база знаний': 'AI moderation and global knowledge base',
  'Функции платного доступа и скрипты · Бета': 'Paid features and scripts · Beta',
  'Всё из обычного доступа': 'Everything in Basic Access',
  'Капча-пазл и 6 месяцев доверия': 'Slider CAPTCHA and 6-month trust',
  'Можно отключить все рассылки': 'Can disable all broadcasts',
  'VIP доступ': 'VIP Access',
  'Платные функции, капча и отказ от рассылок': 'Paid features, CAPTCHA & broadcast opt-out',
  'Посёлок с картой и развитием': 'Village with map and progression',
  'VIP+ доступ': 'VIP+ Access',
  'Всё из VIP': 'Everything in VIP',
  'Чат DeepSeek для группы': 'DeepSeek chat for group',
  'Когда начать действие тарифа?': 'When should the plan start?',
  'Начать сразу': 'Start immediately',
  'Новые функции станут доступны после покупки.': 'New features will unlock right after purchase.',
  'Сначала используйте уже оплаченный срок, затем включится новый тариф.': 'Use up the already paid time first, then the new plan begins.',
  'Или за звёзды ⭐': 'Or with Stars ⭐',
  'Выберите срок (⚡)': 'Choose duration (⚡)',
  '1 000 проверок': '1,000 checks',
  'Один платёж': 'One-time payment',
  'Пакет из 1 000 проверок сообщений.': 'Pack of 1,000 message moderation checks.',
  'Общий лимит (месяц · неделя · 5 часов) чата, задач и изображений.': 'Shared allowance (month · week · 5h) for chat, tasks, and images.',
  'Начало — после текущего доступа.': 'Starts after your current access ends.',
  'Начало — сразу после покупки.': 'Starts right after purchase.',
  'AIChating Pro (архив)': 'AIChating Pro (Legacy)',

  // AI, Catalog & Tasks
  'ИИ-функции выключены для этой группы.': 'AI features are turned off for this group.',
  'Бесплатный лимит': 'Free Allowance',
  '0,5% бесплатно на месяц. Ещё +0,1% за каждые 100 очков активности, до 1% всего.': '0.5% free per month. +0.1% more per 100 activity points, up to 1% total.',
  'Очки активности': 'Activity points',
  'Активных участников': 'Active members',
  'Доп. лимиты за актив': 'Bonus limit for activity',
  'Доп. Лимиты за актив': 'Bonus limit for activity',
  'Добавлено 0,1% на текущий месячный период': '+0.1% added to this month',
  'месяц': 'month',
  'неделя': 'week',
  '5 часов': '5 hours',
  'Общий лимит чата, задач и изображений': 'Shared limit for chat, tasks, and images',
  'осталось': 'left',
  'Активна': 'Active',
  'Нет подписки': 'No subscription',
  '✅ Активен': '✅ Active',
  'Pro-модели активны по токенам': 'Pro models unlocked via tokens',
  'Pro от 25 Т на балансе (Max от 50 Т)': 'Pro from 25 T balance (Max from 50 T)',
  '🔒 от 25 Т на балансе (Max: от 50 Т) или 10 000 Т за всё время': '🔒 from 25 T balance (Max: 50 T) or 10,000 T lifetime',
  'Подписки AIChating': 'AIChating Plans',
  'Модель и настройка': 'Model & Configuration',
  'Модель по умолчанию': 'Default Model',
  'Автовыбор OpenRouter': 'OpenRouter Auto',
  'Текущая модель чата': 'Current chat model',
  'Каталог моделей': 'Model Catalog',
  'Каталог моделей ›': 'Model Catalog ›',
  'Поиск, сравнения и выбор моделей': 'Search, compare, and pick models',
  'Свой промпт': 'Custom Prompt',
  'Характер и задачи помощника': 'Assistant personality & instructions',
  'Модель для изображений': 'Image Model',
  'Не выбрана': 'Not selected',
  'Поведение ИИ': 'AI Behavior',
  'Стиль, длина ответа, языки и темы': 'Style, reply length, languages & topics',
  'Стиль, длина ответа, языки и ограничения': 'Style, reply length, languages & limits',
  'Возможности ИИ': 'AI Capabilities',
  'Обратиться к ИИ в группе: !ии ваш вопрос. Можно просто ответить на сообщение помощника.': 'Ask AI in the group: !ai your question, or reply to any assistant message.',
  'Обратиться к ИИ в группе: !ии ваш вопрос. Можно ответить на сообщение помощника.': 'Ask AI in the group: !ai your question, or reply to an assistant message.',

  // AI Preferences Schema
  'Настройки поведения ИИ': 'AI Behavior Settings',
  'РП и РП 18+ по умолчанию выключены. РП 18+ включает только владелец группы с подтверждением. Эти режимы не связаны с короткими РП-командами.': 'RP and 18+ RP are disabled by default. Only the group owner can enable 18+ RP with confirmation. These modes are separate from short RP commands.',
  'Настройки действуют только в этой группе. Максимальная грубость имеет приоритет над обычными переключателями грубости. Запреты мата, тем, ссылок и языков сохраняются.': 'Settings apply only to this group. Always maximum rudeness overrides normal rudeness toggles. Profanity, topic, link, and language restrictions still apply.',
  'Настройки тем не отключают ограничения модели.': 'Topic settings do not override model safety limits.',
  'Обновите данные приложения': 'Refresh app data',
  'Например: русский, английский': 'E.g.: English, Russian',
  'По одной теме на строку': 'One topic per line',
  'Пусто — любые языки. До 10 языков.': 'Empty = any language. Up to 10 languages.',
  'Пусто — нет запрещённых тем. До 20 тем.': 'Empty = no blocked topics. Up to 20 topics.',
  'Можно разделять запятыми или новыми строками.': 'Separate with commas or new lines.',
  'Группа изменилась. Откройте настройки заново.': 'Group changed. Reopen settings.',
  'Группа изменилась.': 'Group changed.',
  'Подтверждаете включение РП 18+? Это действие доступно только владельцу группы в Telegram. Ограничения модели сохраняются.': 'Confirm enabling 18+ RP? Only available to the group owner in Telegram. Model safety limits remain.',
  'Настройки ИИ сохранены': 'AI settings saved',
  'Режим РП чата с ИИ': 'AI Chat RP Mode',
  'Выключен': 'Off',
  'РП': 'RP',
  'РП 18+ · одобряет владелец группы': '18+ RP · requires group owner approval',
  'Использовать мат': 'Use profanity',
  'Да': 'Yes',
  'Иногда': 'Sometimes',
  'Нет': 'No',
  'Отвечать грубо': 'Respond rudely',
  'Отвечать грубо на грубость': 'Respond rudely to rudeness',
  'Длина ответа': 'Reply length',
  'Очень длинно': 'Very long',
  'Длинно': 'Long',
  'Умеренно': 'Moderate',
  'Коротко': 'Short',
  'Очень коротко': 'Very short',
  'Говорить о неприемлемых темах': 'Discuss sensitive topics',
  'Частично': 'Partly',
  'Кричать': 'Shout',
  'Всегда': 'Always',
  'Никогда': 'Never',
  'Всегда отвечать максимально грубо': 'Always reply with maximum rudeness',
  'Разрешённые языки': 'Allowed languages',
  'Запретить шутки': 'No jokes',
  'Запрещённые темы': 'Forbidden topics',
  'Запретить ссылки': 'No links',
  'Начинать предложение с большой буквы': 'Capitalize sentences',
  'Использовать знаки «!» и «?»': 'Use "!" and "?" punctuation',
  'Ставить точки': 'Use periods',
  'Ставить запятые': 'Use commas',
  'Делать орфографические ошибки': 'Make typos',
  'Писать как человек': 'Write like a human',

  // AI Tasks
  'Задачи ИИ': 'AI Tasks',
  '+ Создать': '+ New',
  'Включена': 'Enabled',
  'Расписание промптов ещё не настроено.': 'No prompt schedules configured yet.',
  'Задача ИИ': 'AI Task',
  'Новая задача ИИ': 'New AI Task',
  'Название': 'Name',
  'Модель': 'Model',
  'Каталог…': 'Catalog…',
  'Период в минутах': 'Interval (minutes)',
  'Задание': 'Prompt',
  'Поиск перед запуском · необязательно': 'Web search before run · optional',
  'После сохранения задача на паузе. Включите её после проверки.': 'After saving, the task starts paused. Enable it after checking.',
  'Редактировать': 'Edit',
  'Остановить': 'Pause',
  'Включить': 'Enable',
  'Выполнить сейчас': 'Run now',
  'Удалить задачу?': 'Delete this task?',
  'Задача обновлена': 'Task updated',
  'Задача сохранена на паузе': 'Task saved (paused)',
  'Выполнена сегодня': 'Ran today',
  'Вечерняя сводка': 'Evening Digest',

  // Catalog
  'Выключено': 'Off',
  'Каталог': 'Catalog',
  'Выключить чат с ИИ': 'Turn off AI chat',
  'Модель ИИ': 'AI Model',
  'Скоро больше моделей': 'More models coming soon',
  'Каталог откроется 12 ноября 2026': 'Catalog opens November 12, 2026',
  'в 00:00 по Варшаве': 'at 00:00 Warsaw time',
  'Пока доступны DeepSeek Flash и Pro.': 'DeepSeek Flash and Pro are available for now.',
  'Модели используют общий лимит подписки ИИ для чата, задач и изображений.': 'Models share your AI subscription allowance for chat, tasks, and images.',
  'Раздел каталога': 'Catalog section',
  'Чат': 'Chat',
  'Изображения': 'Images',
  'Уровень моделей': 'Model tier',
  'Поиск и фильтры моделей': 'Search and model filters',
  'Название, ID или компания': 'Name, ID, or provider',
  'Компания': 'Provider',
  'Все компании': 'All providers',
  'Сортировка': 'Sort by',
  'Сначала дешевле': 'Lowest cost first',
  'Сначала дороже': 'Highest cost first',
  'По качеству': 'By quality',
  'По скорости': 'By speed',
  'По названию': 'By name',
  'Все модели': 'All Models',
  'Модели не найдены. Измените поиск или сбросьте фильтры.': 'No models found. Adjust search or reset filters.',
  'В каталоге пока нет моделей для изображений.': 'No image models in the catalog yet.',
  'В каталоге пока нет моделей для чата.': 'No chat models in the catalog yet.',
  'Добавить модель': 'Add Model',
  'Рекомендуемые': 'Recommended',
  'Настройка рекомендуемых': 'Configure Recommended',
  '1-я модель — Auto (OpenRouter). Выберите ещё до двух моделей из существующих:': '1st model is Auto (OpenRouter). Pick up to two more existing models:',
  'Рекомендуемая модель #2 (BEST)': 'Recommended model #2 (BEST)',
  'Рекомендуемая модель #2': 'Recommended model #2',
  'Рекомендуемая модель #3 (BEST)': 'Recommended model #3 (BEST)',
  'Рекомендуемая модель #3': 'Recommended model #3',
  '— Не выбрана —': '— None —',
  'DeepSeek Flash (Стандарт)': 'DeepSeek Flash (Standard)',
  'Сохранить рекомендуемые': 'Save Recommended',
  'Выбрана': 'Selected',
  'Рекомендуемая': 'Recommended',
  'Выбрать для задачи': 'Use for task',
  'Использовать в чате': 'Use in chat',
  'Auto — автоматический выбор модели · powered by OpenRouter': 'Auto — automatic model routing · powered by OpenRouter',
  'Автоматический подбор оптимальной модели OpenRouter под каждый запрос.': 'Automatically picks the best OpenRouter model for each request.',
  'Поддерживаемые форматы': 'Supported modalities',
  'Вход': 'Input',
  'Выход': 'Output',
  'Текст': 'Text',
  'Аудио': 'Audio',
  'Видео': 'Video',
  'Документы': 'Documents',
  'Стоимость': 'Cost',
  'Качество': 'Quality',
  'Скорость': 'Speed',
  'Нет данных': 'No data',
  'Об оценках': 'About ratings',
  'Данные OpenRouter': 'OpenRouter data',
  '· проверены ИИ': '· AI verified',
  'DeepSeek проверяет качество.': 'DeepSeek is evaluating quality.',
  'Для оценки качества пока недостаточно данных.': 'Not enough data to rate quality yet.',
  '✓ Free-модель GolkaAI (убрать)': '✓ GolkaAI Free model (remove)',
  'Отметить как Free-модель': 'Mark as Free model',
  'Для генерации изображений': 'For image generation',
  'Изменить модель': 'Edit Model',
  'Убрать': 'Remove',
  'Название в каталоге': 'Display Name',
  'Например: Mistral Large': 'E.g.: Mistral Large',
  'ID модели OpenRouter': 'OpenRouter Model ID',
  'Модель Auto автоматически подбирает лучшую модель OpenRouter под запрос (powered by OpenRouter).': 'Auto automatically selects the best OpenRouter model per prompt (powered by OpenRouter).',
  'Цены и скорость загрузятся автоматически. DeepSeek проверяет качество и данные скорости OpenRouter. Новую модель перед проверкой сохраним в каталог.': 'Pricing and speed load automatically. DeepSeek verifies quality and OpenRouter speed stats. New models are saved before assessment.',
  'Проверка качества уже в очереди.': 'Quality assessment is already queued.',
  'Отправить ИИ на проверку качества': 'Send to AI Quality Review',
  'Сохранить модель': 'Save Model',
  'Иконка компании': 'Provider Icon',
  'Ссылка на изображение': 'Image URL',
  'Предпросмотр иконки': 'Icon preview',
  'Нет изображения': 'No image',
  'Изображение не загрузилось. Проверьте ссылку.': 'Image failed to load. Check the URL.',
  'PNG, JPG, WebP или SVG по публичной HTTPS-ссылке. Пустое поле вернёт автоматическую иконку.': 'Public HTTPS PNG, JPG, WebP, or SVG link. Leave empty for default icon.',
  'Сохранить иконку': 'Save Icon',
  'ИИ проверяет модель…': 'AI is reviewing the model…',
  'Проверка качества в очереди.': 'Quality review is queued.',
  'Проверка качества не завершена.': 'Quality review did not finish.',
  'Скорость OpenRouter обновлена.': 'OpenRouter speed stats updated.',
  'Оценку качества подтвердить не удалось. Повторите проверку, чтобы сохранить ответ ИИ.': 'Could not confirm quality score. Run again to save the AI review.',
  'Загружаем ответ ИИ…': 'Loading AI review…',
  'Начало проверки': 'Starting review',
  'Подготовка поисковых запросов': 'Preparing search queries',
  'Сбор источников': 'Gathering sources',
  'Оценка модели': 'Evaluating model',
  'Проверка завершена': 'Review completed',
  'Предыдущая проверка': 'Previous Review',
  'Ответ ИИ': 'AI Review',
  'Показаны первые 16 000 символов ответа.': 'Showing first 16,000 characters.',
  'ИИ не вернул текстовый ответ.': 'AI returned no text response.',
  'Не удалось получить результат проверки. Обновите каталог и откройте «Подробнее».': 'Could not fetch review result. Refresh catalog and open Details.',
  'Выбор применяется после сохранения.': 'Selection applies after saving.',
  'Недоступно на вашем плане': 'Not available on your plan',
  'Выбрать подписку AIChating': 'Choose AIChating Plan',
  'Модель отмечена как Free': 'Model marked as Free',
  'Убрано из Free-моделей': 'Removed from Free models',
  'Убрать модель из каталога?': 'Remove model from catalog?',
  'Модель больше недоступна. Обновите каталог.': 'Model is no longer available. Refresh catalog.',
  'Модель сохранена': 'Model saved',
  'Выберите две разные модели.': 'Select two different models.',
  'Рекомендуемые модели сохранены': 'Recommended models saved',
  'Иконка компании сохранена': 'Provider icon saved',
  'Введите HTTPS-ссылку': 'Enter an HTTPS URL',
  'Будет использована автоматическая иконка': 'Default automatic icon will be used',

  // Events, Giveaways, Profile
  'Активные розыгрыши': 'Active Giveaways',
  'Активных розыгрышей пока нет.': 'No active giveaways yet.',
  'Создать розыгрыш': 'Create Giveaway',
  'Меню розыгрышей': 'Giveaways Menu',
  'Журнал изменений': 'Change Log',
  'Последние изменения настроек группы': 'Recent group setting changes',
  'Отображаются последние действия управляющих в этой группе.': 'Shows recent manager actions in this group.',
  'Изменение настроек': 'Settings changed',
  'Изменений пока нет.': 'No changes yet.',
  'Журнал доступен управляющим.': 'Log is available to managers.',
  'Изменён режим модерации': 'Moderation mode changed',
  'Обновлены правила': 'Rules updated',
  'Изменена защита от спама': 'Antispam updated',
  'Изменены уведомления': 'Notifications updated',
  'Изменена команда -соо': '-соо command updated',
  'Изменено удаление рекламы GTBPremium': 'GTBPremium ad removal updated',
  'Изменено согласие в РП 18+': '18+ RP consent updated',
  'Изменены смягчения в РП': 'RP softenings updated',
  'Обновлён промпт помощника': 'Assistant prompt updated',
  'Изменена модель ИИ': 'AI model changed',
  'Изменён статус бота': 'Bot status changed',
  'Изменена защита от флуда': 'Antiflood updated',
  'Изменена модерация': 'Moderation updated',
  'Изменена ИИ-модерация': 'AI moderation updated',

  'Социальный профиль': 'Social Profile',
  'Значок профиля': 'Profile badge',
  'Рейтинг в группе': 'Group rating',
  'Отношения': 'Relationships',
  'Не в отношениях': 'Single',
  'Ссоры': 'Feuds',
  'Ни с кем не в ссоре': 'No active feuds',
  'Аккаунт Telegram': 'Telegram Account',
  'Гость': 'Guest',
  'Награды и подписка': 'Rewards & Subscription',
  'Награды и GTBucks': 'Rewards & GTBucks',
  '🎁 GTBucks и награды': '🎁 GTBucks & Rewards',
  'GTBucks и награды': 'GTBucks & Rewards',
  'Реклама, 3 дня GTBPremium, Зимняя тема и AI Free': 'Ads, 3-day GTBPremium, Winter theme & AI Free',
  '🏆 Выплаты и лидеры': '🏆 Payouts & Leaderboard',
  'Выплаты и лидеры': 'Payouts & Leaderboard',
  'Публичные подтверждения выдачи наград': 'Public reward payout proofs',
  'Подтверждения выдачи наград и рейтинг': 'Reward payout proofs & leaderboard',
  'Личное и оформление': 'Personal & Appearance',
  '⚙️ Настройки': '⚙️ Settings',
  '⚙️ Настройки ЛС': '⚙️ DM Settings',
  'Настройки ЛС': 'DM Settings',
  'ИИ в ЛС, лимиты, напоминания и энергосбережение': 'DM AI, limits, reminders & power saving',
  '🎨 Темы': '🎨 Themes',
  'Темы': 'Themes',
  '❄️ Зимняя': '❄️ Winter',
  '🌑 Стандартная': '🌑 Default',
  '❄️ Зимняя · Telegram / Легаси дизайн': '❄️ Winter · Telegram / Legacy design',
  '🌑 Стандартная · Telegram / Легаси дизайн': '🌑 Default · Telegram / Legacy design',
  '· Без рекламы': '· Ad-free',
  '· Промо (реклама ×3 реже)': '· Promo (3× fewer ads)',
  '· Скидка 10% на доступы': '· 10% off group access',
  '5 ⚡ или 25 ⭐ / мес · Промо от друга': '5 ⚡ or 25 ⭐ / mo · Friend promo',
  '5 ⚡ или 25 ⭐ / мес · 3 приглашения по 1 ⭐': '5 ⚡ or 25 ⭐ / mo · 3 friend invites for 1 ⭐',
  'Группа и аккаунт': 'Group & Account',
  'Ваша роль в группе': 'Your role in group',
  'Тариф группы': 'Group plan',
  'Тариф': 'Plan',
  'О боте и изменения': 'About & Changelog',
  'Версии и изменения': 'Versions & Changelog',
  'Правила группы': 'Group Rules',
  'Информация для участников': 'Information for members',
  'Правила участников пока не добавлены.': 'Member rules have not been added yet.',
  'Полезное': 'Helpful',
  'Руководство по боту': 'Bot Guide',
  'Руководство': 'Guide',
  'Все разделы': 'All Sections',
  'Найти раздел': 'Find a section',
  'Команды и подробная справка': 'Commands and detailed reference',
  'Баннеры и размещение': 'Banners & Placements',
  'Реклама внутри мини-приложения': 'Advertising inside the Mini App',
  'Рекламный кабинет': 'Ad Cabinet',
  'Статистика и кампании': 'Statistics and campaigns',

  // UI Prefs & Lag prompt
  'Оформление и интерфейс': 'Appearance & Interface',
  'Легаси дизайн': 'Legacy Design',
  'Выключите, чтобы вернуться к новому оформлению': 'Turn off to switch back to the new design',
  'Классическое оформление мини-приложения': 'Classic Mini App interface',
  'Режим энергосбережения': 'Power Saving Mode',
  'Отключить все анимации': 'Disable all animations',
  'Отключает все анимации': 'Disables all animations',
  'Отключает все анимации интерфейса': 'Disables all UI animations',
  'Режим энергосбережения включён': 'Power saving mode enabled',
  'Режим энергосбережения выключен': 'Power saving mode disabled',
  'Похоже у вас лагает.': 'Looks like animations are lagging.',
  'Отключить анимации?': 'Turn off animations?',
  'Отключить': 'Turn off',
  'Оставить': 'Keep',
  'Больше не показывать': "Don't show again",
  'Анимации оставлены до закрытия приложения': 'Animations kept until app closes',
  'Окно больше не будет показываться': 'This prompt will no longer be shown',

  // Rewards, Proofs, Themes & DM Settings
  'Награды': 'Rewards',
  'Места показа рекламы (AdsGram Rewarded · #63980)': 'Ad Placements (AdsGram Rewarded · #63980)',
  'Реклама запускается только по нажатию кнопки пользователем.': 'Ads are only shown when explicitly triggered by a user button tap.',
  'GTBucks · Блок 63980': 'GTBucks · Block 63980',
  '🎬 AdsGram Rewarded · #63980': '🎬 AdsGram Rewarded · #63980',
  '🎬 Смотреть рекламу · +1 GTBucks': '🎬 Watch Ad · +1 GTBucks',
  'Смотрите короткую рекламу AdsGram и получайте GTBucks, GTBPremium на 3 дня, Зимнюю тему или сброс лимита GolkaAI Free.': 'Watch a short AdsGram ad to earn GTBucks, 3-day GTBPremium, Winter theme, or GolkaAI Free limit reset.',
  'Магазин за GTBucks': 'GTBucks Shop',
  '💎 GTBPremium · 3 дня': '💎 GTBPremium · 3 days',
  'Подписка уже активна (продлит срок)': 'Already active (extends duration)',
  'Убирает рекламу и включает привилегии': 'Removes ads and unlocks perks',
  '❄️ Зимняя тема': '❄️ Winter Theme',
  'Куплена и активна': 'Owned & active',
  'Куплена навсегда · выключена': 'Owned forever · off',
  'Эксклюзив до 1 января · остаётся навсегда': 'Exclusive until Jan 1 · yours forever',
  'Эксклюзив к покупке до 1 января · остаётся навсегда': 'Exclusive until Jan 1 · stays unlocked forever',
  'Доступна к покупке до 1 января': 'Available until Jan 1',
  'Продажа завершилась 1 января': 'Sale ended Jan 1',
  'Выключить': 'Turn off',
  'Закрыто': 'Closed',
  'Обмен молний ⚡ → GTBucks': 'Convert Bolts ⚡ → GTBucks',
  'GolkaAI в ЛС': 'GolkaAI in DM',
  'GolkaAI в личных сообщениях': 'GolkaAI in Direct Messages',
  '🤖 Лимиты GolkaAI Free и настройки ЛС': '🤖 GolkaAI Free limits & DM settings',
  '🔄 Сбросить окно (5ч / нед.) за рекламу': '🔄 Reset window (5h / week) via Ad',
  '➕ +10% к месячному лимиту за рекламу': '➕ +10% Monthly Limit via Ad',
  'Сбросит 5ч / недельное окно (в рамках месяца)': 'Resets 5h / weekly window (within month cap)',
  'Сбросит 5ч / недельное окно за рекламу': 'Resets 5h / weekly window via ad',
  'Лимит окон полный или исчерпан месячный лимит': 'Windows full or monthly limit reached',
  'Лимит окон полный или исчерпан месяц': 'Windows full or monthly limit reached',
  'Подписка': 'Subscribed',
  'Поиск в интернете (ЛС)': 'Web Search (DM)',
  'Веб-поиск для ответов ИИ в личных сообщениях': 'Web search for AI replies in direct messages',
  'Генерация изображений (ЛС)': 'Image Generation (DM)',
  'Создание картинок в личном чате с ботом': 'Create images in bot direct chat',
  'Свой промпт ИИ в ЛС': 'Custom DM AI Prompt',
  'Стандартный промпт': 'Default prompt',
  'Промпт помощника в личных сообщениях': 'Direct message assistant prompt',
  'Очистить историю в ЛС': 'Clear DM History',
  'Сбросить контекст диалога с ботом': 'Reset conversation context with the bot',
  'Модели, приватность и подписки ИИ': 'AI Models, Privacy & Plans',
  'Открыть меню GolkaAI в личном чате бота': 'Open GolkaAI menu in bot DM',
  'Личные сообщения и приватность': 'Direct Messages & Privacy',
  'Напоминания бота в ЛС': 'Bot Reminders in DM',
  'Напоминания в ЛС': 'DM Reminders',
  'Отключены или доступны к отключению': 'Disabled or eligible to disable',
  'Отключаются после оплаты доступа, покупки в боте или в группе >10 активных': 'Can be disabled after group access, bot purchase, or >10 active members',
  'Принудительное согласие 18+ РП': 'Force 18+ RP Consent',
  'Принудительное согласие 18+': 'Force 18+ Consent',
  'Запрос согласия в РП 18+ во всех группах': 'Require 18+ RP confirmation across all groups',
  'Доступно с активной подпиской GTBPremium': 'Available with active GTBPremium',
  'Согласие на показ рекламы': 'Ad Consent',
  'Подтверждено в боте и приложении': 'Confirmed in bot and Mini App',
  'Требуется перед использованием бота в ЛС': 'Required before using the bot in DM',
  'Добровольно · не требуется для работы бота': 'Optional · not required to use the bot',
  '✓ Активно': '✓ Active',
  'Интерфейс приложения': 'App Interface',
  'Язык бота и приложения': 'Bot & App Language',
  'Синхронизируется с языком в боте': 'Synced with your language in the bot',
  'Язык': 'Language',
  'Язык обновлён': 'Language updated',
  'Цветовая тема': 'Color Theme',
  '🌑 Стандартная (OLED Dark)': '🌑 Default (OLED Dark)',
  'Строгая чёрная тема Telegram': 'Pure black Telegram OLED theme',
  '✓ Выбрана': '✓ Selected',
  '✓ Выбран': '✓ Selected',
  'Эксклюзивное оформление мини-приложения': 'Exclusive Mini App theme',
  'Эксклюзивное оформление интерфейса': 'Exclusive interface theme',
  'Ледяной градиент и мягкий снегопад · куплена навсегда': 'Icy gradient and soft snowfall · owned forever',
  'Дизайн мини-приложения': 'Mini App Design',
  '✨ Telegram дизайн': '✨ Telegram Design',
  'Современный интерфейс в стиле Telegram': 'Modern Telegram-style interface',
  '🗂 Легаси дизайн': '🗂 Legacy Design',
  'Классическое оформление предыдущей версии': 'Classic design from previous version',
  'Классическое оформление мини-приложения': 'Classic Mini App appearance',
  'GTBPremium · Промо от друга': 'GTBPremium · Friend Promo',
  '💎 GTBPremium от друга': '💎 Friend GTBPremium',
  'GTBPremium от друга': 'Friend GTBPremium',
  'В меню GTBPremium': 'To GTBPremium menu',
  '✓ GTBPremium активирован': '✓ GTBPremium activated',
  '⭐ Оплатить 1 ⭐ в боте вместо рекламы': '⭐ Pay 1 ⭐ in bot instead of ads',
  'Выдано наград': 'Payouts Issued',
  'Получателей': 'Recipients',
  '📢 Открыть публичный канал выплат': '📢 Open Public Payouts Channel',
  'Публичный список лидеров': 'Public Leaderboard',
  '· Вы': '· You',
  'Лидеры появятся сразу после первых начислений.': 'Leaders will appear after the first rewards.',
  'Подтверждения выплат': 'Payout Proofs',
  'Фильтр выплат': 'Payout filter',
  'Все выплаты': 'All Payouts',
  'Мои': 'Mine',
  '✓ Подтверждено': '✓ Verified',
  'Операций по этому фильтру пока нет.': 'No transactions matching this filter.',
  '🎁 Магазин GTB': '🎁 GTB Shop',
  '🏆 Пруфы': '🏆 Proofs',
  'Подтверждения выплат и лидеры': 'Payout Proofs & Leaderboard',
  'Открыть все подтверждения и топ лидеров ›': 'View all proofs and leaderboard ›',
  'Загрузка рекламы…': 'Loading ad…',
  'Настройка ЛС сохранена': 'DM setting saved',
  'История диалога в ЛС очищена': 'DM conversation history cleared',
  'Согласие на рекламу сохранено': 'Ad consent saved',
  '🌑 Стандартная тема включена': '🌑 Default theme enabled',
  'Стандартная тема включена': 'Default theme enabled',
  '❄️ Зимняя тема включена': '❄️ Winter theme enabled',
  '❄️ Зимняя тема куплена и включена!': '❄️ Winter theme purchased and enabled!',
  '❄️ Зимняя тема куплена! (демо)': '❄️ Winter theme purchased! (demo)',
  '💎 GTBPremium активирован на 3 дня!': '💎 GTBPremium activated for 3 days!',
  'Промпт ИИ в ЛС обновлён': 'DM AI prompt updated',
  '+1 GTBucks начислен (демо)': '+1 GTBucks credited (demo)',
  'Реклама просмотрена (демо)': 'Ad watched (demo)',
  'Модуль рекламы не загрузился. Отключите блокировщик рекламы и попробуйте снова.': 'Ad SDK failed to load. Disable any ad blocker and try again.',
  'Награда начислена!': 'Reward credited!',
  'Не удалось начислить награду.': 'Failed to credit reward.',
  'Просмотр проверяется, баланс обновится через пару секунд.': 'View is being verified; balance will update in a few seconds.',
  'Реклама была закрыта или недоступна.': 'Ad was closed or unavailable.',
  'Просмотр рекламы AdsGram': 'AdsGram Ad View',
  'Выдан GTBPremium · 3 дня (за GTBucks)': 'GTBPremium · 3 days (via GTBucks)',
  '3 дн. Premium': '3d Premium',
  'Открыта Зимняя тема (за GTBucks)': 'Winter Theme Unlocked (via GTBucks)',
  '❄️ Навсегда': '❄️ Forever',
  'Магазин тем': 'Theme Shop',

  // Scripts & Captcha (flows.js & beta overrides)
  'Бета': 'Beta',
  'Скрипты': 'Scripts',
  'Скрипты · Бета': 'Scripts · Beta',
  'Конструктор · Бета': 'Builder · Beta',
  'Триггеры, действия и вставки': 'Triggers, actions, and inserts',
  'Если кто-то написал текст': 'When someone sends text',
  'Когда наступит время': 'At scheduled time',
  'При новом посте в подключённом канале': 'On new post in linked channel',
  'Когда на сообщение участника отвечают': 'When someone replies to a member',
  'Когда участник отвечает на сообщение': 'When a member replies to a message',
  'Написать': 'Send message',
  'Написать в ответ на сообщение': 'Reply to message',
  'Написать комментарий под постом': 'Comment on post',
  'Последний пост канала': 'Latest channel post',
  'Последнее сообщение чата': 'Latest chat message',
  'Последнее голосовое': 'Latest voice message',
  'Один триггер запускает цепочку действий. До 20 скриптов и 10 действий в каждом. Не более 10 отправок в минуту на группу.': 'One trigger runs a chain of actions. Up to 20 scripts and 10 actions each. Max 10 messages/min per group.',
  'Создать скрипт': 'Create Script',
  'Канал подключён': 'Channel connected',
  'Подключить канал': 'Connect Channel',
  'Ваши скрипты': 'Your Scripts',
  'Включён': 'Enabled',
  'Скриптов пока нет. Соберите первый из блоков.': 'No scripts yet. Build your first one from blocks.',
  'Последние запуски': 'Recent Runs',
  'Выполнен': 'Completed',
  'В очереди': 'Queued',
  'Отправляется': 'Sending',
  'Ошибка': 'Failed',
  'Нет подтверждения доставки': 'Delivery unconfirmed',
  'Отменён': 'Cancelled',
  'Название скрипта': 'Script Name',
  'Например: вечернее напоминание': 'E.g.: evening reminder',
  'Триггеры': 'Triggers',
  'Действия': 'Actions',
  'Вставки': 'Inserts',
  'Перетаскивайте блоки из палитры. Порядок действий меняется за ручку ⠿ — мышью или пальцем. Триггер всегда первый. Вставки переносятся в поле текста.': 'Drag blocks from the palette. Reorder actions using the ⠿ handle. Trigger is always first. Inserts drop into text fields.',
  'Время': 'Time',
  'Город или часовой пояс': 'City or timezone',
  'Город или Europe/Warsaw': 'City or Europe/Warsaw',
  'Варшава': 'Warsaw',
  'Каждый день по местному времени. Переход на летнее время учитывается.': 'Daily in local time. Daylight saving time is handled automatically.',
  'Текст триггера': 'Trigger text',
  'Например: привет': 'E.g.: hello',
  'Способ сравнения': 'Match mode',
  'Сообщение совпадает с текстом': 'Message equals text',
  'Сообщение содержит текст': 'Message contains text',
  'Без учёта регистра. Сообщения ботов не запускают скрипт.': 'Case-insensitive. Bot messages do not trigger scripts.',
  'Канал должен быть подключён к этой группе.': 'The channel must be linked to this group.',
  'Участник': 'Member',
  'Кто-то отвечает на сообщение выбранного участника.': 'Someone replies to the selected member.',
  'Выбранный участник отвечает на любое сообщение.': 'Selected member replies to any message.',
  'Добавьте один триггер сверху': 'Add one trigger above',
  'Переместить вверх': 'Move up',
  'Переместить вниз': 'Move down',
  'Удалить действие': 'Remove action',
  'Под каким постом': 'Under which post',
  'На какое сообщение': 'To which message',
  'Пост события': 'Trigger post',
  'Сообщение события': 'Trigger message',
  'Последнее сообщение': 'Latest message',
  'Добавьте действия из палитры': 'Add actions from the palette',
  'Включить скрипт после сохранения': 'Enable script after saving',
  'Без галочки скрипт сохраняется выключенным. Вставка поста без другого текста копирует исходный пост; голосовая вставка отправляет аудио. Данные появляются после новых сообщений и постов.': 'If unchecked, the script saves disabled. A post insert alone copies the original post; a voice insert sends audio. Data populates as new messages and posts arrive.',
  'Сначала нажмите поле текста нужного действия': 'Tap an action text field first',
  'Перетащите вставку в поле текста': 'Drag the insert into a text field',
  'Не более 10 действий': 'Maximum 10 actions',
  'Удалить этот скрипт?': 'Delete this script?',
  'Сохранено': 'Saved',
  'Вы и бот должны быть администраторами канала. Канал должен быть связан с этой группой обсуждения.': 'Both you and the bot must be admins of the channel. The channel must be linked to this discussion group.',
  'Канал': 'Channel',
  'Подключить': 'Connect',
  'Капча': 'CAPTCHA',
  'Проверка новых участников': 'Verify new members',
  'Пазл с ползунком для новых участников.': 'Slider puzzle verification for new members.',
  'До проверки нельзя писать. На прохождение — 5 минут и 3 попытки. При неудаче участник удаляется, но может вступить снова. Успешная проверка даёт 6 месяцев доверия в этой группе. Затем капча появится при следующем сообщении или вступлении.': 'Messaging is blocked until verified. 5 minutes and 3 attempts allowed. On failure the user is removed but can rejoin. Passing grants 6 months of trust in this group.',
  'Включить капчу': 'Enable CAPTCHA',
  'Нужны права администратора и ограничения участников. Бот отправляет личное сообщение внутри группы. Если оно не доставлено, капча также открывается при запуске мини-приложения.': 'Requires admin & restrict members rights. Bot sends a mention in the group; if undelivered, CAPTCHA also opens on Mini App launch.',
  'Доступна со «Стандартный доступ»: на 20% дороже обычного доступа на тот же срок. Также входит в VIP и VIP+.': 'Requires "Standard Access" (+20% over Basic Access for the same term). Also included in VIP and VIP+.',
  'Выбрать доступ': 'Choose Access',
  'Постоянная ссылка на капчу этой группы — её можно закрепить для новичков:': 'Permanent CAPTCHA link for this group — can be pinned for newcomers:',
  'Ссылка на капчу': 'CAPTCHA link',
  'Проверка участника': 'Member Verification',
  'Готово! Теперь можно писать в группе.': 'Done! You can now write in the group.',
  'Пазл собран. Возвращаем право писать…': 'Puzzle solved. Restoring messaging permissions…',
  'Подготавливаем проверку…': 'Preparing verification…',
  'Попытки закончились. После удаления из группы можно вступить и попробовать снова.': 'Out of attempts. Once removed from the group, you can rejoin and try again.',
  'Время вышло. Можно вступить в группу и попробовать снова.': 'Time expired. You can rejoin the group and try again.',
  'Проверка не пройдена. Разрешаем повторное вступление…': 'Verification failed. Allowing rejoin…',
  'Проверка отменена. Если ограничение ещё действует, обратитесь к администратору.': 'Verification cancelled. If still restricted, contact an admin.',
  'Проверка завершена.': 'Verification finished.',
  'Открыть приложение': 'Open App',
  'Сдвиньте ползунок, чтобы фрагмент совпал с пустым местом.': 'Slide to align the puzzle piece with the cutout.',
  'Картинка с пустым местом для фрагмента': 'Background image with cutout',
  'Перетаскиваемый фрагмент': 'Puzzle piece',
  'Передвинуть фрагмент': 'Move puzzle piece',
  'Проверить': 'Verify',
  'Фрагмент не совпал. Попробуйте ещё раз.': 'Piece did not match. Try again.',
  'Проверка доступна только вашему Telegram-аккаунту. Обновление страницы не добавляет попыток.': 'Verification is bound to your Telegram account. Reloading does not reset attempts.',
  'Откройте капчу через Telegram.': 'Open CAPTCHA via Telegram.',

  // Banners
  'Баннеры': 'Banners',
  'Баннер': 'Banner',
  'Баннеры в приложении': 'In-App Banners',
  'Баннер 21:9': '21:9 Banner',
  'Баннер в мини-приложении': 'Mini App Banner',
  'Реклама': 'Ad',
  'Ваши баннеры': 'Your Banners',
  'Создавайте баннеры для своих объявлений.': 'Create banners for your ad campaigns.',
  'Формат 21:9. Фото, видео, GIF и текст на своих местах. Размещение — доплата 2 ⭐ на месяц без автосписания. Рекламные показы оплачиваются отдельно; один показ баннера списывает один показ из общего остатка.': '21:9 aspect ratio. Photos, videos, GIFs, and formatted text. Placement: +2 ⭐/month with no auto-renewal. Ad impressions are billed separately; 1 banner view = 1 impression.',
  'Для владельца бота — бесплатно.': 'Free for the bot owner.',
  'Собственный баннер группы': 'Custom Group Banner',
  'Открыть редактор группы': 'Open Group Editor',
  'Настроить баннер': 'Edit Banner',
  'Баннер показывается в бесплатных группах без ожидания рассылки. Один показ расходует один купленный рекламный показ; 2 ⭐/месяц — доплата.': 'Shown in free groups immediately without waiting for broadcasts. Each view spends 1 ad impression; +2 ⭐/month placement fee.',
  'Для рекламного баннера сначала создайте объявление в рекламном кабинете.': 'To create an ad banner, first create an ad in the Ad Cabinet.',
  'Ждут проверки': 'Pending Review',
  'Объявления и рассылки': 'Ads & Broadcasts',
  'Откройте приложение в Telegram': 'Open the app in Telegram',
  'Откройте редактор через Telegram.': 'Open editor via Telegram.',
  'Фон баннера': 'Banner Background',
  'Тип фона': 'Background type',
  'Один цвет': 'Solid color',
  'Градиент': 'Gradient',
  'Цвет фона': 'Background color',
  'Первый цвет': 'First color',
  'Второй цвет': 'Second color',
  'Первый цвет фона': 'First background color',
  'Второй цвет фона': 'Second background color',
  'Поменять цвета местами': 'Swap colors',
  'Поменять цвета': 'Swap colors',
  'Направление градиента': 'Gradient angle',
  'Угол градиента': 'Gradient angle',
  'Угол в градусах': 'Angle in degrees',
  '0° — вверх · 90° — вправо · 180° — вниз · 270° — влево': '0° up · 90° right · 180° down · 270° left',
  'Месяц размещения · 2 ⭐': '1 Month Placement · 2 ⭐',
  'Месяц размещения': 'Monthly Placement',
  '2 ⭐ / мес': '2 ⭐ / mo',
  'Ещё на 30 дней без автосписания': 'Extend 30 days, no auto-renewal',
  'Фото, видео или GIF, текст с форматированием и свободное расположение элементов. Формат 21:9.': 'Photo, video or GIF, formatted text, and free element placement. 21:9 format.',
  'Собственный баннер на страницах этой группы и под её капчей.': 'Custom banner on this group’s pages and CAPTCHA screen.',
  'Без автосписания.': 'No auto-renewal.',
  'Оплатить 2 ⭐': 'Pay 2 ⭐',
  '+ Текст': '+ Text',
  '+ Медиа': '+ Media',
  '+ Фото / видео / GIF': '+ Photo / Video / GIF',
  'Черновик': 'Draft',
  'На проверке': 'In Review',
  'Одобрен': 'Approved',
  'Изменения отклонены': 'Changes Rejected',
  'Отклонён': 'Rejected',
  'Отменить изменение': 'Undo',
  'Вернуть изменение': 'Redo',
  'Слои': 'Layers',
  'Пока нет слоёв — добавьте текст или медиа сверху': 'No layers yet — add text or media above',
  'Добавьте фото или текст.': 'Add a photo or text.',
  'Добавьте текст или медиа.': 'Add text or media.',
  'Перемещайте элементы пальцем.': 'Drag elements to position them.',
  'Выберите элемент на баннере или в списке слоёв.': 'Select an element on the banner or in Layers.',
  'Выберите слой выше или нажмите на элемент на баннере, чтобы изменить его параметры.': 'Pick a layer above or tap an element on the banner to edit its properties.',
  'Изменить размер': 'Resize',
  'Повернуть': 'Rotate',
  'Копия': 'Duplicate',
  'Вперёд': 'Forward',
  'Удалить элемент': 'Delete Element',
  'Позиция и размер': 'Position & Size',
  'Свойства текста': 'Text Properties',
  'Свойства фото': 'Photo Properties',
  'Свойства видео': 'Video Properties',
  'Свойства GIF': 'GIF Properties',
  'Свойства слоя': 'Layer Properties',
  'Перетащите элемент. Нижняя точка меняет размер, верхняя — поворот. Видео проигрывается без звука. JPG, PNG, WebP, GIF и MP4 — до 6 МБ.': 'Drag to move. Bottom handle resizes, top handle rotates. Video loops muted. JPG, PNG, WebP, GIF, MP4 up to 6 MB.',
  'Перетащите элемент на превью. Нижняя точка меняет размер, верхняя — поворот. JPG, PNG, WebP, GIF и MP4 — до 6 МБ.': 'Drag element on preview. Bottom handle resizes, top handle rotates. JPG, PNG, WebP, GIF, MP4 up to 6 MB.',
  'Управление показом': 'Display Control',
  'Показ включён': 'Visible',
  'Показ выключен': 'Hidden',
  'Выключить показ': 'Hide Banner',
  'Включить показ': 'Show Banner',
  'Сейчас баннер отображается пользователям': 'Banner is currently visible to users',
  'Сейчас показ приостановлен': 'Banner display is currently paused',
  'Размещение бесплатно': 'Free Placement',
  'На одобрение': 'Submit for Review',
  'Опубликовать': 'Publish',
  'Одобрить баннер': 'Approve Banner',
  'Отклонить': 'Reject',
  'Причина отказа': 'Rejection reason',
  'Опишите, что нужно поправить': 'Describe what needs to be fixed',
  'Продлить · 2 ⭐': 'Extend · 2 ⭐',
  'Ссылка в боте': 'Link in bot',
  'Отправить кнопку редактора в ЛС': 'Send editor button to DM',
  'Очистить лишние файлы': 'Clean up unused files',
  'Удалить неиспользуемые медиа': 'Remove unused media',
  'Фото': 'Photo',
  'Видео': 'Video',
  '**жирный**': '**bold**',
  '*курсив*': '*italic*',
  '__подчёркнутый__': '__underline__',
  '__подчёрк.__': '__underline__',
  '~~зачёркнутый~~': '~~strike~~',
  '~~зачёрк.~~': '~~strike~~',
  '`код`': '`code`',
  '[ссылка](https://…)': '[link](https://…)',
  '**жирный**, *курсив*, __подчёркнутый__, ~~зачёркнутый~~, `код`, [ссылка](https://…). Размер и цвет — ниже.': '**bold**, *italic*, __underline__, ~~strike~~, `code`, [link](https://…). Size and color below.',
  'Ширина, %': 'Width, %',
  'Высота, %': 'Height, %',
  'Поворот, °': 'Rotation, °',
  'Размер текста': 'Font Size',
  'Шрифт': 'Font',
  'По умолчанию': 'Default',
  'Простой': 'Sans',
  'Книжный': 'Serif',
  'Моноширинный': 'Monospace',
  'Из файла': 'From file',
  'По ссылке': 'From URL',
  'Узкий': 'Condensed',
  'Свой шрифт': 'Custom font',
  'Заменить файл': 'Replace file',
  'Загрузить шрифт': 'Upload font',
  'TTF, OTF, WOFF или WOFF2 — до 2 МБ.': 'TTF, OTF, WOFF or WOFF2 — up to 2 MB.',
  'Ссылка на шрифт': 'Font URL',
  'Прямой файл WOFF2, WOFF, TTF или OTF, до 2 МБ. Сайт должен разрешать загрузку шрифта.': 'Direct WOFF2, WOFF, TTF or OTF file up to 2 MB. Host must allow CORS.',
  'Цвет': 'Color',
  'Выравнивание': 'Align',
  'Слева': 'Left',
  'По центру': 'Center',
  'Справа': 'Right',
  'Масштабирование': 'Fit',
  'Вместить': 'Contain',
  'Заполнить': 'Cover',
  'Ваш текст': 'Your text',
  'Черновик сохранён': 'Draft saved',
  'Баннер отправлен на одобрение': 'Banner submitted for review',
  'Баннер опубликован': 'Banner published',
  'Демо: черновик сохранён': 'Demo: draft saved',
  'Демо: отправлено на одобрение': 'Demo: submitted for review',
  'Демо: баннер опубликован': 'Demo: banner published',
  'Демо: действие доступно после открытия через Telegram.': 'Demo: action available when opened via Telegram.',
  'Лишние файлы удалены': 'Unused files removed',
  'Кнопка отправлена в личные сообщения бота': 'Button sent to bot DM',
  'Загружаем шрифт…': 'Loading font…',
  'Загружаем медиа…': 'Uploading media…',
  'Медиа недоступно': 'Media unavailable',
  'HEX цвет': 'HEX color',
  'Красный': 'Red',
  'Зелёный': 'Green',
  'Синий': 'Blue',

  // Backend / API Errors & Notices
  'Откройте приложение через Telegram.': 'Open the Mini App via Telegram.',
  'Откройте мини-приложение через Telegram.': 'Open the Mini App via Telegram.',
  'Некорректная авторизация.': 'Invalid authorization.',
  'Перезапустите мини-приложение: сессия истекла.': 'Restart the Mini App: session expired.',
  'Слишком много запросов. Временная блокировка на 60 сек.': 'Too many requests. Temporarily blocked for 60s.',
  'Слишком много запросов. Подождите минуту.': 'Too many requests. Please wait a minute.',
  'Группа недоступна.': 'Group unavailable.',
  'У вас нет прав управления этой группой.': 'You do not have permission to manage this group.',
  'Нет доступа к группе.': 'No access to this group.',
  'Не удалось подтвердить участие в группе.': 'Could not verify group membership.',
  'Аватарка не установлена.': 'No avatar set.',
  'Аватарка сейчас недоступна.': 'Avatar currently unavailable.',
  'Некорректная история.': 'Invalid history request.',
  'Этот сайт не подключён к мини-приложению.': 'This origin is not allowed.',
  'Страница не найдена.': 'Page not found.',
  'Метод не поддерживается.': 'Method not allowed.',
  'Модель недоступна.': 'Model unavailable.',
  'Только владелец бота может менять каталог.': 'Only the bot owner can edit the catalog.',
  'Только владелец бота может читать ответы проверки.': 'Only the bot owner can read quality reviews.',
  'Некорректный запрос.': 'Invalid request.',
  'Для проверки качества нужен серверный ключ DeepSeek.': 'DeepSeek server API key is required for quality review.',
  'Модель Auto нельзя удалить из каталога.': 'The Auto model cannot be deleted.',
  'Модель уже изменена. Обновите каталог.': 'Model has already changed. Refresh catalog.',
  'Некорректное действие.': 'Invalid action.',
  'Раздел руководства не найден.': 'Guide section not found.',
  'Некорректная настройка.': 'Invalid setting.',
  'Некорректный язык.': 'Invalid language.',
  'Раздел не найден.': 'Section not found.',
  'Нужен JSON.': 'JSON required.',
  'Настройки изменились. Обновите страницу.': 'Settings changed. Please refresh.',
  'Некорректная задача.': 'Invalid task.',
  'Активность или настройки уже изменились. Обновите страницу.': 'Activity or settings changed. Please refresh.',
  'Настройки уже изменились. Обновите страницу.': 'Settings already changed. Please refresh.',
  'Проверьте значения настроек: до 10 языков и 20 тем.': 'Check values: up to 10 languages and 20 topics.',
  'Настройку может менять только владелец доступа или владелец бота.': 'Only the access owner or bot owner can change this setting.',
  'Эту настройку нельзя изменить.': 'This setting cannot be changed.',
  'Некорректное значение.': 'Invalid value.',
  'Не удалось проверить права администратора в Telegram.': 'Failed to verify admin rights in Telegram.',
  'Отказ от рассылок доступен со Стандартного доступа + Капча, VIP или VIP+.': 'Disabling broadcasts requires Standard+CAPTCHA, VIP, or VIP+.',
  'ИИ-модерация доступна на платном тарифе.': 'AI moderation requires a paid plan.',
  'Правила должны содержать от 1 до 4000 символов.': 'Rules must be between 1 and 4000 characters.',
  'Правила ИИ доступны на платном тарифе.': 'Custom AI rules require a paid plan.',
  'Выберите доступную модель.': 'Select an available model.',
  'Введите текст промпта.': 'Enter prompt text.',
  'Некорректная функция.': 'Invalid feature.',
  'Эта функция отключена в группе.': 'This feature is disabled in this group.',
  'Слишком большой запрос.': 'Request too large.',
  'Нужена авторизация Telegram.': 'Telegram authorization required.',
  'Нужна авторизация Telegram.': 'Telegram authorization required.',
  'Перезапустите мини-приложение.': 'Restart the Mini App.',
  'Нет доступа к баннеру.': 'No access to banner.',
  'Сначала оплатите размещение.': 'Pay for placement first.',
  'Сначала оплатите размещение баннера.': 'Pay for banner placement first.',
  'Загрузка занята. Попробуйте немного позже.': 'Upload busy. Try again shortly.',
  'Следующая попытка ещё не доступна.': 'Next attempt not available yet.',
  'Нет доступа или действие сейчас недоступно.': 'No access or action currently unavailable.',
  'Не удалось выполнить действие. Попробуйте позже.': 'Failed to perform action. Try again later.',
  'Недостаточно GTBucks на балансе.': 'Insufficient GTBucks balance.',
  'Дневной лимит GTBucks за рекламу исчерпан (макс. 5 в день).': 'Daily GTBucks ad limit reached (max 5/day).',
  'Зимняя тема была доступна к покупке только до 1 января.': 'Winter theme was only available until Jan 1.',
  'Зимняя тема уже куплена на ваш аккаунт.': 'Winter theme is already unlocked on your account.',
  'Сначала купите Зимнюю тему за 10 GTBucks.': 'Buy the Winter theme for 10 GTBucks first.',
  'Сервер ещё не подключён. Обратитесь к владельцу бота.': 'Server not connected yet. Contact the bot owner.',
  'Сервер недоступен. Попробуйте позже.': 'Server unavailable. Try again later.',

  // Additional fragments & error strings surfaced by audit
  'Включён': 'Enabled',
  'Вкл': 'On',
  'Выкл': 'Off',
  'да': 'yes',
  'нет': 'no',
  '/ месяц': '/ month',
  'месяц': 'month',
  'месяца': 'months',
  'месяцев': 'months',
  'мес.': 'mo.',
  'Покупка относится к выбранной группе.': 'Applies to the selected group.',
  'Цена рассчитана для числа участников группы.': 'Price is calculated for this group size.',
  'Покупка относится к выбранной группе. Итог — на следующем шаге.': 'Applies to the selected group. Summary on next step.',
  'Цена рассчитана для числа участников группы. Итог — на следующем шаге.': 'Calculated for group size. Summary on next step.',
  'Итог — на следующем шаге.': 'Summary on next step.',
  'На личном балансе': 'Personal balance',
  '@groupname или −100…': '@groupname or −100…',
  'половина': 'half',
  'всё': 'all',
  '🪙 ИИ Токены': '🪙 AI Tokens',
  '🎁 GTBucks и награды': '🎁 GTBucks & Rewards',
  'GTBPremium открывается в личных сообщениях бота.': 'GTBPremium opens in the bot direct chat.',
  '1) Главный экран и окно «GTBucks и награды» — кнопка': '1) Home screen & "GTBucks & Rewards" sheet — button',
  '«🎬 Смотреть рекламу · +1 GTBucks»': '"🎬 Watch Ad · +1 GTBucks"',
  '2) Раздел': '2) Section',
  '— кнопки сброса лимита и пополнения +10%;': '— window reset & +10% monthly top-up buttons;',
  '3) Экран активации': '3) Activation screen',
  '(?startapp=prem_ad_…) — 3 просмотра.': '(?startapp=prem_ad_…) — 3 views.',
  'Промо-подписка от друга уменьшает количество рекламы в 3 раза.': 'Friend promo subscription reduces ad frequency 3×.',
  '2 ⭐ — доплата за месяц размещения. Каждый показ баннера расходует один показ из общего рекламного остатка.': '2 ⭐ monthly placement fee. Each banner view uses 1 impression from your ad balance.',
  'Купите показы в /adpanel; месячная доплата их не добавляет.': 'Buy impressions in /adpanel; monthly fee does not add impressions.',
  'Осталось рекламных показов:': 'Remaining ad impressions:',
  'Укажите прямую HTTPS-ссылку на WOFF2, WOFF, TTF или OTF.': 'Enter a direct HTTPS link to WOFF2, WOFF, TTF, or OTF.',
  'Для шрифта нужна HTTPS-ссылка без логина и пароля.': 'Font URL must use HTTPS without username or password.',
  'Не удалось скачать шрифт. Проверьте ссылку.': 'Failed to download font. Check the URL.',
  'Шрифт должен быть не больше 2 МБ.': 'Font file must be 2 MB or smaller.',
  'Загрузите файл шрифта.': 'Upload a font file.',
  'Не удалось загрузить файл шрифта.': 'Failed to load font file.',
  'Не удалось загрузить шрифт.': 'Failed to load font.',
  'Выберите файл шрифта.': 'Select a font file.',
  'Не удалось прочитать шрифт. Выберите TTF, OTF, WOFF или WOFF2.': 'Could not read font. Choose TTF, OTF, WOFF, or WOFF2.',
  'Шрифт не загрузился. Проверьте файл или ссылку. Для ссылки нужна поддержка CORS на сайте шрифта.': 'Font failed to load. Check the file or URL (URL host must support CORS).',
  'Шрифт загружается через поле «Шрифт» → «Из файла».': 'Upload a font via "Font" → "From file".',
  'Файл должен быть не больше 6 МБ.': 'File must be 6 MB or smaller.',
  'Не удалось загрузить файл': 'Failed to upload file',
  'Оплата обрабатывается. Откройте редактор немного позже.': 'Payment is processing. Reopen the editor in a moment.',
  'До 12 элементов в баннере.': 'Up to 12 elements per banner.',
  'До 12 элементов.': 'Up to 12 elements.',
  'В баннере уже 12 элементов.': 'Banner already has 12 elements.',
  'Обновите исходную заявку перед решением.': 'Refresh the request before deciding.',
  'Сначала сохраните черновик.': 'Save the draft first.',
  'Стоимость — абсолютная цена генерации одного изображения; она не сравнивается с ценой текстовых токенов.': 'Cost reflects the absolute per-image generation price; not comparable to text tokens.',
  'Стоимость — абсолютная цена, а не соотношение цены и качества.': 'Cost is absolute price, not price-to-performance.',
  'Стоимость — абсолютная цена генерации одного изображения; она не сравнивается с ценой текстовых токенов. Больше $ — дороже. Качество оценивает DeepSeek по открытым источникам. Скорость — по медианным измерениям провайдеров OpenRouter: задержке первого токена и токенам в секунду. При проверке модели ИИ также проверяет эти показатели. Скорость зависит от нагрузки.': 'Cost reflects absolute per-image price (not compared to text tokens). More $ = pricier. Quality is rated by DeepSeek from public sources. Speed uses OpenRouter median provider metrics (TTFT and tokens/sec), also checked during model reviews and varies by load.',
  'Стоимость — абсолютная цена, а не соотношение цены и качества. Больше $ — дороже. Качество оценивает DeepSeek по открытым источникам. Скорость — по медианным измерениям провайдеров OpenRouter: задержке первого токена и токенам в секунду. При проверке модели ИИ также проверяет эти показатели. Скорость зависит от нагрузки.': 'Cost is absolute price, not price/quality ratio. More $ = pricier. Quality is rated by DeepSeek from public sources. Speed uses OpenRouter median provider metrics (TTFT and tokens/sec), also checked during model reviews and varies by load.',
  '0,5% бесплатно на месяц. Ещё +0,1% за каждые 100 очков активности, до 1% всего.': '0.5% free per month. +0.1% more per 100 activity points, up to 1% total.',
  'Помогай пользователю кратко и по делу.': 'Help the user concisely and to the point.',
};

const PATTERNS = [
  [/^Уровень (\d+)$/, (_, n) => `Level ${n}`],
  [/^×(\d+) прибыль$/, (_, n) => `×${n} profit`],
  [/^У ([\s\S]+)$/, (_, n) => n.trim() === 'вас' ? 'Your' : `${n}'s`],
  [/^Ваша роль:\s*([\s\S]+)$/, (_, r) => `Your role: ${trSegment(r)}`],
  [/^Карта баланса:\s*([\s\S]+)$/, (_, b) => `Balance card: ${b}`],
  [/^Заработано\s+([\s\S]+)$/, (_, v) => `Earned ${v}`],
  [/^Демонстрация:\s*([\s\S]+)$/, (_, v) => `Demo: ${trSegment(v.replace(/\+2 очка обучения/, '+2 study points'))}`],
  [/^Доступно:\s*([\s\S]+)$/, (_, v) => `Available: ${v}`],
  [/^Казна группы:\s*([\s\S]+)$/, (_, v) => `Treasury: ${v}`],
  [/^Ваш баланс:\s*([\s\S]+)$/, (_, v) => `Your balance: ${v}`],
  [/^ИИ Токены:\s*([\s\S]+)$/, (_, v) => `AI Tokens: ${v}`],
  [/^Статус Pro по токенам:\s*([\s\S]+)$/, (_, v) => `Pro Token Status: ${trSegment(v)}`],
  [/^Группа:\s*([^·\n]+?)\s*·\s*Личный:\s*([\s\S]+)$/, (_, g, u) => `Group: ${g.trim()} · Personal: ${u.trim()}`],
  [/^Группа:\s*([^\n]+)$/, (_, g) => `Group: ${g.trim()}`],
  [/^Личный баланс:\s*([^\n]+)$/, (_, u) => `Personal: ${u.trim()}`],
  [/^Баланс:\s*(\d+)\s*GTBucks\s*·\s*([\s\S]+)$/, (_, b, tail) => `Balance: ${b} GTBucks · ${trSegment(tail)}`],
  [/^(\d+)\s*GTBucks\s*·\s*([\s\S]+)$/, (_, b, tail) => `${b} GTBucks · ${trSegment(tail)}`],
  [/^Курс:\s*1\s*⚡\s*=\s*(\d+)\s*GTBucks\s*·\s*([\s\S]+)$/, (_, k, tail) => `Rate: 1 ⚡ = ${k} GTBucks · ${tr(tail)}`],
  [/^Потратьте:\s*(\d+)\s*⚡\s*→\s*получите:\s*(\d+)\s*GTBucks$/, (_, e, g) => `Spend ${e} ⚡ → get ${g} GTBucks`],
  [/^Сегодня:\s*(\d+\/\d+)\s*·\s*За час:\s*(\d+\/\d+)$/, (_, d, h) => `Today: ${d} · Per hour: ${h}`],
  [/^(\d+\/\d+)\s+сегодня$/, (_, d) => `${d} today`],
  [/^Лимит достигнут\s*·\s*подождите\s+([\s\S]+)$/, (_, t) => `Limit reached · wait ${trDuration(t)}`],
  [/^Подождите\s+(\d+)\s*сек\. перед следующей рекламой\.$/, (_, s) => `Wait ${s}s before the next ad.`],
  [/^Подождите\s+([\s\S]+)$/, (_, t) => `Wait ${trDuration(t)}`],
  [/^Через\s+([^\s(]+)\s*\((\d+\/\d+)\s+в мес\.\)$/, (_, t, m) => `In ${trDuration(t)} (${m}/mo)`],
  [/^Доступно через\s+([\s\S]+)$/, (_, t) => `Available in ${trDuration(t)}`],
  [/^Через\s+([\s\S]+)$/, (_, t) => `In ${trDuration(t)}`],
  [/^\+\$0\.007 к месячному лимиту \((\d+\/\d+) в мес\., 1\/день\)$/, (_, m) => `+$0.007 monthly cap (${m}/mo, 1/day)`],
  [/^\+\$0\.007 к месяцу за рекламу \((\d+\/\d+), 1\/день\)$/, (_, m) => `+$0.007/mo via ad (${m}, 1/day)`],
  [/^Максимум на этот месяц \((\d+\/\d+)\)$/, (_, m) => `Monthly max reached (${m})`],
  [/^(\d+)%\s*мес\s*·\s*(\d+)%\s*нед\s*·\s*(\d+)%\s*5ч\s*·\s*сброс и \+10%$/, (_, m, w, h) => `${m}% mo · ${w}% wk · ${h}% 5h · reset & +10%`],
  [/^❄️\s*Зимняя тема\s*·\s*(\d+)\s*GTBucks$/, (_, p) => `❄️ Winter Theme · ${p} GTBucks`],
  [/^Купить за (\d+)\s*GTB$/, (_, p) => `Buy for ${p} GTB`],
  [/^🏆 Выплаты \((\d+)\)$/, (_, n) => `🏆 Payouts (${n})`],
  [/^Подтверждённых выплат:\s*(\d+)\s*·\s*Участников:\s*(\d+)\s*·\s*GTBucks:\s*(\d+)$/, (_, p, u, g) => `Verified payouts: ${p} · Recipients: ${u} · GTBucks: ${g}`],
  [/^Получено наград:\s*(\d+)$/, (_, n) => `Rewards earned: ${n}`],
  [/^Участник\s+•••(\S+)$/, (_, t) => `Member •••${t}`],
  [/^🎬 Смотреть рекламу \((\d+\/\d+)\)$/, (_, p) => `🎬 Watch Ad (${p})`],
  [/^Посмотрите (\d+) рекламы \(не чаще 1 в минуту\) для активации GTBPremium на 1 месяц — или оплатите 1 ⭐ в боте\.\s*Промо-подписка от друга уменьшает количество рекламы в 3 раза\.$/, (_, r) => `Watch ${r} ads (max 1/min) to activate GTBPremium for 1 month — or pay 1 ⭐ in bot. Friend promo reduces ad frequency 3×.`],
  [/^Активна до ([^·]+)(?:·\s*([\s\S]+))?$/, (_, dt, tail) => `Active until ${dt.trim()}${tail ? ' · ' + tr(tail) : ''}`],
  [/^Оплачено до ([\s\S]+)$/, (_, dt) => `Paid until ${trDateStr(dt)}`],
  [/^DeepSeek по плану\s*·\s*([\d.,]+%)$/, (_, p) => `Plan DeepSeek · ${p}`],
  [/^Не больше одного сообщения от человека за 5 минут\. Команды, повторы и спам не учитываются\. До ([^.]+(?:\.)?)\.\s*Получено прибавок:\s*(\d+\s*\/\s*\d+)\.$/, (_, dt, b) => `Max 1 message per user per 5 min. Commands, duplicates & spam excluded. Until ${trDateStr(dt)}. Boosts: ${b}.`],
  [/^До ([^·]+)\s*·\s*Прибавок:\s*(\d+\s*\/\s*\d+)$/, (_, dt, b) => `Until ${trDateStr(dt)} · Boosts: ${b}`],
  [/^Тот же остаток ([^,]+),\s*отдельное расписание и промпт$/, (_, plan) => `Shared ${plan} balance, custom schedule & prompt`],
  [/^Следующий запуск:\s*([\s\S]+)$/, (_, dt) => `Next run: ${dt}`],
  [/^(\d+) доступных улучшений$/, (_, n) => `${n} available upgrades`],
  [/^(\d+) доступно$/, (_, n) => `${n} available`],
  [/^Розыгрыш #(\d+)$/, (_, id) => `Giveaway #${id}`],
  [/^(.+?)\s*·\s*(\d+) (?:победителей|поб\.)\s*·\s*до\s+([\s\S]+)$/, (_, prize, w, dt) => `${prize} · ${w} winners · ends ${dt}`],
  [/^(\d+) победителей\s*·\s*до\s+([\s\S]+)$/, (_, w, dt) => `${w} winners · ends ${dt}`],
  [/^В отношениях с ([\s\S]+)$/, (_, p) => `In a relationship with ${p}`],
  [/^Попыток:\s*(\d+)$/, (_, n) => `Attempts left: ${n}`],
  [/^Ожидают проверки:\s*(\d+)$/, (_, n) => `Pending verification: ${n}`],
  [/^Перетащить действие (\d+)$/, (_, n) => `Drag action ${n}`],
  [/^Текст действия (\d+)$/, (_, n) => `Action ${n} text`],
  [/^Объявление #(\d+)$/, (_, id) => `Ad #${id}`],
  [/^Баннер рекламы #(\d+)$/, (_, id) => `Ad Banner #${id}`],
  [/^Только ([^:]+): панель и капча\. Рекламные показы не списываются\.$/, (_, t) => `${t} only: Mini App & CAPTCHA. Ad impressions are not deducted.`],
  [/^Осталось рекламных показов:\s*(\S+)\.\s*Один показ баннера = один рекламный показ\.([\s\S]*)$/, (_, n, tail) => `Remaining ad impressions: ${n}. 1 banner view = 1 impression.${tail && tail.includes('adpanel') ? ' Buy impressions in /adpanel; monthly fee does not add any.' : ''}`],
  [/^Показано:\s*(\d+)\s*из\s*(\d+)$/, (_, a, b) => `Showing ${a} of ${b}`],
  [/^(\d+)\s+д\s*·\s*([\d:]+)$/, (_, d, t) => `${d} d · ${t}`],
  [/^([^:]+):\s*(\d+)\s*из\s*5$/, (_, l, v) => `${tr(l)}: ${v} / 5`],
  [/^Задержка:\s*([\d.]+)\s*с\.\s*(?:Генерация:\s*(\d+)\s*токенов\/с\.)?$/, (_, lat, thr) => `Latency: ${lat} s.${thr ? ` Speed: ${thr} tok/s.` : ''}`],
  [/^Генерация:\s*(\d+)\s*токенов\/с\.$/, (_, thr) => `Speed: ${thr} tok/s.`],
  [/^Источники:\s*([\s\S]+)$/, (_, u) => `Sources: ${u}`],
  [/^Этап:\s*([\s\S]+)$/, (_, s) => `Stage: ${tr(s)}`],
  [/^Проверка завершена\. Качество:\s*([\d.]+)\/5\.(?:\s*Скорость:\s*([\d.]+)\/5\.)?$/, (_, q, sp) => `Review complete. Quality: ${q}/5.${sp ? ` Speed: ${sp}/5.` : ''}`],
  [/^([^\s·]+)\s*·\s*иконка применяется ко всем моделям этой компании в каталоге\.$/, (_, c) => `${c} · icon applies to all models of this provider.`],
  [/^от\s+([\s\S]+)$/, (_, p) => `from ${p}`],
  [/^Выгода\s+(\d+%)$/, (_, p) => `Save ${p}`],
  [/^(\d+)\s+месяц(?:а|ев)?$/, (_, m) => `${m} month${Number(m) === 1 ? '' : 's'}`],
  [/^(\d+)\s*мес\.$/, (_, m) => `${m} mo.`],
  [/^([\s\S]+?)\s*⚡\s*\/\s*месяц$/, (_, p) => `${p.trim()} ⚡ / month`],
  [/^([\s\S]+?)\s*·\s*эта группа$/, (_, g) => `${g} · this group`],
  [/^(?:В казне|На личном балансе)\s+недостаточно средств\.$/, (s) => s.startsWith('В казне') ? 'Insufficient funds in group treasury.' : 'Insufficient personal balance.'],
  [/^История\s*·\s*([\s\S]+)$/, (_, a) => `History · ${a}`],
  [/^Сервер не ответил вовремя \(([^)]+)\)\. Если в вашем регионе ограничивают доступ к зарубежным серверам — включите VPN и попробуйте снова\.$/, (_, ep) => `Server timed out (${ep}). If foreign servers are restricted in your region, enable VPN and try again.`],
  [/^Нет связи с сервером \(([^)]+)\)\. Проверьте интернет или включите VPN и попробуйте снова\.$/, (_, ep) => `Cannot reach server (${ep}). Check your connection or try VPN.`],
  [/^Следующая попытка через\s+([\s\S]+)$/, (_, t) => `Next attempt in ${trDuration(t)}`],
  [/^Слишком много запросов\. Временная блокировка на (\d+) сек\.$/, (_, s) => `Too many requests. Temporarily blocked for ${s}s.`],
  [/^Лимит 2 GTBucks в час\. Подождите (\d+) мин\.$/, (_, m) => `Hourly limit 2 GTBucks reached. Wait ${m} min.`],
  [/^Максимум 1 реклама в минуту\. Подождите (\d+) сек\.$/, (_, s) => `Max 1 ad per minute. Wait ${s}s.`],
  [/^(\d+\/\d+)\s*в мес\.$/, (_, m) => `${m}/mo`],
  [/^GolkaAI Free \(\$0\.07\/мес\)$/, () => 'GolkaAI Free ($0.07/mo)'],
  [/^💎 Выдача GTBPremium \(3 дн\.\): ([\s\S]+) за (\d+) GTBucks$/, (_, u, g) => `💎 Issued GTBPremium (3d): ${u} for ${g} GTBucks`],
  [/^❄️ Открыта Зимняя тема: ([\s\S]+) за (\d+) GTBucks$/, (_, u, g) => `❄️ Unlocked Winter Theme: ${u} for ${g} GTBucks`],
  [/^✅ Выплата подтверждена: ([\s\S]+)$/, (_, tail) => `✅ Payout verified: ${tail}`],
];

function trDateStr(s) {
  const months = [
    [/янв\.?/gi, 'Jan'], [/февр?\.?/gi, 'Feb'], [/мар\.?/gi, 'Mar'],
    [/апр\.?/gi, 'Apr'], [/мая|май/gi, 'May'], [/июн\.?/gi, 'Jun'],
    [/июл\.?/gi, 'Jul'], [/авг\.?/gi, 'Aug'], [/сент?\.?/gi, 'Sep'],
    [/окт\.?/gi, 'Oct'], [/нояб?\.?/gi, 'Nov'], [/дек\.?/gi, 'Dec'],
  ];
  let out = String(s || '').trim();
  for (const [re, m] of months) out = out.replace(re, m);
  return out;
}

function trDuration(s) {
  return String(s)
    .replace(/(\d+)\s*ч\b/g, '$1h')
    .replace(/(\d+)\s*м(?![А-Яа-яЁё])/g, '$1m')
    .replace(/(\d+)\s*с(?![А-Яа-яЁё])/g, '$1s')
    .replace(/(\d+)\s*дн\.?/g, '$1d')
    .replace(/(\d+)\s*мин\.?/g, '$1m')
    .replace(/(\d+)\s*сек\.?/g, '$1s');
}

function trSegment(text) {
  const s = String(text ?? '').trim();
  if (!s || !/[А-Яа-яЁё]/.test(s)) return text;
  if (Object.hasOwn(EXACT, s)) return EXACT[s];
  for (const [re, rep] of PATTERNS) {
    const m = s.match(re);
    if (m) return rep(...m);
  }
  return s
    .replace(/GolkaAI Free \(\$0\.07\/мес\)/g, 'GolkaAI Free ($0.07/mo)')
    .replace(/·?\s*реклама,\s*3д Premium/g, 'ads, 3d Premium')
    .replace(/(\d+) Т\b/g, '$1 T')
    .replace(/(\d+(?:[.,]\d+)?) МТ\b/g, '$1 MT')
    .replace(/^Доступно через$/g, 'Available in')
    .replace(/^Через$/g, 'In')
    .replace(/^В отношениях с$/g, 'In a relationship with')
    .replace(/^Заработано$/g, 'Earned')
    .replace(/^История ·$/g, 'History ·')
    .replace(/^Задержка:$/g, 'Latency:')
    .replace(/^Генерация:$/g, 'Speed:')
    .replace(/^токенов\/с\.$/g, 'tok/s.')
    .replace(/^с\.$/g, 's.');
}

function tr(text) {
  const raw = String(text ?? '');
  if (!/[А-Яа-яЁё]/.test(raw)) return raw;
  const lead = raw.match(/^\s*/)[0];
  const trail = raw.match(/\s*$/)[0];
  const core = raw.slice(lead.length, raw.length - trail.length);
  if (!core) return raw;

  if (Object.hasOwn(EXACT, core)) return lead + EXACT[core] + trail;
  for (const [re, rep] of PATTERNS) {
    const m = core.match(re);
    if (m) return lead + rep(...m) + trail;
  }

  if (core.includes('\n')) {
    return lead + core.split('\n').map(line => tr(line)).join('\n') + trail;
  }
  if (core.includes(' · ')) {
    const parts = core.split(' · ').map(p => trSegment(p));
    return lead + parts.join(' · ') + trail;
  }
  return lead + trSegment(core) + trail;
}

function isEn() {
  return currentBotLang !== 'ru';
}

function getLang() {
  return currentBotLang;
}

function getUiLang() {
  return isEn() ? 'en' : 'ru';
}

function locale() {
  return isEn() ? 'en-US' : 'ru-RU';
}

function shouldSkipElement(el) {
  if (!el || el.nodeType !== 1) return false;
  let cur = el;
  while (cur && cur.nodeType === 1) {
    const tag = cur.tagName;
    if (
      tag === 'SCRIPT' ||
      tag === 'STYLE' ||
      tag === 'TEXTAREA' ||
      tag === 'PRE' ||
      cur.isContentEditable ||
      cur.hasAttribute('data-no-i18n') ||
      cur.classList?.contains('group-title') ||
      cur.classList?.contains('text-content')
    ) {
      return true;
    }
    if (tag === 'CODE' && !cur.closest('.banner-md-hints')) {
      return true;
    }
    cur = cur.parentElement;
  }
  return false;
}

function translateTextNode(node, en) {
  if (!node || node.nodeType !== 3) return;
  if (shouldSkipElement(node.parentElement)) return;
  const cur = node.nodeValue || '';
  if (en) {
    if (/[А-Яа-яЁё]/.test(cur)) {
      node._gOrig = cur;
      const next = tr(cur);
      if (next !== cur) {
        node._gTrans = next;
        node.nodeValue = next;
      }
    }
  } else if (node._gOrig !== undefined && node.nodeValue === node._gTrans) {
    node.nodeValue = node._gOrig;
  }
}

const ATTRS = ['placeholder', 'aria-label', 'title'];

function translateAttributes(el, en) {
  if (!el || el.nodeType !== 1 || shouldSkipElement(el)) return;
  if (!el._gOrigAttrs) el._gOrigAttrs = {};
  for (const attr of ATTRS) {
    if (!el.hasAttribute(attr)) continue;
    const val = el.getAttribute(attr);
    if (en) {
      if (val && /[А-Яа-яЁё]/.test(val)) {
        el._gOrigAttrs[attr] = val;
        const next = tr(val);
        if (next !== val) el.setAttribute(attr, next);
      }
    } else if (Object.hasOwn(el._gOrigAttrs, attr)) {
      el.setAttribute(attr, el._gOrigAttrs[attr]);
    }
  }
}

function translateTree(root = document.body) {
  if (!root || !document) return;
  const en = isEn();
  const prev = internalMutation;
  internalMutation = true;
  try {
    if (typeof document !== 'undefined') {
      if (titleOriginal === null && document.title) titleOriginal = document.title;
      if (en && titleOriginal) {
        const nextTitle = tr(titleOriginal);
        if (document.title !== nextTitle) document.title = nextTitle;
      } else if (!en && titleOriginal && document.title !== titleOriginal) {
        document.title = titleOriginal;
      }
    }
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = root;
    while (n) {
      if (n.nodeType === 3) {
        translateTextNode(n, en);
      } else if (n.nodeType === 1) {
        translateAttributes(n, en);
      }
      n = walker.nextNode();
    }
  } finally {
    internalMutation = prev;
  }
}

function ensureObserver() {
  if (observing || typeof MutationObserver === 'undefined' || !document?.documentElement) return;
  observing = true;
  const obs = new MutationObserver(mutations => {
    if (internalMutation || !isEn()) return;
    internalMutation = true;
    try {
      for (const m of mutations) {
        if (m.type === 'characterData') {
          translateTextNode(m.target, true);
        } else if (m.type === 'attributes') {
          translateAttributes(m.target, true);
        } else if (m.type === 'childList') {
          for (const added of m.addedNodes) {
            if (added.nodeType === 3) translateTextNode(added, true);
            else if (added.nodeType === 1) translateTree(added);
          }
        }
      }
    } finally {
      internalMutation = false;
    }
  });
  obs.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ATTRS,
  });
}

window.applyGolkaLang = function applyGolkaLang(lang, opts = {}) {
  const next = normalizeBotLang(lang) || 'ru';
  const prevUi = getUiLang();
  currentBotLang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = getUiLang();
  }
  const changedUi = prevUi !== getUiLang();
  if (typeof document !== 'undefined' && document.body) {
    translateTree(document.body);
  }
  if ((opts.rerender || changedUi) && typeof window.render === 'function' && window.state?.data) {
    try { window.render(); } catch {}
  }
  return currentBotLang;
};

if (origConfirm) {
  window.confirm = msg => origConfirm(isEn() ? tr(String(msg || '')) : msg);
}

window.GolkaI18n = {
  getLang,
  getUiLang,
  isEn,
  locale,
  tr,
  translateTree,
  setLang: (lang, opts) => window.applyGolkaLang(lang, opts),
};

if (typeof document !== 'undefined') {
  document.documentElement.lang = getUiLang();
  const boot = () => {
    ensureObserver();
    if (isEn() && document.body) translateTree(document.body);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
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
async function openCatalog(mode='chat',taskId=null){if(aiHidden())return;catalogMode=mode;catalogTaskId=taskId;if(mode==='image')catalogFilters.section='image';if(mode==='task')catalogFilters.section='chat';const session=++catalogSession,group=state.group;clearInterval(catalogTimer);sheet('Каталог моделей','<div class="loading"><div class="loader"></div></div>');try{const cat=state.demo?{owner:false,locked:true,opens_at:1794438000,server_now:Date.now()/1000,models:[],recommended_picks:[],recommended_models:[]}:await request('/catalog');if(session!==catalogSession||group!==state.group||!document.getElementById('dialog').open||!['Каталог моделей','Model Catalog'].includes(document.getElementById('dialog-title').textContent))return;state.data.ai.catalog=cat;paintCatalog(cat,mode,taskId,session)}catch(error){if(session===catalogSession)document.getElementById('dialog-body').innerHTML=`<p class="commerce-error">${esc(error.message)}</p>`}}
function paintCatalog(cat,mode,taskId,session){catalogMode=mode;catalogTaskId=taskId;const body=document.getElementById('dialog-body');if(cat.locked){body.innerHTML=`<div class="catalog-launch"><span class="catalog-symbol">${icon('ai')}</span><h3>Скоро больше моделей</h3><p class="caption">Каталог откроется 12 ноября 2026<br>в 00:00 по Варшаве</p><div id="catalog-countdown" class="catalog-countdown" role="timer"></div><p class="caption">Пока доступны DeepSeek Flash и Pro.</p></div>`;const start=performance.now();function tick(){if(session!==catalogSession||!document.getElementById('catalog-countdown')||!document.getElementById('dialog').open){clearInterval(catalogTimer);return}let left=Math.max(0,Math.ceil(cat.opens_at-cat.server_now-(performance.now()-start)/1000));const d=Math.floor(left/86400),h=Math.floor(left%86400/3600),m=Math.floor(left%3600/60),s=left%60;document.getElementById('catalog-countdown').textContent=`${d} д · ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;if(!left){clearInterval(catalogTimer);if(!state.demo)openCatalog(mode,taskId)}}tick();catalogTimer=setInterval(tick,1000);return}
 const companies=[...new Set(cat.models.map(m=>m.company).filter(Boolean))].sort((a,b)=>catalogCompany(a).localeCompare(catalogCompany(b),window.GolkaI18n?.locale?.()||'ru'));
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
/* GTBucks, AdsGram Rewarded (block 63980), GolkaAI Free ad reset/topup, Friend 3-ad Promo, & Winter Theme */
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
  const en = !!window.GolkaI18n?.isEn?.();
  if (!sec) return en ? 'Available now' : 'Доступно сейчас';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h ? h + (en ? 'h' : 'ч') : '', m ? m + (en ? 'm' : 'м') : '', (!h && !m) || s ? s + (en ? 's' : 'с') : ''].filter(Boolean).join(' ');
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
  if (me.language) {
    window.golkaRewards.language = me.language;
    window.applyGolkaLang?.(me.language);
  }
};

async function fetchRewardsSnapshot(promoToken = '') {
  if (state.demo) {
    const unlocked = [...window.golkaRewards.theme.unlocked];
    const snap = {
      block_id: '63980',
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
      language: window.GolkaI18n?.getLang?.() || 'ru',
      languages: { ru: 'Русский', en: 'English', uk: 'Українська', es: 'Español' },
    };
    window.golkaRewards.dmSettings = dm;
    return dm;
  }
  const dm = await request('/dm-settings');
  window.golkaRewards.dmSettings = dm;
  if (typeof dm?.gtbucks === 'number') window.golkaRewards.gtbucks = dm.gtbucks;
  if (dm?.theme) window.applyGolkaTheme(dm.theme);
  if (dm?.language) window.applyGolkaLang?.(dm.language);
  return dm;
}

async function runDmSettingsAction(payload) {
  if (state.demo) {
    const dm = window.golkaRewards.dmSettings || await fetchDmSettings();
    if (payload.action === 'dm_ai_field') dm.dm_ai[payload.field] = payload.value;
    else if (payload.action === 'reminders') dm.reminders.enabled = !!payload.enabled;
    else if (payload.action === 'force_adult_consent') dm.gtb_premium.force_adult_consent = !!payload.enabled;
    else if (payload.action === 'ad_consent') dm.ad_consent = true;
    else if (payload.action === 'language') dm.language = payload.value;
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
  if (dm?.language) window.applyGolkaLang?.(dm.language);
  return dm;
}

function fmtProofDate(ts) {
  try {
    return new Date(Number(ts || 0) * 1000).toLocaleString(window.GolkaI18n?.locale?.() || 'ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function renderAdPlacementsCard() {
  return `
    <div class="ad-placement-box">
      <strong>Места показа рекламы (AdsGram Rewarded · #63980)</strong>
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
    const controller = sdk.init({ blockId: String(intent.block_id || '63980') });
    const dlg = document.getElementById('dialog');
    const lagDlg = document.getElementById('tg-lag-prompt');
    const dlgBody = document.getElementById('dialog-body');
    const reopenDialog = !!(dlg?.open && !dlg.classList.contains('is-closing'));
    const savedScroll = dlgBody ? dlgBody.scrollTop : 0;
    window._golkaAdShowing = true;
    if (lagDlg?.open) {
      try {
        if (typeof closeLagPrompt === 'function') closeLagPrompt();
        else lagDlg.close();
      } catch {}
    }
    if (reopenDialog) {
      window._golkaSuspendingDialog = true;
      dlg.classList.remove('is-closing');
      document.body.classList.remove('sheet-open');
      try { dlg.close(); } catch {}
    }
    try {
      await controller.show();
    } finally {
      window._golkaAdShowing = false;
      if (reopenDialog) {
        try {
          dlg.classList.remove('is-closing');
          if (!dlg.open) dlg.showModal();
          document.body.classList.add('sheet-open');
          if (typeof syncSheetViewport === 'function') syncSheetViewport();
          if (dlgBody) dlgBody.scrollTop = savedScroll;
        } catch {}
        setTimeout(() => { window._golkaSuspendingDialog = false; }, 0);
      }
    }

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
        <span class="gtb-pill">GTBucks · Блок 63980</span>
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
        <div class="row-body"><strong>Согласие на показ рекламы</strong><small>${dm.ad_consent ? 'Подтверждено в боте и приложении' : 'Добровольно · не требуется для работы бота'}</small></div>
        ${dm.ad_consent ? '<span class="proof-verified">✓ Активно</span>' : '<button type="button" class="btn secondary" data-dm-action="ad_consent">Подтвердить</button>'}
      </div>
    </div>

    <div class="tg-section-title">Интерфейс приложения</div>
    <div class="card tg-group">
      <div class="row">
        <div class="row-body"><strong>Язык бота и приложения</strong><small>Синхронизируется с языком в боте</small></div>
        <select data-dm-lang aria-label="Язык" style="width:auto;flex:0 0 auto;min-width:118px;max-width:46%;min-height:36px;padding:6px 10px">
          ${Object.entries(dm?.languages || { ru: 'Русский', en: 'English', uk: 'Українська', es: 'Español' }).map(([code, name]) =>
            `<option value="${escR(code)}" ${(dm?.language || window.GolkaI18n?.getLang?.() || 'ru') === code ? 'selected' : ''}>${escR(name)}</option>`
          ).join('')}
        </select>
      </div>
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
        <span class="gtb-pill">🎬 AdsGram Rewarded · #63980</span>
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
      if (!document.getElementById('dialog')?.open && !window._golkaSuspendingDialog) {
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
    if ((!document.getElementById('dialog')?.open && !window._golkaSuspendingDialog) || !p || p.cooldown_left <= 0) {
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

  document.addEventListener('change', async e => {
  const langSel = e.target.closest('[data-dm-lang]');
  if (!langSel || langSel.disabled) return;
  const val = langSel.value;
  langSel.disabled = true;
  try {
    const dm = await runDmSettingsAction({ action: 'language', value: val });
    window.applyGolkaLang?.(dm?.language || val, { rerender: true });
    if (document.getElementById('dialog')?.open) {
      document.getElementById('dialog-body').innerHTML = renderDmSettingsHtml(dm);
    }
    toast('Язык обновлён');
  } catch (err) {
    toast(err.message);
  } finally {
    if (langSel.isConnected) langSel.disabled = false;
  }
});
})();
