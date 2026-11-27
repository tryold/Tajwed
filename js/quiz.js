/* الاختبار التفاعلي — تحميل أسئلة الدرس، التنقّل، حفظ الإجابات، حساب الدرجة وتسجيل المحاولة */
(function () {
  'use strict';
  var A = window.App, Store = window.Store, el = A.el;
  A.initPage('quiz');

  var root = A.$('#quiz-root');
  var LETTERS = ['أ', 'ب', 'ج', 'د'];
  var PASS = A.strings.passThreshold || 80;

  var lesson = null;
  var answers = [];
  var index = 0;

  /* ----- مسوّدة الإجابات (استئناف عند التحديث) ----- */
  function draftKey(id) { return 'tajweed_draft_' + id; }
  function saveDraft() {
    try { localStorage.setItem(draftKey(lesson.id), JSON.stringify({ answers: answers, index: index })); } catch (e) {}
  }
  function loadDraft(id) {
    try { var raw = localStorage.getItem(draftKey(id)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function clearDraft(id) {
    try { localStorage.removeItem(draftKey(id)); } catch (e) {}
  }

  /* ----- اختيار درس عند غياب المعامل ----- */
  function renderPicker() {
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'page-head center' }, [
      el('h1', { text: 'اختر درسًا للاختبار' }),
      el('p', { class: 'muted', text: 'حدّد الدرس الذي تريد قياس فهمك فيه.' })
    ]));
    var grid = el('div', { class: 'lessons-grid' });
    Store.getLessons().forEach(function (l) {
      var cat = A.categoryById(l.categoryId);
      grid.appendChild(el('a', { class: 'card card-hover lesson-card', href: 'quiz.html?lesson=' + encodeURIComponent(l.id) }, [
        el('div', { class: 'card-top' }, [
          el('span', { class: 'lesson-cat', text: cat ? cat.title : '' }),
          el('span', { class: 'badge badge-muted', text: (l.quiz ? l.quiz.length : 0) + ' أسئلة' })
        ]),
        el('h3', { text: l.title }),
        el('span', { class: 'btn btn-primary btn-sm', text: 'ابدأ الاختبار' })
      ]));
    });
    root.appendChild(grid);
  }

  /* ----- شاشة البدء ----- */
  function renderStart() {
    var p = Store.getProfile();
    var cat = A.categoryById(lesson.categoryId);
    var draft = loadDraft(lesson.id);
    root.innerHTML = '';

    var nameInput = el('input', { type: 'text', id: 'quiz-name', value: p.name || '', placeholder: 'الاسم الكامل', maxlength: '60' });
    var male = el('input', { type: 'radio', name: 'qgender', value: 'male' });
    var female = el('input', { type: 'radio', name: 'qgender', value: 'female' });
    if (p.gender === 'female') { female.checked = true; } else { male.checked = true; }
    var pillM = el('label', { class: 'radio-pill' + (p.gender !== 'female' ? ' checked' : '') }, [male, document.createTextNode(A.strings.genderMale)]);
    var pillF = el('label', { class: 'radio-pill' + (p.gender === 'female' ? ' checked' : '') }, [female, document.createTextNode(A.strings.genderFemale)]);
    [male, female].forEach(function (r) {
      r.addEventListener('change', function () {
        pillM.classList.toggle('checked', male.checked);
        pillF.classList.toggle('checked', female.checked);
      });
    });

    var startBtn = el('button', {
      class: 'btn btn-primary btn-lg btn-block', type: 'button',
      text: draft ? 'متابعة الاختبار' : 'ابدأ الاختبار',
      onclick: function () {
        var name = nameInput.value.trim();
        if (!name) { A.toast('يرجى إدخال الاسم قبل البدء', 'warn'); nameInput.focus(); return; }
        Store.setProfile({ name: name, gender: female.checked ? 'female' : 'male' });
        if (draft && Array.isArray(draft.answers) && draft.answers.length === lesson.quiz.length) {
          answers = draft.answers.slice();
          index = Math.min(draft.index || 0, lesson.quiz.length - 1);
        } else {
          answers = lesson.quiz.map(function () { return null; });
          index = 0;
        }
        renderQuestion();
      }
    });

    var panel = el('div', { class: 'panel' }, [
      el('div', { class: 'panel-head' }, [
        el('span', { class: 'lesson-cat', text: cat ? cat.title : '' }),
        el('h2', { style: 'margin:.2em 0 0', text: 'اختبار: ' + lesson.title })
      ]),
      el('div', { class: 'panel-body' }, [
        el('p', { class: 'muted', text: lesson.intro }),
        el('div', { class: 'flex flex-wrap mb-2' }, [
          el('span', { class: 'badge badge-muted', text: lesson.quiz.length + ' أسئلة' }),
          el('span', { class: 'badge badge-muted', text: 'اختيار من متعدد' }),
          el('span', { class: 'badge badge-gold', text: 'حد الاعتماد ' + PASS + '٪' })
        ]),
        el('div', { class: 'field' }, [el('label', { for: 'quiz-name', text: 'اسم الطالب' }), nameInput]),
        el('div', { class: 'field' }, [el('label', { text: 'الجنس' }), el('div', { class: 'radio-row' }, [pillM, pillF])]),
        startBtn,
        draft ? el('p', { class: 'small muted center mt-1', text: 'توجد إجابات محفوظة سابقًا، يمكنك متابعتها.' }) : null
      ])
    ]);
    root.appendChild(panel);
  }

  /* ----- عرض السؤال ----- */
  function renderQuestion() {
    var q = lesson.quiz[index];
    var total = lesson.quiz.length;
    root.innerHTML = '';

    var progress = el('div', { class: 'quiz-progress' }, [el('div', { style: 'width:' + (((index + 1) / total) * 100) + '%' })]);
    var counter = el('div', { class: 'quiz-counter' }, [
      el('span', { text: 'السؤال ' + (index + 1) + ' من ' + total }),
      el('span', { text: lesson.title })
    ]);
    var questionText = el('div', { class: 'quiz-question', text: q.q });

    var optionsWrap = el('div', { class: 'quiz-options' });
    q.options.forEach(function (opt, oi) {
      var optEl = el('button', {
        type: 'button',
        class: 'quiz-option' + (answers[index] === oi ? ' selected' : ''),
        onclick: function () {
          answers[index] = oi;
          saveDraft();
          A.$all('.quiz-option', optionsWrap).forEach(function (n, ni) {
            n.classList.toggle('selected', ni === oi);
          });
        }
      }, [
        el('span', { class: 'opt-letter', text: LETTERS[oi] }),
        el('span', { text: opt })
      ]);
      optionsWrap.appendChild(optEl);
    });

    var prevBtn = el('button', {
      class: 'btn btn-outline', type: 'button', text: '→ السابق',
      disabled: index === 0 ? 'disabled' : null,
      onclick: function () { if (index > 0) { index--; saveDraft(); renderQuestion(); } }
    });

    var nextBtn;
    if (index < total - 1) {
      nextBtn = el('button', {
        class: 'btn btn-primary', type: 'button', text: 'التالي ←',
        onclick: function () { index++; saveDraft(); renderQuestion(); }
      });
    } else {
      nextBtn = el('button', {
        class: 'btn btn-gold', type: 'button', text: 'إنهاء الاختبار',
        onclick: finish
      });
    }

    var nav = el('div', { class: 'quiz-nav' }, [prevBtn, nextBtn]);
    var card = el('div', { class: 'panel' }, [
      el('div', { class: 'panel-body' }, [progress, counter, questionText, optionsWrap, nav])
    ]);
    root.appendChild(card);
  }

  /* ----- إنهاء الاختبار وتسجيل المحاولة ----- */
  function finish() {
    var firstUnanswered = answers.indexOf(null);
    if (firstUnanswered !== -1) {
      A.toast('لديك أسئلة دون إجابة، أكملها قبل الإنهاء', 'warn');
      index = firstUnanswered;
      renderQuestion();
      return;
    }
    var result = A.computeScore(lesson, answers);
    var p = Store.getProfile();
    var attempt = Store.addAttempt({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      categoryId: lesson.categoryId,
      studentName: p.name,
      gender: p.gender,
      answers: answers.slice(),
      score: result.correct,
      total: result.total,
      percent: result.percent
    });
    clearDraft(lesson.id);
    renderResult(attempt, result);
  }

  /* ----- شاشة النتيجة ----- */
  function renderResult(attempt, result) {
    root.innerHTML = '';
    var passed = result.percent >= PASS;
    var C = 2 * Math.PI * 64;
    var offset = C * (1 - result.percent / 100);
    var ringColor = passed ? '#2e7d32' : '#c9a227';

    var ring = el('div', {
      class: 'score-ring',
      html: '<svg width="150" height="150" viewBox="0 0 150 150">' +
        '<circle cx="75" cy="75" r="64" stroke="#e6f2e7" stroke-width="12" fill="none"></circle>' +
        '<circle cx="75" cy="75" r="64" stroke="' + ringColor + '" stroke-width="12" fill="none" ' +
        'stroke-linecap="round" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"></circle>' +
        '</svg><div class="score-val">' + result.percent + '٪</div>'
    });

    var summary = el('div', { class: 'result-summary' }, [
      ring,
      el('h2', { text: passed ? 'أحسنت! نتيجة متميّزة' : 'نتيجة جيدة، وتحتاج مزيدًا من المراجعة' }),
      el('p', { class: 'muted', text: 'أجبت بشكل صحيح عن ' + result.correct + ' من ' + result.total + ' أسئلة في درس «' + lesson.title + '».' }),
      el('div', { class: 'flex flex-wrap center', style: 'justify-content:center' }, [
        el('span', { class: 'badge ' + (passed ? 'badge-ok' : 'badge-warn'), text: passed ? 'مؤهّل للاعتماد' : 'دون حد الاعتماد' }),
        el('span', { class: 'badge badge-muted', text: 'حالة الشهادة: ' + A.strings.pending })
      ]),
      el('p', { class: 'small muted mt-1', text: 'يراجع المعلّم محاولتك ويمنح شهادة الاعتماد عند الإتقان.' })
    ]);

    var actions = el('div', { class: 'flex flex-wrap mt-3', style: 'justify-content:center' }, [
      el('a', { class: 'btn btn-primary', href: 'results.html?attempt=' + encodeURIComponent(attempt.id), text: 'عرض النتيجة والشهادة' }),
      el('a', { class: 'btn btn-outline', href: 'quiz.html?lesson=' + encodeURIComponent(lesson.id), text: 'إعادة الاختبار' }),
      el('a', { class: 'btn btn-ghost', href: 'lessons.html?lesson=' + encodeURIComponent(lesson.id), text: 'مراجعة الدرس' })
    ]);

    /* مراجعة الإجابات */
    var reviewWrap = el('div', { class: 'mt-3 hidden', id: 'quiz-review' });
    lesson.quiz.forEach(function (q, qi) {
      var chosen = attempt.answers[qi];
      var isCorrect = chosen === q.answer;
      var opts = q.options.map(function (opt, oi) {
        var cls = 'quiz-option';
        if (oi === q.answer) { cls += ' correct'; }
        else if (oi === chosen) { cls += ' wrong'; }
        return el('div', { class: cls, style: 'cursor:default' }, [
          el('span', { class: 'opt-letter', text: LETTERS[oi] }),
          el('span', { text: opt })
        ]);
      });
      reviewWrap.appendChild(el('div', { class: 'rule-card', style: 'border-inline-start-color:' + (isCorrect ? 'var(--green-600)' : 'var(--danger)') }, [
        el('h4', { text: (qi + 1) + '. ' + q.q }),
        el('div', { class: 'quiz-options' }, opts),
        el('div', { class: 'quiz-explain', text: q.explain || '' })
      ]));
    });

    var reviewToggle = el('button', {
      class: 'btn btn-ghost btn-sm mt-2', type: 'button', text: 'مراجعة الإجابات',
      onclick: function () {
        var w = A.$('#quiz-review');
        w.classList.toggle('hidden');
        reviewToggle.textContent = w.classList.contains('hidden') ? 'مراجعة الإجابات' : 'إخفاء المراجعة';
      }
    });

    root.appendChild(el('div', { class: 'panel' }, [
      el('div', { class: 'panel-body' }, [summary, actions, el('div', { class: 'center' }, [reviewToggle]), reviewWrap])
    ]));
    window.scrollTo(0, 0);
  }

  /* ----- التوجيه ----- */
  var lessonParam = A.getParam('lesson');
  if (!lessonParam) { renderPicker(); }
  else {
    lesson = Store.getLesson(lessonParam);
    if (!lesson || !lesson.quiz || !lesson.quiz.length) { renderPicker(); }
    else { renderStart(); }
  }
})();
