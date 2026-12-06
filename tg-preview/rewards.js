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
