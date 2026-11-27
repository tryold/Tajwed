/* مكتبة الدروس — تصفية حسب التصنيف، عرض البطاقات، وعرض الدرس التفصيلي */
(function () {
  'use strict';
  var A = window.App, Store = window.Store, el = A.el;
  A.initPage('lessons');

  var root = A.$('#lessons-root');

  function setParam(cat) {
    try {
      var url = new URL(window.location.href);
      if (cat) { url.searchParams.set('cat', cat); } else { url.searchParams.delete('cat'); }
      url.searchParams.delete('lesson');
      window.history.replaceState({}, '', url);
    } catch (e) {}
  }

  /* ----- عرض القائمة ----- */
  function renderList(catId) {
    var lessons = Store.getLessons();
    var cats = Store.getCategories();
    root.innerHTML = '';

    /* الشريط الجانبي */
    var catButtons = [];
    var allBtn = el('button', {
      class: 'cat-btn' + (!catId ? ' active' : ''), type: 'button',
      onclick: function () { setParam(null); renderList(null); }
    }, [
      el('span', { class: 'cat-icon', text: '۞' }),
      el('span', { class: 'cat-label', text: 'جميع الدروس' }),
      el('span', { class: 'cat-count', text: String(lessons.length) })
    ]);
    catButtons.push(allBtn);

    cats.forEach(function (c) {
      var count = lessons.filter(function (l) { return l.categoryId === c.id; }).length;
      catButtons.push(el('button', {
        class: 'cat-btn' + (catId === c.id ? ' active' : ''), type: 'button',
        onclick: function () { setParam(c.id); renderList(c.id); }
      }, [
        el('span', { class: 'cat-icon', text: c.icon }),
        el('span', { class: 'cat-label', text: c.title }),
        el('span', { class: 'cat-count', text: String(count) })
      ]));
    });

    var sidebar = el('aside', { class: 'sidebar' }, [
      el('div', { class: 'card' }, [
        el('h3', { text: 'الأبواب' }),
        el('div', { class: 'cat-list' }, catButtons)
      ])
    ]);

    /* شبكة الدروس */
    var filtered = catId ? lessons.filter(function (l) { return l.categoryId === catId; }) : lessons;
    var grid = el('div', { class: 'lessons-grid' });

    if (!filtered.length) {
      grid.appendChild(el('div', { class: 'empty-state' }, [
        el('div', { class: 'icon', text: '۞' }),
        el('p', { text: 'لا توجد دروس في هذا الباب بعد.' })
      ]));
    }

    filtered.forEach(function (l) {
      var cat = A.categoryById(l.categoryId);
      var card = el('div', { class: 'card card-hover lesson-card' }, [
        el('div', { class: 'card-top' }, [
          el('span', { class: 'lesson-cat', text: cat ? cat.title : '' }),
          el('span', { class: 'badge badge-level', text: l.level || 'درس' })
        ]),
        el('h3', { text: l.title }),
        el('p', { class: 'lesson-intro', text: l.intro }),
        el('div', { class: 'lesson-meta' }, [
          el('span', { class: 'badge badge-muted', text: (l.rules ? l.rules.length : 0) + ' قواعد' }),
          el('span', { class: 'badge badge-muted', text: (l.quiz ? l.quiz.length : 0) + ' أسئلة' })
        ]),
        el('div', { class: 'flex' }, [
          el('a', { class: 'btn btn-outline btn-sm', href: 'lessons.html?lesson=' + encodeURIComponent(l.id), text: 'عرض الدرس' }),
          el('a', { class: 'btn btn-primary btn-sm', href: 'quiz.html?lesson=' + encodeURIComponent(l.id), text: 'ابدأ الاختبار' })
        ])
      ]);
      grid.appendChild(card);
    });

    var layout = el('div', { class: 'lessons-layout' }, [sidebar, el('div', {}, [grid])]);
    root.appendChild(layout);
  }

  /* ----- عرض الدرس التفصيلي ----- */
  function renderDetail(lessonId) {
    var l = Store.getLesson(lessonId);
    if (!l) { renderList(A.getParam('cat')); return; }
    var cat = A.categoryById(l.categoryId);
    root.innerHTML = '';

    var breadcrumb = el('div', { class: 'breadcrumb' }, [
      el('a', { href: 'lessons.html', text: 'الدروس' }),
      document.createTextNode(' / '),
      el('a', { href: 'lessons.html?cat=' + encodeURIComponent(l.categoryId), text: cat ? cat.title : '' }),
      document.createTextNode(' / ' + l.title)
    ]);

    var head = el('div', { class: 'lesson-detail-head' }, [
      el('div', {}, [
        el('span', { class: 'lesson-cat', text: cat ? cat.title : '' }),
        el('h1', { style: 'margin:.2em 0', text: l.title })
      ]),
      el('span', { class: 'badge badge-level', text: l.level || 'درس' })
    ]);

    var intro = el('p', { class: 'hero-lead', style: 'max-width:none', text: l.intro });

    /* بطاقات القواعد */
    var rulesWrap = el('div', { class: 'mt-3' }, [el('h2', { text: 'قواعد الدرس' })]);
    (l.rules || []).forEach(function (r) {
      var letters = null;
      if (r.letters) {
        var spans = r.letters.split(/\s+/).filter(Boolean).map(function (ch) { return el('span', { text: ch }); });
        letters = el('div', { class: 'rule-letters' }, spans);
      }
      rulesWrap.appendChild(el('div', { class: 'rule-card' }, [
        el('h4', { text: r.name }),
        el('p', { class: 'rule-text', text: r.text }),
        letters
      ]));
    });

    /* الأمثلة القرآنية */
    var exWrap = el('div', { class: 'mt-3' }, [el('h2', { text: 'أمثلة قرآنية' })]);
    (l.examples || []).forEach(function (ex) {
      exWrap.appendChild(el('div', { class: 'quran-example' }, [
        el('div', { class: 'quran', html: A.highlightVerse(ex.verse, ex.focus) }),
        el('span', { class: 'quran-ref', text: ex.ref || '' })
      ]));
    });

    var cta = el('div', { class: 'panel mt-3' }, [
      el('div', { class: 'panel-body flex between flex-wrap' }, [
        el('div', {}, [
          el('h3', { style: 'margin:0', text: 'جاهز لاختبار فهمك؟' }),
          el('p', { class: 'muted small', style: 'margin:6px 0 0', text: 'اختبار قصير من ' + (l.quiz ? l.quiz.length : 0) + ' أسئلة على هذا الدرس.' })
        ]),
        el('a', { class: 'btn btn-primary btn-lg', href: 'quiz.html?lesson=' + encodeURIComponent(l.id), text: 'انتقل إلى اختبار الدرس' })
      ])
    ]);

    var back = el('a', { class: 'btn btn-ghost btn-sm mt-2', href: 'lessons.html?cat=' + encodeURIComponent(l.categoryId), text: '→ العودة إلى الدروس' });

    root.appendChild(el('div', {}, [breadcrumb, head, intro, rulesWrap, exWrap, cta, back]));
    window.scrollTo(0, 0);
  }

  /* ----- التوجيه حسب المعاملات ----- */
  var lessonParam = A.getParam('lesson');
  if (lessonParam) { renderDetail(lessonParam); }
  else { renderList(A.getParam('cat')); }
})();
