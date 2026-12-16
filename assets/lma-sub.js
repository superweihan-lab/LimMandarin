/* ==========================================================
   LMA 子页面共享脚本
   - 中英切换（localStorage: lma_lang），兼容全站
   - 手机菜单、Logo 回退
   - A− / A+ 字号（localStorage: lma_font_scale）
   - 点击放大：图片 / 文字卡片
   - 笔记页：Chapter Tab、纯英文复习开关（localStorage: lma_notes_en_only）、Flashcard、答案显示
   ========================================================== */
(function () {
  'use strict';

  /* ---------- 基础 ---------- */
  window.handleImgFallback = function (img) {
    var base = img.getAttribute('data-img-base');
    if (!base) { img.onerror = null; return; }
    var exts = ['.png', '.jpg', '.jpeg', '.webp', '.PNG', '.JPG'];
    var tried = parseInt(img.getAttribute('data-fallback-idx') || '0', 10);
    while (tried < exts.length) {
      var candidate = base + exts[tried++];
      if (img.getAttribute('src') !== candidate) {
        img.setAttribute('data-fallback-idx', String(tried));
        img.src = candidate;
        return;
      }
    }
    img.onerror = null;
  };

  window.toggleMobileMenu = function () {
    var menu = document.getElementById('mobile-dropdown-menu');
    if (menu) menu.classList.toggle('open');
  };

  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------- 中英切换 ---------- */
  window.currentLang = 'zh';
  var captured = false;
  function capture() {
    if (captured) return;
    captured = true;
    document.querySelectorAll('[data-en]').forEach(function (el) {
      el.setAttribute('data-zh', el.textContent);
    });
    document.querySelectorAll('[data-en-aria]').forEach(function (el) {
      el.setAttribute('data-zh-aria', el.getAttribute('aria-label') || '');
    });
  }

  window.applyLanguage = function (lang) {
    capture();
    window.currentLang = lang;
    var html = document.documentElement;
    html.lang = lang === 'en' ? 'en' : 'zh-CN';
    var t = html.getAttribute(lang === 'en' ? 'data-title-en' : 'data-title-zh');
    if (t) document.title = t;
    document.querySelectorAll('[data-en]').forEach(function (el) {
      el.textContent = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-zh');
    });
    document.querySelectorAll('[data-en-aria]').forEach(function (el) {
      el.setAttribute('aria-label', lang === 'en' ? el.getAttribute('data-en-aria') : el.getAttribute('data-zh-aria'));
    });
    var lbl = document.getElementById('lang-toggle-label');
    if (lbl) lbl.textContent = lang === 'en' ? '中文' : 'EN';
    store('lma_lang', lang);
    syncEnOnly();
  };
  window.toggleLanguage = function () {
    window.applyLanguage(window.currentLang === 'zh' ? 'en' : 'zh');
  };

  /* ---------- 纯英文复习（笔记页） ---------- */
  function enOnlyActive() {
    return window.currentLang === 'en' || read('lma_notes_en_only') === '1';
  }
  function syncEnOnly() {
    var on = enOnlyActive();
    document.body.classList.toggle('en-only', on);
    document.querySelectorAll('.mode-btn').forEach(function (b) {
      var mode = b.getAttribute('data-mode');
      var active = (mode === 'en' && on) || (mode === 'bi' && !on);
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active ? 'true' : 'false');
      b.disabled = (window.currentLang === 'en' && mode === 'bi');
    });
  }
  function setMode(mode) {
    store('lma_notes_en_only', mode === 'en' ? '1' : '0');
    syncEnOnly();
  }

  /* ---------- 字号 A− / A+ ---------- */
  var SCALES = [0.9, 1, 1.12, 1.25, 1.4];
  function getScaleIdx() {
    var s = parseFloat(read('lma_font_scale') || '1');
    var idx = SCALES.indexOf(s);
    return idx < 0 ? 1 : idx;
  }
  function applyScale(idx) {
    idx = Math.max(0, Math.min(SCALES.length - 1, idx));
    document.documentElement.style.setProperty('--fs', String(SCALES[idx]));
    store('lma_font_scale', String(SCALES[idx]));
    var dn = document.getElementById('fs-down'), up = document.getElementById('fs-up');
    if (dn) dn.disabled = idx === 0;
    if (up) up.disabled = idx === SCALES.length - 1;
    var pct = document.getElementById('fs-pct');
    if (pct) pct.textContent = Math.round(SCALES[idx] * 100) + '%';
  }

  /* ---------- 点击放大 ---------- */
  var lb, lbBody;
  function ensureLightbox() {
    if (lb) return;
    lb = document.createElement('div');
    lb.className = 'lma-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = '<button class="lb-close" aria-label="关闭 Close"><i class="fas fa-xmark"></i></button><div class="lb-body"></div><div class="lb-hint"></div>';
    document.body.appendChild(lb);
    lbBody = lb.querySelector('.lb-body');
    lb.addEventListener('click', function (e) {
      if (e.target === lb || e.target.closest('.lb-close') || e.target.classList.contains('lb-img')) closeLightbox();
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLightbox(); });
  }
  function openLightbox(node, isImg) {
    ensureLightbox();
    lbBody.innerHTML = '';
    lbBody.className = 'lb-body ' + (isImg ? 'is-img' : 'is-text');
    lbBody.appendChild(node);
    lb.querySelector('.lb-hint').textContent = window.currentLang === 'en' ? 'Tap anywhere or press Esc to close' : '点击空白处或按 Esc 关闭';
    lb.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    if (!lb || !lb.classList.contains('open')) return;
    lb.classList.remove('open');
    document.body.style.overflow = '';
    lbBody.innerHTML = '';
  }

  function initZoom() {
    document.addEventListener('click', function (e) {
      var img = e.target.closest('img.zoomable');
      if (img) {
        e.preventDefault();
        var big = document.createElement('img');
        big.src = img.getAttribute('data-full') || img.currentSrc || img.src;
        big.alt = img.alt || '';
        big.className = 'lb-img';
        var wrap = document.createElement('figure');
        wrap.appendChild(big);
        var cap = img.closest('figure') && img.closest('figure').querySelector('figcaption');
        if (cap) { var c = cap.cloneNode(true); c.className = 'lb-cap'; wrap.appendChild(c); }
        openLightbox(wrap, true);
        return;
      }
      var svgBox = e.target.closest('.zoom-svg');
      if (svgBox && !e.target.closest('.lma-lightbox')) {
        var svg = svgBox.querySelector('svg');
        if (svg) { var cl = svg.cloneNode(true); cl.classList.add('lb-svg'); openLightbox(cl, true); }
        return;
      }
      var btn = e.target.closest('.zoom-text-btn');
      if (btn) {
        e.preventDefault(); e.stopPropagation();
        var src = btn.closest('.zoom-text');
        if (!src) return;
        var clone = src.cloneNode(true);
        clone.querySelectorAll('.zoom-text-btn').forEach(function (b) { b.remove(); });
        clone.classList.add('lb-text');
        openLightbox(clone, false);
      }
    });
  }

  /* ---------- 笔记页交互 ---------- */
  function initNotes() {
    var tabs = document.querySelectorAll('.ch-tab');
    if (tabs.length) {
      var activate = function (id, push) {
        var found = false;
        tabs.forEach(function (t) {
          var on = t.getAttribute('data-target') === id;
          if (on) found = true;
          t.classList.toggle('active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (!found) return false;
        document.querySelectorAll('.ch-panel').forEach(function (p) { p.hidden = p.id !== id; });
        if (push) { try { history.replaceState(null, '', '#' + id); } catch (e) {} }
        return true;
      };
      tabs.forEach(function (t) {
        t.addEventListener('click', function () {
          activate(t.getAttribute('data-target'), true);
          var bar = document.querySelector('.ch-tabs-wrap');
          if (bar) {
            var y = bar.getBoundingClientRect().top + window.scrollY - 70;
            if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'smooth' });
          }
        });
      });
      var hash = (location.hash || '').replace('#', '');
      var target = hash.split('-s')[0];
      if (!target || !activate(target, false)) activate(tabs[0].getAttribute('data-target'), false);
      if (hash && hash.indexOf('-s') > 0) {
        var sec = document.getElementById(hash);
        if (sec && sec.tagName === 'DETAILS') { sec.open = true; setTimeout(function () { sec.scrollIntoView({ behavior: 'smooth' }); }, 120); }
      }
    }

    document.querySelectorAll('.mode-btn').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });

    document.addEventListener('click', function (e) {
      var fc = e.target.closest('.flashcard');
      if (fc) { fc.classList.toggle('flipped'); fc.setAttribute('aria-pressed', fc.classList.contains('flipped') ? 'true' : 'false'); return; }
      var rv = e.target.closest('.reveal-btn');
      if (rv) {
        var box = rv.closest('.quiz-item');
        if (box) { box.classList.toggle('revealed'); }
      }
      var ex = e.target.closest('.expand-all-btn');
      if (ex) {
        var panel = ex.closest('.ch-panel');
        if (!panel) return;
        var ds = panel.querySelectorAll('details.sec-card');
        var anyClosed = Array.prototype.some.call(ds, function (d) { return !d.open; });
        ds.forEach(function (d) { d.open = anyClosed; });
      }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('flashcard')) {
        e.preventDefault(); e.target.click();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyScale(getScaleIdx());
    var dn = document.getElementById('fs-down'), up = document.getElementById('fs-up');
    if (dn) dn.addEventListener('click', function () { applyScale(getScaleIdx() - 1); });
    if (up) up.addEventListener('click', function () { applyScale(getScaleIdx() + 1); });
    initZoom();
    initNotes();
    if (read('lma_lang') === 'en') window.applyLanguage('en'); else syncEnOnly();
  });
})();
