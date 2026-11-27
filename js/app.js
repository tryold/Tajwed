/*
 * المنطق المشترك — الترويسة والتنقّل، مفتاح الوضع،
 * والدوال المساعدة المستخدمة في جميع الصفحات.
 */
(function (global) {
  'use strict';

  var S = global.TajweedData ? global.TajweedData.strings : {};

  /* ----- أدوات DOM ----- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') { node.className = attrs[k]; }
        else if (k === 'text') { node.textContent = attrs[k]; }
        else if (k === 'html') { node.innerHTML = attrs[k]; }
        else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') { node.addEventListener(k.slice(2), attrs[k]); }
        else if (attrs[k] !== null && attrs[k] !== undefined) { node.setAttribute(k, attrs[k]); }
      });
    }
    (children || []).forEach(function (c) {
      if (c === null || c === undefined) { return; }
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ----- التنسيق العربي للتاريخ ----- */
  function formatDate(iso) {
    if (!iso) { return '—'; }
    try {
      return new Date(iso).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return new Date(iso).toLocaleDateString(); }
  }
  function formatDateTime(iso) {
    if (!iso) { return '—'; }
    try {
      return new Date(iso).toLocaleString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return new Date(iso).toLocaleString(); }
  }

  function getParam(name) {
    try { return new URLSearchParams(global.location.search).get(name); } catch (e) { return null; }
  }

  /* ----- إبراز الكلمة داخل الآية ----- */
  function highlightVerse(verse, focus) {
    var safe = escapeHtml(verse);
    if (!focus) { return safe; }
    var safeFocus = escapeHtml(focus);
    var idx = safe.indexOf(safeFocus);
    if (idx === -1) { return safe; }
    return safe.slice(0, idx) +
      '<span class="quran-highlight">' + safeFocus + '</span>' +
      safe.slice(idx + safeFocus.length);
  }

  /* ----- التصنيفات والدروس ----- */
  function categoryById(id) {
    var cats = global.Store.getCategories();
    for (var i = 0; i < cats.length; i++) { if (cats[i].id === id) { return cats[i]; } }
    return null;
  }
  function genderLabel(g) { return g === 'female' ? S.studentFemale : S.studentMale; }
  function genderWord(g) { return g === 'female' ? S.genderFemale : S.genderMale; }

  /* ----- حساب الدرجة ----- */
  function computeScore(lesson, answers) {
    var total = lesson.quiz.length;
    var correct = 0;
    lesson.quiz.forEach(function (q, i) {
      if (answers && answers[i] === q.answer) { correct++; }
    });
    var percent = total ? Math.round((correct / total) * 100) : 0;
    return { correct: correct, total: total, percent: percent };
  }

  /* ----- التنبيهات ----- */
  function toast(msg, type) {
    var wrap = $('.toast-wrap');
    if (!wrap) { wrap = el('div', { class: 'toast-wrap' }); document.body.appendChild(wrap); }
    var t = el('div', { class: 'toast ' + (type || 'ok'), text: msg });
    wrap.appendChild(t);
    setTimeout(function () {
      t.style.transition = 'opacity .3s, transform .3s';
      t.style.opacity = '0'; t.style.transform = 'translateY(10px)';
      setTimeout(function () { t.remove(); }, 320);
    }, 3200);
  }

  /* ----- الترويسة المشتركة ----- */
  var NAV = [
    { href: 'index.html',   key: 'home',    label: S.navHome },
    { href: 'lessons.html', key: 'lessons', label: S.navLessons },
    { href: 'quiz.html',    key: 'quiz',    label: S.navQuiz },
    { href: 'results.html', key: 'results', label: S.navResults },
    { href: 'teacher.html', key: 'teacher', label: S.navTeacher }
  ];

  function renderHeader(activeKey) {
    var mount = $('#app-header');
    if (!mount) { return; }
    var mode = global.Store.getMode();

    var navLinks = NAV.map(function (n) {
      return el('a', { href: n.href, class: n.key === activeKey ? 'active' : '', text: n.label });
    });
    var nav = el('nav', { class: 'main-nav', id: 'main-nav', 'aria-label': 'التنقل الرئيسي' }, navLinks);

    var btnStudent = el('button', {
      type: 'button', class: mode === 'student' ? 'active' : '', text: S.modeStudent,
      onclick: function () { switchMode('student'); }
    });
    var btnTeacher = el('button', {
      type: 'button', class: mode === 'teacher' ? 'active' : '', text: S.modeTeacher,
      onclick: function () { switchMode('teacher'); }
    });
    var modeSwitch = el('div', { class: 'mode-switch', role: 'group', 'aria-label': 'تبديل الوضع' }, [btnStudent, btnTeacher]);

    var navToggle = el('button', {
      type: 'button', class: 'nav-toggle', 'aria-label': 'فتح القائمة', text: '☰',
      onclick: function () { nav.classList.toggle('open'); }
    });

    var actions = el('div', { class: 'header-actions' }, [modeSwitch, navToggle]);

    var brand = el('a', { class: 'brand', href: 'index.html' }, [
      el('span', { class: 'brand-mark', text: '۞' }),
      el('span', { class: 'brand-text' }, [
        el('span', { class: 'brand-title', text: S.appName }),
        el('span', { class: 'brand-sub', text: 'تعلّم • تدرّب • اختبر' })
      ])
    ]);

    var inner = el('div', { class: 'container header-inner' }, [brand, nav, actions]);
    var header = el('header', { class: 'site-header' }, [inner]);
    mount.innerHTML = '';
    mount.appendChild(header);
  }

  /* ----- نافذة منبثقة (Modal) ----- */
  function openModal(opts) {
    var overlay = el('div', { class: 'modal-overlay' });
    var closeBtn = el('button', { class: 'modal-close', type: 'button', 'aria-label': 'إغلاق', text: '✕' });
    var body = el('div', { class: 'modal-body' }, opts.body || []);
    var footer = el('div', { class: 'modal-footer' });
    function escHandler(e) { if (e.key === 'Escape') { close(); } }
    function close() {
      if (overlay.parentNode) { overlay.remove(); }
      document.removeEventListener('keydown', escHandler);
    }
    (opts.actions || []).forEach(function (a) {
      footer.appendChild(el('button', {
        class: 'btn ' + (a.class || 'btn-ghost'), type: 'button', text: a.label,
        onclick: function () { if (a.onClick) { a.onClick(close); } }
      }));
    });
    closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) { close(); } });
    document.addEventListener('keydown', escHandler);
    var modal = el('div', { class: 'modal' + (opts.wide ? ' modal-wide' : '') }, [
      el('div', { class: 'modal-head' }, [el('h2', { style: 'margin:0', text: opts.title }), closeBtn]),
      body, footer
    ]);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    setTimeout(function () { var f = modal.querySelector('input, textarea'); if (f) { f.focus(); } }, 50);
    return { close: close, modal: modal };
  }

  /* ----- طلب تسجيل دخول المعلم ----- */
  function promptTeacherLogin(onSuccess) {
    if (global.Store.getTeacherAuthed()) { if (onSuccess) { onSuccess(); } return; }
    var input = el('input', { type: 'password', id: 'teacher-pw', autocomplete: 'current-password', placeholder: 'أدخل كلمة المرور' });
    var err = el('div', { class: 'form-error hidden', role: 'alert' });
    var body = [err, el('div', { class: 'field' }, [el('label', { for: 'teacher-pw', text: 'كلمة مرور المعلم' }), input])];
    if (global.Store.isDefaultPassword()) {
      body.push(el('p', { class: 'modal-hint', text: 'كلمة المرور الافتراضية: ' + global.Store.getDefaultPassword() + ' — يُنصح بتغييرها بعد الدخول.' }));
    }
    var ctrl = openModal({
      title: 'الدخول إلى وضع المعلم',
      body: body,
      actions: [
        { label: 'إلغاء', class: 'btn-ghost', onClick: function (close) { close(); } },
        { label: 'دخول', class: 'btn-primary', onClick: function (close) { submit(close); } }
      ]
    });
    function showErr(m) { err.textContent = m; err.classList.remove('hidden'); }
    function submit(close) {
      if (!input.value) { showErr('يرجى إدخال كلمة المرور.'); input.focus(); return; }
      if (global.Store.verifyPassword(input.value)) {
        global.Store.setTeacherAuthed(true);
        close();
        if (onSuccess) { onSuccess(); }
      } else {
        showErr('كلمة المرور غير صحيحة، حاول مرة أخرى.');
        input.value = ''; input.focus();
      }
    }
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(ctrl.close); } });
  }

  function activateTeacherMode() {
    global.Store.setMode('teacher');
    var active = document.body.getAttribute('data-page') || '';
    renderHeader(active);
    toast('مرحبًا بك في وضع المعلم', 'ok');
    document.dispatchEvent(new CustomEvent('modechange', { detail: { mode: 'teacher' } }));
  }

  function switchMode(mode) {
    var active = document.body.getAttribute('data-page') || '';
    if (mode === 'teacher') {
      if (global.Store.getMode() === 'teacher' && global.Store.getTeacherAuthed()) { return; }
      if (global.Store.getTeacherAuthed()) { activateTeacherMode(); }
      else { promptTeacherLogin(activateTeacherMode); }
      return;
    }
    global.Store.setMode('student');
    renderHeader(active);
    toast('تم التبديل إلى وضع الطالب', 'ok');
    document.dispatchEvent(new CustomEvent('modechange', { detail: { mode: 'student' } }));
  }

  function renderFooter() {
    var mount = $('#app-footer');
    if (!mount) { return; }
    mount.innerHTML = '';
    mount.appendChild(el('footer', { class: 'site-footer' }, [
      el('div', { class: 'container', text: S.appName + ' — منصة تعليمية تفاعلية لأحكام التجويد. جميع النصوص القرآنية للاستدلال التعليمي.' })
    ]));
  }

  /* تهيئة مشتركة لكل صفحة */
  function initPage(activeKey) {
    if (global.Store.getMode() === 'teacher' && !global.Store.getTeacherAuthed()) { global.Store.setMode('student'); }
    global.Store.ensureTeacherPassword();
    document.body.setAttribute('data-page', activeKey || '');
    renderHeader(activeKey);
    renderFooter();
  }

  var App = {
    $: $, $all: $all, el: el, escapeHtml: escapeHtml,
    formatDate: formatDate, formatDateTime: formatDateTime,
    getParam: getParam, highlightVerse: highlightVerse,
    categoryById: categoryById, genderLabel: genderLabel, genderWord: genderWord,
    computeScore: computeScore, toast: toast,
    renderHeader: renderHeader, renderFooter: renderFooter, initPage: initPage,
    openModal: openModal, promptTeacherLogin: promptTeacherLogin, activateTeacherMode: activateTeacherMode,
    strings: S
  };

  global.App = App;
  if (typeof module !== 'undefined' && module.exports) { module.exports = App; }
})(typeof window !== 'undefined' ? window : globalThis);
