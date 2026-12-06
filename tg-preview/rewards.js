/* GTBucks, AdsGram Rewarded (block 63941), GolkaAI Free ad reset/topup, Friend 3-ad Promo, & Winter Theme */
(() => {
'use strict';

window.golkaRewards = {
  snapshot: null,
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
    const color = active === 'winter' ? '#06101f' : '#000000';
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
    <div class="gtb-hero-card">
      <div class="gtb-hero-top">
        <span class="gtb-pill">GTBucks</span>
        <span class="caption">${escR(capsLine)}</span>
      </div>
      <div class="gtb-balance">${escR(g.balance ?? 0)} <span>GTBucks</span></div>
      <button type="button" class="btn primary wide" data-reward-watch="gtbucks" ${g.can_watch ? '' : 'disabled'}>
        🎬 Смотреть рекламу · +1 GTBucks
      </button>
    </div>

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

    <div class="tg-section-title">GolkaAI Free ($0.07/мес)</div>
    <div class="card${focus === 'free_ai' ? ' is-highlighted' : ''}">
      <div class="ai-windows" style="margin-top:0">
        <div class="ai-win"><strong>${escR(fr.month_percent ?? 100)}%</strong><small>месяц</small></div>
        <div class="ai-win"><strong>${escR(fr.week_percent ?? 100)}%</strong><small>неделя</small></div>
        <div class="ai-win"><strong>${escR(fr.window_percent ?? 100)}%</strong><small>5 часов</small></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
        <button type="button" class="btn secondary wide" data-reward-watch="free_reset" ${fr.can_reset ? '' : 'disabled'}>
          🔄 Сбросить лимит (5ч / нед.) за рекламу
        </button>
        <small class="caption">${escR(resetHint)}</small>
        <button type="button" class="btn secondary wide" data-reward-watch="free_topup" ${fr.can_topup ? '' : 'disabled'}>
          ➕ +10% к месячному лимиту за рекламу
        </button>
        <small class="caption">${escR(topupHint)}</small>
      </div>
    </div>
    ${!state.groups?.length ? `<div style="margin-top:12px"><button type="button" class="btn secondary wide" data-action="connect-bot">Подключить группу в боте</button></div>` : ''}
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
  if (s === 'free_ad') {
    setTimeout(() => window.openRewardsSheet('free_ai'), 60);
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
      } else {
        const snap = await fetchRewardsSnapshot();
        if (document.getElementById('dialog')?.open) {
          document.getElementById('dialog-body').innerHTML = renderRewardsHtml(snap, purpose.startsWith('free_') ? 'free_ai' : '');
        }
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
})();
