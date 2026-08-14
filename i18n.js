/**
 * i18n.js — نظام الترجمة بـ i18next
 * احترافي، سريع، بدون API، بدون سيرفر
 */

(async () => {
  // ── Load i18next from CDN
  await new Promise((resolve, reject) => {
    if (window.i18next) return resolve();
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/i18next@23.11.5/i18next.min.js';
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });

  // ── Detect current page lang
  const savedLang = localStorage.getItem('elhuda_lang') || 'ar';

  // ── Load translation file
  async function loadTranslation(lang) {
    if (lang === 'ar') return {};
    try {
      const res = await fetch(`translations/${lang}/translation.json?v=2`);
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch(e) {
      console.warn(`i18n: could not load ${lang}`, e);
      return {};
    }
  }

  const resources = { ar: { translation: {} } };

  // Pre-load saved lang
  if (savedLang !== 'ar') {
    resources[savedLang] = { translation: await loadTranslation(savedLang) };
  }

  // ── Init i18next
  await i18next.init({
    lng: savedLang,
    fallbackLng: 'ar',
    resources,
    interpolation: { escapeValue: false }
  });

  // ── Apply translations to DOM
  function applyLang(lang) {
    const isRTL = lang === 'ar';
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.body.setAttribute('data-lang', lang);

    // Translate all [data-i18n] elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const translated = i18next.t(key);
      // Only apply if translation exists (not equal to key = missing)
      if (translated && translated !== key) {
        el.innerHTML = translated;
      }
    });

    // Translate placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      const t = i18next.t(key);
      if (t && t !== key) el.setAttribute('placeholder', t);
    });

    // Update selects
    document.querySelectorAll('#langSelect').forEach(s => s.value = lang);
    localStorage.setItem('elhuda_lang', lang);
    document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  }

  // ── Switch language
  window.switchLang = async (lang) => {
    // Load translation if not already loaded
    if (lang !== 'ar' && !i18next.hasResourceBundle(lang, 'translation')) {
      showLoader(true, lang);
      const data = await loadTranslation(lang);
      i18next.addResourceBundle(lang, 'translation', data, true, true);
    }

    await i18next.changeLanguage(lang);
    applyLang(lang);
    showLoader(false);
  };

  // ── Loader
  function showLoader(show, lang) {
    let el = document.getElementById('_i18n_loader');
    if (!el && show) {
      el = document.createElement('div');
      el.id = '_i18n_loader';
      el.style.cssText = 'position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:rgba(8,22,15,.96);border:1px solid #b8860b;border-radius:12px;padding:10px 20px;z-index:9999;font-size:.85rem;color:#e8d5a3;box-shadow:0 6px 24px rgba(0,0,0,.5);backdrop-filter:blur(10px);font-family:Tajawal,sans-serif;transition:opacity .3s;';
      document.body.appendChild(el);
    }
    if (!el) return;
    if (show) {
      const f = {fr:'🇫🇷',en:'🇬🇧'}[lang]||'🌐';
      el.style.opacity = '1';
      el.textContent = `${f} جارٍ التحميل…`;
    } else {
      el.style.opacity = '0';
      setTimeout(() => el?.remove(), 300);
    }
  }

  // ── Hook langSelect
  document.querySelectorAll('#langSelect').forEach(s => {
    s.addEventListener('change', () => window.switchLang(s.value));
  });

  // ── Apply on load
  if (savedLang !== 'ar') {
    applyLang(savedLang);
  }

  // ── Re-apply after dynamic content renders
  document.addEventListener('langchange', () => {
    const lang = localStorage.getItem('elhuda_lang') || 'ar';
    if (lang !== 'ar') setTimeout(() => applyLang(lang), 100);
  });

})();
