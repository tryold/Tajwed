/* النتائج والشهادات — سجل المحاولات، وشهادة اعتماد قابلة للطباعة تراعي الجنس */
(function () {
  'use strict';
  var A = window.App, Store = window.Store, el = A.el;
  A.initPage('results');

  var root = A.$('#results-root');
  var LETTERS = ['أ', 'ب', 'ج', 'د'];

  function statusBadge(certified) {
    return el('span', { class: 'badge ' + (certified ? 'badge-ok' : 'badge-warn'), text: certified ? A.strings.certified : A.strings.pending });
  }

  /* ----- سجل المحاولات ----- */
  function renderList() {
    var p = Store.getProfile();
    var all = Store.getAttempts();
    var mine = p.name ? all.filter(function (a) { return a.studentName === p.name; }) : all;
    root.innerHTML = '';

    var head = el('div', { class: 'page-head no-print' }, [
      el('h1', { text: 'نتائجي وشهاداتي' }),
      el('p', { text: p.name ? ('سجل محاولات ' + A.genderLabel(p.gender) + ': ' + p.name) : 'سجل المحاولات. احفظ اسمك في الصفحة الرئيسية لتخصيص السجل.' })
    ]);
    root.appendChild(head);

    if (!mine.length) {
      root.appendChild(el('div', { class: 'card empty-state no-print' }, [
        el('div', { class: 'icon', text: '۞' }),
        el('p', { text: 'لا توجد محاولات بعد. ابدأ درسًا ثم أدِّ اختباره لتظهر نتيجتك هنا.' }),
        el('a', { class: 'btn btn-primary mt-1', href: 'lessons.html', text: 'تصفّح الدروس' })
      ]));
      return;
    }

    var certifiedCount = mine.filter(function (a) { return a.certified; }).length;
    var avg = Math.round(mine.reduce(function (s, a) { return s + a.percent; }, 0) / mine.length);
    root.appendChild(el('div', { class: 'grid-3 mb-2 no-print' }, [
      el('div', { class: 'card stat' }, [el('div', { class: 'num', text: String(mine.length) }), el('div', { class: 'lbl', text: 'محاولة' })]),
      el('div', { class: 'card stat' }, [el('div', { class: 'num', text: avg + '٪' }), el('div', { class: 'lbl', text: 'متوسط النتائج' })]),
      el('div', { class: 'card stat' }, [el('div', { class: 'num', text: String(certifiedCount) }), el('div', { class: 'lbl', text: 'شهادة معتمدة' })])
    ]));

    var thead = el('thead', {}, [el('tr', {}, [
      el('th', { text: 'الدرس' }),
      el('th', { text: 'النتيجة' }),
      el('th', { text: 'التاريخ' }),
      el('th', { text: 'حالة الاعتماد' }),
      el('th', { text: 'ملاحظة المعلّم' }),
      el('th', { text: 'إجراء' })
    ])]);

    var tbody = el('tbody');
    mine.forEach(function (a) {
      // المعرّف الداخلي محفوظ في السمة دون عرضه بصريًا
      var row = el('tr', { 'data-attempt-id': a.id }, [
        el('td', {}, [el('strong', { text: a.lessonTitle }), el('div', { class: 'small muted', text: (A.categoryById(a.categoryId) || {}).title || '' })]),
        el('td', {}, [el('span', { class: 'badge ' + (a.percent >= (A.strings.passThreshold || 80) ? 'badge-ok' : 'badge-warn'), text: a.percent + '٪' }), el('div', { class: 'small muted', text: a.score + ' / ' + a.total })]),
        el('td', { class: 'small', text: A.formatDate(a.date) }),
        el('td', {}, [statusBadge(a.certified)]),
        el('td', { class: 'small muted', text: a.teacherNote || '—' }),
        el('td', {}, [el('a', { class: 'btn btn-sm ' + (a.certified ? 'btn-gold' : 'btn-outline'), href: 'results.html?attempt=' + encodeURIComponent(a.id), text: a.certified ? 'عرض الشهادة' : 'عرض النتيجة' })])
      ]);
      tbody.appendChild(row);
    });

    root.appendChild(el('div', { class: 'table-wrap no-print' }, [el('table', { class: 'data' }, [thead, tbody])]));
  }

  /* ----- بناء الشهادة ----- */
  function buildCertificate(a) {
    var female = a.gender === 'female';
    var pronoun = A.genderLabel(a.gender);            // الطالب / الطالبة
    var verbDone = female ? 'أتمّت' : 'أتمّ';
    var verbPass = female ? 'اجتازت' : 'اجتاز';
    var pronounSuffix = female ? 'ها' : 'ه';

    var cert = el('div', { class: 'certificate', id: 'certificate' }, [
      el('div', { class: 'cert-ornament', text: '۞' }),
      el('div', { class: 'cert-title', text: 'شهادة اعتماد' }),
      el('div', { class: 'cert-sub', text: A.strings.appName }),
      el('div', { class: 'cert-body' }, [
        el('p', { text: 'تشهد المنصة بأن ' + pronoun + ':' }),
        el('div', { class: 'cert-name', text: a.studentName }),
        el('p', { text: 'قد ' + verbDone + ' دراسة درس «' + a.lessonTitle + '» و' + verbPass + ' اختبار' + pronounSuffix + ' بنتيجة:' }),
        el('div', { class: 'cert-score', text: a.percent + '٪ (' + a.score + ' من ' + a.total + ')' }),
        el('p', { text: 'وذلك بتاريخ ' + A.formatDate(a.date) + '، وقد مُنحت هذه الشهادة اعتمادًا من المعلّم.' })
      ]),
      el('div', { class: 'cert-footer' }, [
        el('div', { class: 'cert-sign' }, [el('div', { class: 'line', text: 'اعتماد المعلّم' }), el('div', { class: 'small muted', text: a.certifiedBy || '—' })]),
        el('div', { class: 'cert-seal', text: 'ختم المنصة' }),
        el('div', { class: 'cert-sign' }, [el('div', { class: 'line', text: 'تاريخ الاعتماد' }), el('div', { class: 'small muted', text: A.formatDate(a.certifiedDate || a.date) })])
      ])
    ]);
    return cert;
  }

  /* ----- مراجعة الإجابات ----- */
  function buildReview(a) {
    var lesson = Store.getLesson(a.lessonId);
    var wrap = el('div', { class: 'mt-3 hidden no-print', id: 'results-review' });
    if (!lesson) { return wrap; }
    lesson.quiz.forEach(function (q, qi) {
      var chosen = a.answers[qi];
      var opts = q.options.map(function (opt, oi) {
        var cls = 'quiz-option';
        if (oi === q.answer) { cls += ' correct'; }
        else if (oi === chosen) { cls += ' wrong'; }
        return el('div', { class: cls, style: 'cursor:default' }, [
          el('span', { class: 'opt-letter', text: LETTERS[oi] }), el('span', { text: opt })
        ]);
      });
      wrap.appendChild(el('div', { class: 'rule-card' }, [
        el('h4', { text: (qi + 1) + '. ' + q.q }),
        el('div', { class: 'quiz-options' }, opts),
        el('div', { class: 'quiz-explain', text: q.explain || '' })
      ]));
    });
    return wrap;
  }

  /* ----- عرض محاولة مفردة ----- */
  function renderDetail(id) {
    var a = Store.getAttempt(id);
    if (!a) { renderList(); return; }
    root.innerHTML = '';

    var back = el('a', { class: 'btn btn-ghost btn-sm no-print', href: 'results.html', text: '→ العودة إلى سجل النتائج' });

    var summary = el('div', { class: 'panel no-print mb-2' }, [
      el('div', { class: 'panel-body flex between flex-wrap' }, [
        el('div', {}, [
          el('span', { class: 'lesson-cat', text: (A.categoryById(a.categoryId) || {}).title || '' }),
          el('h2', { style: 'margin:.2em 0', text: a.lessonTitle }),
          el('p', { class: 'muted small', style: 'margin:0', text: A.genderLabel(a.gender) + ': ' + a.studentName + ' — ' + A.formatDateTime(a.date) })
        ]),
        el('div', { class: 'center' }, [
          el('div', { class: 'stat' }, [el('div', { class: 'num', text: a.percent + '٪' }), el('div', { class: 'lbl', text: a.score + ' / ' + a.total })]),
          statusBadge(a.certified)
        ])
      ])
    ]);

    root.appendChild(back);
    root.appendChild(summary);

    if (a.certified) {
      var printBtn = el('button', {
        class: 'btn btn-primary no-print mb-2', type: 'button', text: 'طباعة الشهادة / حفظ PDF',
        onclick: function () { window.print(); }
      });
      root.appendChild(printBtn);
      root.appendChild(buildCertificate(a));
    } else {
      root.appendChild(el('div', { class: 'card empty-state no-print' }, [
        el('div', { class: 'icon', text: '۞' }),
        el('h3', { text: 'الشهادة قيد المراجعة' }),
        el('p', { text: 'لم يعتمد المعلّم هذه المحاولة بعد. ستظهر الشهادة القابلة للطباعة هنا فور اعتمادها.' }),
        a.teacherNote ? el('p', { class: 'muted', text: 'ملاحظة المعلّم: ' + a.teacherNote }) : null
      ]));
    }

    var review = buildReview(a);
    var toggle = el('button', {
      class: 'btn btn-ghost btn-sm mt-2 no-print', type: 'button', text: 'مراجعة الإجابات',
      onclick: function () {
        review.classList.toggle('hidden');
        toggle.textContent = review.classList.contains('hidden') ? 'مراجعة الإجابات' : 'إخفاء المراجعة';
      }
    });
    root.appendChild(el('div', { class: 'no-print' }, [toggle]));
    root.appendChild(review);
    window.scrollTo(0, 0);
  }

  /* ----- التوجيه ----- */
  var attemptParam = A.getParam('attempt');
  if (attemptParam) { renderDetail(attemptParam); }
  else { renderList(); }

  document.addEventListener('modechange', function () {
    if (!A.getParam('attempt')) { renderList(); }
  });
})();
