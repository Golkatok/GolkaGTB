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
  'Места показа рекламы (AdsGram Rewarded · #63961)': 'Ad Placements (AdsGram Rewarded · #63961)',
  'Реклама запускается только по нажатию кнопки пользователем.': 'Ads are only shown when explicitly triggered by a user button tap.',
  'GTBucks · Блок 63961': 'GTBucks · Block 63961',
  '🎬 AdsGram Rewarded · #63961': '🎬 AdsGram Rewarded · #63961',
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
