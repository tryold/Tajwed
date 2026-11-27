/* لوحة المعلم — تصفية النتائج، مراجعة الإجابات، الملاحظات والاعتماد، وإدارة الدروس والأسئلة */
(function () {
  'use strict';
  var A = window.App, Store = window.Store, el = A.el;
  A.initPage('teacher');

  var root = A.$('#teacher-root');
  var LETTERS = ['أ', 'ب', 'ج', 'د'];
  var TEACHER_NAME_KEY = 'tajweed_teacher_name';

  var state = {
    tab: 'results',
    gender: 'all',
    showCertified: false,
    reviewId: null,
    qLessonId: null,
    qEditIndex: null
  };
  var rowSeq = 0;

  function teacherName() {
    try { return localStorage.getItem(TEACHER_NAME_KEY) || ''; } catch (e) { return ''; }
  }
  function setTeacherName(n) {
    try { localStorage.setItem(TEACHER_NAME_KEY, n); } catch (e) {}
  }

  /* ----- بوابة وضع المعلم ----- */
  function renderGate() {
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'card empty-state' }, [
      el('div', { class: 'icon', text: '۞' }),
      el('h2', { text: 'لوحة المعلم محمية بكلمة مرور' }),
      el('p', { class: 'muted', text: 'للدخول إلى لوحة المعلم وتغيير المحتوى واعتماد نتائج الطلاب، يرجى إدخال كلمة مرور المعلم.' }),
      el('button', {
        class: 'btn btn-primary mt-1', type: 'button', text: 'الدخول إلى لوحة المعلم',
        onclick: function () { A.promptTeacherLogin(enterTeacher); }
      })
    ]));
  }

  function enterTeacher() {
    Store.setMode('teacher');
    A.renderHeader('teacher');
    A.toast('مرحبًا بك في وضع المعلم', 'ok');
    renderDashboard();
  }

  /* ----- الهيكل العام مع التبويبات ----- */
  function renderDashboard() {
    root.innerHTML = '';
    root.appendChild(el('div', { class: 'page-head' }, [
      el('h1', { text: 'لوحة المعلم' }),
      el('p', { text: 'راجع محاولات الطلاب واعتمد المتميّزين، وأدر الدروس والأسئلة، واحفظ نسخة احتياطية.' }),
      el('div', { class: 'flex flex-wrap mt-1' }, [
        el('button', { class: 'btn btn-outline btn-sm', type: 'button', text: 'تغيير كلمة المرور', onclick: openChangePassword }),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', text: 'قفل لوحة المعلم', onclick: lockDashboard })
      ])
    ]));

    var tabResults = el('button', { class: 'btn btn-sm', type: 'button', text: 'نتائج الطلاب' });
    var tabLessons = el('button', { class: 'btn btn-sm', type: 'button', text: 'إدارة الدروس' });
    var tabQuestions = el('button', { class: 'btn btn-sm', type: 'button', text: 'إدارة الأسئلة' });
    var tabBackup = el('button', { class: 'btn btn-sm', type: 'button', text: 'النسخ الاحتياطي' });
    var tabs = el('div', { class: 'seg mb-2', style: 'flex-wrap:wrap' }, [tabResults, tabLessons, tabQuestions, tabBackup]);
    var content = el('div', { id: 'tab-content' });

    function paint() {
      function setActive(btn, key) { btn.className = 'btn btn-sm' + (state.tab === key ? ' btn-primary' : ' btn-ghost'); }
      setActive(tabResults, 'results'); setActive(tabLessons, 'lessons'); setActive(tabQuestions, 'questions'); setActive(tabBackup, 'backup');
      content.innerHTML = '';
      if (state.tab === 'results') {
        if (state.reviewId) { renderReview(content, state.reviewId); }
        else { renderResults(content); }
      } else if (state.tab === 'questions') {
        renderQuestions(content);
      } else if (state.tab === 'backup') {
        renderBackup(content);
      } else {
        renderLessons(content);
      }
    }
    tabResults.addEventListener('click', function () { state.tab = 'results'; state.reviewId = null; paint(); });
    tabLessons.addEventListener('click', function () { state.tab = 'lessons'; paint(); });
    tabQuestions.addEventListener('click', function () { state.tab = 'questions'; state.qEditIndex = null; paint(); });
    tabBackup.addEventListener('click', function () { state.tab = 'backup'; paint(); });

    root.appendChild(tabs);
    root.appendChild(content);
    paint();
  }

  /* ==================== تبويب النتائج ==================== */
  function renderResults(container) {
    container.innerHTML = '';
    /* شريط الأدوات: الجنس + مفتاح الاعتماد */
    var genderSeg = el('div', { class: 'seg' });
    [['all', A.strings.genderAll], ['male', A.strings.genderMale], ['female', A.strings.genderFemale]].forEach(function (g) {
      genderSeg.appendChild(el('button', {
        type: 'button', class: state.gender === g[0] ? 'active' : '', text: g[1],
        onclick: function () { state.gender = g[0]; renderResults(container); }
      }));
    });

    var certInput = el('input', { type: 'checkbox', id: 'cert-toggle' });
    certInput.checked = state.showCertified;
    var certLabel = el('span', { class: 'toggle-label', text: certText() });
    certInput.addEventListener('change', function () {
      state.showCertified = certInput.checked;
      certLabel.textContent = certText();
      renderTable();
    });
    var certToggle = el('label', { class: 'toggle', for: 'cert-toggle' }, [certInput, el('span', { class: 'track' }), certLabel]);

    var toolbar = el('div', { class: 'toolbar' }, [
      el('span', { class: 'small muted', text: 'تصفية حسب الجنس:' }), genderSeg,
      el('span', { class: 'spacer' }), certToggle
    ]);
    container.appendChild(toolbar);

    var tableMount = el('div', { id: 'results-table' });
    container.appendChild(tableMount);

    function certText() {
      return state.showCertified ? 'عرض المعتمدين' : 'عرض غير المعتمدين (قيد المراجعة)';
    }

    function renderTable() {
      var attempts = Store.getAttempts().filter(function (a) {
        if (state.gender !== 'all' && a.gender !== state.gender) { return false; }
        return state.showCertified ? a.certified : !a.certified;
      });
      tableMount.innerHTML = '';

      if (!attempts.length) {
        tableMount.appendChild(el('div', { class: 'card empty-state' }, [
          el('div', { class: 'icon', text: '۞' }),
          el('p', { text: state.showCertified ? 'لا توجد نتائج معتمدة ضمن هذا التصفية.' : 'لا توجد نتائج قيد المراجعة ضمن هذا التصفية. أحسنت، لا توجد محاولات معلّقة.' })
        ]));
        return;
      }

      var thead = el('thead', {}, [el('tr', {}, [
        el('th', { text: 'الطالب' }), el('th', { text: 'الدرس' }), el('th', { text: 'النتيجة' }),
        el('th', { text: 'التاريخ' }), el('th', { text: 'الحالة' }), el('th', { text: 'إجراء' })
      ])]);
      var tbody = el('tbody');
      attempts.forEach(function (a) {
        tbody.appendChild(el('tr', { 'data-attempt-id': a.id }, [
          el('td', {}, [el('strong', { text: a.studentName }), el('div', { class: 'small muted', text: A.genderWord(a.gender) })]),
          el('td', { text: a.lessonTitle }),
          el('td', {}, [el('span', { class: 'badge ' + (a.percent >= (A.strings.passThreshold || 80) ? 'badge-ok' : 'badge-warn'), text: a.percent + '٪' })]),
          el('td', { class: 'small', text: A.formatDate(a.date) }),
          el('td', {}, [el('span', { class: 'badge ' + (a.certified ? 'badge-ok' : 'badge-warn'), text: a.certified ? A.strings.certified : A.strings.pending })]),
          el('td', {}, [el('button', { class: 'btn btn-outline btn-sm', type: 'button', text: 'مراجعة', onclick: function () { state.reviewId = a.id; renderDashboard(); } })])
        ]));
      });
      tableMount.appendChild(el('div', { class: 'table-wrap' }, [el('table', { class: 'data' }, [thead, tbody])]));
    }

    renderTable();
  }

  /* ----- مراجعة محاولة واعتمادها ----- */
  function renderReview(container, id) {
    var a = Store.getAttempt(id);
    if (!a) { state.reviewId = null; renderResults(container); return; }
    var lesson = Store.getLesson(a.lessonId);

    container.appendChild(el('button', {
      class: 'btn btn-ghost btn-sm mb-2', type: 'button', text: '→ العودة إلى قائمة النتائج',
      onclick: function () { state.reviewId = null; renderDashboard(); }
    }));

    var info = el('div', { class: 'panel mb-2' }, [
      el('div', { class: 'panel-body flex between flex-wrap' }, [
        el('div', {}, [
          el('h2', { style: 'margin:0', text: a.studentName }),
          el('p', { class: 'muted small', style: 'margin:6px 0 0', text: A.genderWord(a.gender) + ' — درس: ' + a.lessonTitle + ' — ' + A.formatDateTime(a.date) })
        ]),
        el('div', { class: 'center' }, [
          el('div', { class: 'stat' }, [el('div', { class: 'num', text: a.percent + '٪' }), el('div', { class: 'lbl', text: a.score + ' / ' + a.total })]),
          el('span', { class: 'badge ' + (a.certified ? 'badge-ok' : 'badge-warn'), text: a.certified ? A.strings.certified : A.strings.pending })
        ])
      ])
    ]);
    container.appendChild(info);

    /* مراجعة الإجابات */
    if (lesson) {
      var reviewWrap = el('div', { class: 'mb-2' }, [el('h3', { text: 'إجابات الطالب' })]);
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
        reviewWrap.appendChild(el('div', { class: 'rule-card' }, [
          el('h4', { text: (qi + 1) + '. ' + q.q }),
          el('div', { class: 'quiz-options' }, opts),
          el('div', { class: 'quiz-explain', text: q.explain || '' })
        ]));
      });
      container.appendChild(reviewWrap);
    }

    /* الملاحظة والاعتماد */
    var noteArea = el('textarea', { id: 'teacher-note', placeholder: 'اكتب ملاحظتك على أداء الطالب…' });
    noteArea.value = a.teacherNote || '';
    var nameInput = el('input', { type: 'text', id: 'teacher-name', value: teacherName(), placeholder: 'اسم المعلّم المعتمد' });

    var saveNoteBtn = el('button', {
      class: 'btn btn-outline', type: 'button', text: 'حفظ الملاحظة',
      onclick: function () {
        Store.updateAttempt(a.id, { teacherNote: noteArea.value.trim() });
        A.toast('تم حفظ الملاحظة', 'ok');
      }
    });

    var certifyBtn = el('button', {
      class: 'btn ' + (a.certified ? 'btn-danger' : 'btn-primary'), type: 'button',
      text: a.certified ? 'إلغاء الاعتماد' : 'اعتماد النتيجة ومنح الشهادة',
      onclick: function () {
        var tn = nameInput.value.trim();
        if (!a.certified && !tn) { A.toast('أدخل اسم المعلّم قبل الاعتماد', 'warn'); nameInput.focus(); return; }
        setTeacherName(tn);
        if (a.certified) {
          Store.updateAttempt(a.id, { certified: false, certifiedBy: '', certifiedDate: '', teacherNote: noteArea.value.trim() });
          A.toast('تم إلغاء الاعتماد', 'warn');
        } else {
          Store.updateAttempt(a.id, { certified: true, certifiedBy: tn, certifiedDate: Store.now(), teacherNote: noteArea.value.trim() });
          A.toast('تم اعتماد النتيجة ومنح الشهادة', 'ok');
        }
        renderDashboard();
      }
    });

    var actionsPanel = el('div', { class: 'panel' }, [
      el('div', { class: 'panel-head' }, [el('h3', { style: 'margin:0', text: 'الملاحظة والاعتماد' })]),
      el('div', { class: 'panel-body' }, [
        el('div', { class: 'field' }, [el('label', { for: 'teacher-name', text: 'اسم المعلّم' }), nameInput]),
        el('div', { class: 'field' }, [el('label', { for: 'teacher-note', text: 'ملاحظة المعلّم' }), noteArea]),
        el('div', { class: 'flex flex-wrap' }, [saveNoteBtn, certifyBtn])
      ])
    ]);
    container.appendChild(actionsPanel);
    window.scrollTo(0, 0);
  }

  /* ==================== تبويب إدارة الأسئلة (مجمّعة تحت باب الدرس) ==================== */
  function renderQuestions(container) {
    container.innerHTML = '';
    var lessons = Store.getLessons();
    if (!lessons.length) {
      container.appendChild(el('div', { class: 'card empty-state' }, [
        el('p', { text: 'لا توجد دروس متاحة لإضافة الأسئلة.' })
      ]));
      return;
    }

    if (!state.qLessonId || !Store.getLesson(state.qLessonId)) {
      state.qLessonId = lessons[0].id;
    }

    var lessonSelect = el('select', { id: 'q-lesson-select' });
    lessons.forEach(function (l) {
      var cat = A.categoryById(l.categoryId);
      var count = Array.isArray(l.quiz) ? l.quiz.length : 0;
      var opt = el('option', {
        value: l.id,
        text: (cat ? '[' + cat.title + '] ' : '') + l.title + ' — ' + count + ' أسئلة'
      });
      if (l.id === state.qLessonId) { opt.selected = true; }
      lessonSelect.appendChild(opt);
    });
    lessonSelect.addEventListener('change', function () {
      state.qLessonId = lessonSelect.value;
      state.qEditIndex = null;
      renderQuestions(container);
    });

    var currentLesson = Store.getLesson(state.qLessonId);
    var currentCategory = A.categoryById(currentLesson.categoryId);
    var currentCatTitle = currentCategory ? currentCategory.title : 'باب عام';
    var questions = Store.getLessonQuestions(state.qLessonId);
    var editingItem = (state.qEditIndex !== null && questions[state.qEditIndex]) ? questions[state.qEditIndex] : null;

    var qTextInput = el('input', {
      type: 'text', id: 'qm-text',
      value: editingItem ? editingItem.q : '',
      placeholder: 'اكتب نص السؤال هنا…'
    });

    var optInputs = [];
    var optRadios = [];
    var groupName = 'qm-correct-' + (++rowSeq);
    var optsGrid = el('div', { class: 'grid-2' });
    for (var i = 0; i < 4; i++) {
      var radio = el('input', { type: 'radio', name: groupName, value: String(i) });
      var currentAns = editingItem ? Number(editingItem.answer) : 0;
      if (currentAns === i) { radio.checked = true; }
      optRadios.push(radio);
      var inp = el('input', {
        type: 'text', class: 'qm-opt',
        value: (editingItem && editingItem.options && editingItem.options[i]) || '',
        placeholder: 'الخيار ' + LETTERS[i]
      });
      optInputs.push(inp);
      optsGrid.appendChild(el('div', { class: 'field' }, [
        el('label', { class: 'radio-pill', style: 'margin-bottom:6px' }, [
          radio,
          document.createTextNode('الإجابة الصحيحة: ' + LETTERS[i])
        ]),
        inp
      ]));
    }

    var explainInput = el('input', {
      type: 'text', id: 'qm-explain',
      value: editingItem ? (editingItem.explain || '') : '',
      placeholder: 'شرح مختصر يظهر للطالب بعد الإجابة (اختياري)'
    });

    var saveQBtn = el('button', {
      class: 'btn btn-primary', type: 'button',
      text: editingItem ? 'حفظ تعديل السؤال' : '+ إضافة السؤال تحت باب «' + currentCatTitle + '»',
      onclick: function () {
        var qText = qTextInput.value.trim();
        var options = optInputs.map(function (inp) { return inp.value.trim(); });
        var answer = 0;
        optRadios.forEach(function (r, ri) { if (r.checked) { answer = ri; } });
        var explain = explainInput.value.trim();

        if (!qText) { A.toast('يرجى كتابة نص السؤال', 'warn'); qTextInput.focus(); return; }
        if (options.some(function (o) { return !o; })) {
          A.toast('يرجى تعبئة جميع الخيارات الأربعة', 'warn');
          return;
        }

        var payload = { q: qText, options: options, answer: answer, explain: explain };
        if (editingItem !== null) {
          Store.updateLessonQuestion(state.qLessonId, state.qEditIndex, payload);
          state.qEditIndex = null;
          A.toast('تم تحديث السؤال وحفظه تحت باب «' + currentCatTitle + '»', 'ok');
        } else {
          Store.addLessonQuestion(state.qLessonId, payload);
          A.toast('تمت إضافة السؤال تحت باب «' + currentCatTitle + '»', 'ok');
        }
        renderQuestions(container);
      }
    });

    var formButtons = [saveQBtn];
    if (editingItem !== null) {
      formButtons.push(el('button', {
        class: 'btn btn-ghost', type: 'button', text: 'إلغاء التعديل',
        onclick: function () { state.qEditIndex = null; renderQuestions(container); }
      }));
    }

    container.appendChild(el('div', { class: 'panel mb-2' }, [
      el('div', { class: 'panel-head flex between flex-wrap' }, [
        el('h3', { style: 'margin:0', text: editingItem ? 'تعديل سؤال تحت باب: ' + currentCatTitle : 'إضافة سؤال جديد لاختبار الدرس' }),
        el('div', { class: 'flex' }, [
          el('span', { class: 'badge badge-gold', text: 'الباب: ' + currentCatTitle }),
          el('span', { class: 'badge badge-muted', text: questions.length + ' أسئلة حالية' })
        ])
      ]),
      el('div', { class: 'panel-body' }, [
        el('div', { class: 'field' }, [el('label', { for: 'q-lesson-select', text: 'اختر الدرس (يُحدّد الباب تلقائيًا)' }), lessonSelect]),
        el('div', { class: 'field' }, [el('label', { for: 'qm-text', text: 'نص السؤال' }), qTextInput]),
        optsGrid,
        el('div', { class: 'field' }, [el('label', { for: 'qm-explain', text: 'تفسير الإجابة الصحيحة' }), explainInput]),
        el('div', { class: 'flex flex-wrap' }, formButtons)
      ])
    ]));

    /* عرض الأسئلة مجمّعة تحت باب الدرس */
    var catGroupPanel = el('div', { class: 'panel' }, [
      el('div', { class: 'panel-head flex between flex-wrap' }, [
        el('div', {}, [
          el('span', { class: 'lesson-cat', text: 'باب: ' + currentCatTitle }),
          el('h3', { style: 'margin:.2em 0 0', text: currentCatTitle + ' — درس «' + currentLesson.title + '»' })
        ]),
        el('a', { class: 'btn btn-outline btn-sm', href: 'quiz.html?lesson=' + encodeURIComponent(currentLesson.id), text: 'معاينة الاختبار' })
      ])
    ]);

    var catGroupBody = el('div', { class: 'panel-body' });
    catGroupBody.appendChild(el('div', { class: 'rule-card mb-2' }, [
      el('div', { class: 'flex between flex-wrap' }, [
        el('strong', { text: 'الباب: ' + currentCatTitle }),
        el('span', { class: 'badge badge-muted', text: 'الدرس: ' + currentLesson.title + ' (' + questions.length + ' أسئلة)' })
      ])
    ]));

    if (!questions.length) {
      catGroupBody.appendChild(el('p', { class: 'muted center', text: 'لا توجد أسئلة تحت هذا الباب لهذا الدرس بعد. أضف أول سؤال من النموذج أعلاه.' }));
    } else {
      questions.forEach(function (item, idx) {
        var optsList = el('div', { class: 'quiz-options' });
        (item.options || []).forEach(function (opt, oi) {
          var isRight = Number(item.answer) === oi;
          optsList.appendChild(el('div', {
            class: 'quiz-option' + (isRight ? ' correct' : ''),
            style: 'cursor:default'
          }, [
            el('span', { class: 'opt-letter', text: LETTERS[oi] }),
            el('span', { text: opt + (isRight ? ' (الصحيحة)' : '') })
          ]));
        });

        var card = el('div', { class: 'rule-card mb-2' }, [
          el('div', { class: 'flex between flex-wrap mb-1' }, [
            el('div', {}, [
              el('span', { class: 'badge badge-gold mb-1', text: currentCatTitle }),
              el('h4', { style: 'margin:4px 0 0', text: (idx + 1) + '. ' + item.q })
            ]),
            el('div', { class: 'flex' }, [
              el('button', {
                class: 'btn btn-outline btn-sm', type: 'button', text: 'تعديل',
                onclick: function () {
                  state.qEditIndex = idx;
                  renderQuestions(container);
                  window.scrollTo(0, 0);
                }
              }),
              el('button', {
                class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف',
                onclick: function () {
                  if (window.confirm('حذف السؤال رقم ' + (idx + 1) + ' من باب «' + currentCatTitle + '»؟')) {
                    Store.deleteLessonQuestion(state.qLessonId, idx);
                    if (state.qEditIndex === idx) { state.qEditIndex = null; }
                    A.toast('تم حذف السؤال', 'warn');
                    renderQuestions(container);
                  }
                }
              })
            ])
          ]),
          optsList,
          item.explain ? el('div', { class: 'quiz-explain', text: item.explain }) : null
        ]);
        catGroupBody.appendChild(card);
      });
    }

    catGroupPanel.appendChild(catGroupBody);
    container.appendChild(catGroupPanel);
  }

  /* ==================== تبويب إدارة الدروس ==================== */
  function renderLessons(container) {
    container.appendChild(el('div', { class: 'toolbar' }, [
      el('h3', { style: 'margin:0', text: 'الدروس المتاحة' }),
      el('span', { class: 'spacer' }),
      el('button', { class: 'btn btn-primary btn-sm', type: 'button', text: '+ إضافة درس جديد', onclick: function () { renderEditor(container, null); } })
    ]));

    var lessons = Store.getLessons();
    var thead = el('thead', {}, [el('tr', {}, [
      el('th', { text: 'الدرس' }), el('th', { text: 'الباب' }), el('th', { text: 'المستوى' }),
      el('th', { text: 'الأسئلة' }), el('th', { text: 'الحالة' }), el('th', { text: 'إجراء' })
    ])]);
    var tbody = el('tbody');
    lessons.forEach(function (l) {
      var custom = Store.isCustom(l.id);
      var edited = Store.isEdited(l.id);
      var statusBadge = custom ? el('span', { class: 'badge badge-gold', text: 'مضاف' })
        : edited ? el('span', { class: 'badge badge-warn', text: 'معدّل' })
        : el('span', { class: 'badge badge-muted', text: 'أساسي' });

      var actions = [el('button', { class: 'btn btn-outline btn-sm', type: 'button', text: 'تحرير', onclick: function () { renderEditor(container, l); } })];
      if (custom) {
        actions.push(el('button', {
          class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف',
          onclick: function () {
            if (window.confirm('حذف الدرس «' + l.title + '» نهائيًا؟')) {
              Store.deleteLesson(l.id); A.toast('تم حذف الدرس', 'warn'); renderLessons(container);
            }
          }
        }));
      } else if (edited) {
        actions.push(el('button', {
          class: 'btn btn-ghost btn-sm', type: 'button', text: 'استعادة الأصل',
          onclick: function () { Store.resetLesson(l.id); A.toast('تمت استعادة النسخة الأصلية', 'ok'); renderLessons(container); }
        }));
      }

      tbody.appendChild(el('tr', { 'data-lesson-id': l.id }, [
        el('td', {}, [el('strong', { text: l.title })]),
        el('td', { class: 'small', text: (A.categoryById(l.categoryId) || {}).title || '' }),
        el('td', { class: 'small', text: l.level || '—' }),
        el('td', { text: String(l.quiz ? l.quiz.length : 0) }),
        el('td', {}, [statusBadge]),
        el('td', {}, [el('div', { class: 'flex' }, actions)])
      ]));
    });
    container.appendChild(el('div', { class: 'table-wrap' }, [el('table', { class: 'data' }, [thead, tbody])]));
  }

  /* ----- صفوف ديناميكية ----- */
  function addRuleRow(wrap, data) {
    data = data || {};
    var name = el('input', { type: 'text', class: 'rule-name', value: data.name || '', placeholder: 'اسم القاعدة' });
    var text = el('textarea', { class: 'rule-text', placeholder: 'شرح القاعدة' }); text.value = data.text || '';
    var letters = el('input', { type: 'text', class: 'rule-letters', value: data.letters || '', placeholder: 'الحروف (مفصولة بمسافات) — اختياري' });
    var row = el('div', { class: 'rule-card' }, [
      el('div', { class: 'flex between mb-1' }, [el('strong', { text: 'قاعدة' }), el('button', { class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف', onclick: function () { row.remove(); } })]),
      el('div', { class: 'field' }, [name]),
      el('div', { class: 'field' }, [text]),
      el('div', { class: 'field' }, [letters])
    ]);
    wrap.appendChild(row);
  }

  function addExampleRow(wrap, data) {
    data = data || {};
    var verse = el('textarea', { class: 'ex-verse', placeholder: 'نص الآية' }); verse.value = data.verse || '';
    var focus = el('input', { type: 'text', class: 'ex-focus', value: data.focus || '', placeholder: 'الكلمة المراد إبرازها' });
    var ref = el('input', { type: 'text', class: 'ex-ref', value: data.ref || '', placeholder: 'المرجع (مثل: الفاتحة: 7)' });
    var row = el('div', { class: 'rule-card' }, [
      el('div', { class: 'flex between mb-1' }, [el('strong', { text: 'مثال قرآني' }), el('button', { class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف', onclick: function () { row.remove(); } })]),
      el('div', { class: 'field' }, [verse]),
      el('div', { class: 'grid-2' }, [el('div', { class: 'field' }, [focus]), el('div', { class: 'field' }, [ref])])
    ]);
    wrap.appendChild(row);
  }

  function addQuestionRow(wrap, data) {
    data = data || {};
    var groupName = 'correct-' + (++rowSeq);
    var q = el('input', { type: 'text', class: 'q-text', value: data.q || '', placeholder: 'نص السؤال' });
    var optsWrap = el('div', { class: 'grid-2' });
    var radios = [];
    for (var i = 0; i < 4; i++) {
      var radio = el('input', { type: 'radio', name: groupName, value: String(i) });
      if ((data.answer || 0) === i) { radio.checked = true; }
      radios.push(radio);
      var optInput = el('input', { type: 'text', class: 'q-opt', value: (data.options && data.options[i]) || '', placeholder: 'الخيار ' + LETTERS[i] });
      optsWrap.appendChild(el('div', { class: 'field' }, [
        el('label', { class: 'radio-pill', style: 'margin-bottom:6px' }, [radio, document.createTextNode('الصحيح: ' + LETTERS[i])]),
        optInput
      ]));
    }
    var explain = el('input', { type: 'text', class: 'q-explain', value: data.explain || '', placeholder: 'تفسير الإجابة الصحيحة' });
    var row = el('div', { class: 'rule-card' }, [
      el('div', { class: 'flex between mb-1' }, [el('strong', { text: 'سؤال' }), el('button', { class: 'btn btn-danger btn-sm', type: 'button', text: 'حذف', onclick: function () { row.remove(); } })]),
      el('div', { class: 'field' }, [q]),
      optsWrap,
      el('div', { class: 'field' }, [explain])
    ]);
    row._radios = radios;
    wrap.appendChild(row);
  }

  /* ----- محرّر الدرس ----- */
  function renderEditor(container, lesson) {
    var isNew = !lesson;
    var data = lesson || { id: 'custom-' + Store.uid('l').slice(2), categoryId: 'nun', title: '', level: 'تمهيدي', intro: '', rules: [], examples: [], quiz: [] };
    container.innerHTML = '';

    container.appendChild(el('button', {
      class: 'btn btn-ghost btn-sm mb-2', type: 'button', text: '→ العودة إلى قائمة الدروس',
      onclick: function () { renderLessons(container); }
    }));
    container.appendChild(el('h2', { text: isNew ? 'إضافة درس جديد' : 'تحرير الدرس: ' + lesson.title }));

    var title = el('input', { type: 'text', id: 'ed-title', value: data.title || '', placeholder: 'عنوان الدرس' });
    var catSelect = el('select', { id: 'ed-cat' });
    Store.getCategories().forEach(function (c) {
      var opt = el('option', { value: c.id, text: c.title });
      if (c.id === data.categoryId) { opt.selected = true; }
      catSelect.appendChild(opt);
    });
    var levelSelect = el('select', { id: 'ed-level' });
    ['تمهيدي', 'متوسط', 'متقدم'].forEach(function (lv) {
      var opt = el('option', { value: lv, text: lv });
      if (lv === data.level) { opt.selected = true; }
      levelSelect.appendChild(opt);
    });
    var intro = el('textarea', { id: 'ed-intro', placeholder: 'تمهيد الدرس' }); intro.value = data.intro || '';

    var rulesWrap = el('div', { id: 'ed-rules' });
    (data.rules || []).forEach(function (r) { addRuleRow(rulesWrap, r); });
    var examplesWrap = el('div', { id: 'ed-examples' });
    (data.examples || []).forEach(function (e) { addExampleRow(examplesWrap, e); });
    var quizWrap = el('div', { id: 'ed-quiz' });
    (data.quiz || []).forEach(function (q) { addQuestionRow(quizWrap, q); });

    function section(titleText, wrap, addFn, addLabel) {
      return el('div', { class: 'panel mb-2' }, [
        el('div', { class: 'panel-head flex between' }, [
          el('h3', { style: 'margin:0', text: titleText }),
          el('button', { class: 'btn btn-outline btn-sm', type: 'button', text: addLabel, onclick: function () { addFn(wrap); } })
        ]),
        el('div', { class: 'panel-body' }, [wrap])
      ]);
    }

    var form = el('div', {}, [
      el('div', { class: 'panel mb-2' }, [
        el('div', { class: 'panel-body' }, [
          el('div', { class: 'field' }, [el('label', { for: 'ed-title', text: 'عنوان الدرس' }), title]),
          el('div', { class: 'grid-2' }, [
            el('div', { class: 'field' }, [el('label', { for: 'ed-cat', text: 'الباب' }), catSelect]),
            el('div', { class: 'field' }, [el('label', { for: 'ed-level', text: 'المستوى' }), levelSelect])
          ]),
          el('div', { class: 'field' }, [el('label', { for: 'ed-intro', text: 'التمهيد' }), intro])
        ])
      ]),
      section('القواعد', rulesWrap, addRuleRow, '+ إضافة قاعدة'),
      section('الأمثلة القرآنية', examplesWrap, addExampleRow, '+ إضافة مثال'),
      section('أسئلة الاختبار', quizWrap, addQuestionRow, '+ إضافة سؤال')
    ]);
    container.appendChild(form);

    var saveBtn = el('button', {
      class: 'btn btn-primary btn-lg', type: 'button', text: 'حفظ الدرس',
      onclick: function () {
        var t = title.value.trim();
        if (!t) { A.toast('أدخل عنوان الدرس', 'warn'); title.focus(); return; }

        var rules = A.$all('.rule-card', rulesWrap).map(function (row) {
          return { name: A.$('.rule-name', row).value.trim(), text: A.$('.rule-text', row).value.trim(), letters: A.$('.rule-letters', row).value.trim() };
        }).filter(function (r) { return r.name || r.text; });

        var examples = A.$all('.rule-card', examplesWrap).map(function (row) {
          return { verse: A.$('.ex-verse', row).value.trim(), focus: A.$('.ex-focus', row).value.trim(), ref: A.$('.ex-ref', row).value.trim() };
        }).filter(function (e) { return e.verse; });

        var quiz = [];
        var quizRows = A.$all('.rule-card', quizWrap);
        for (var i = 0; i < quizRows.length; i++) {
          var row = quizRows[i];
          var qText = A.$('.q-text', row).value.trim();
          var opts = A.$all('.q-opt', row).map(function (inp) { return inp.value.trim(); });
          var answer = 0;
          (row._radios || []).forEach(function (r, ri) { if (r.checked) { answer = ri; } });
          var explain = A.$('.q-explain', row).value.trim();
          if (!qText) { continue; }
          if (opts.some(function (o) { return !o; })) { A.toast('أكمل خيارات السؤال رقم ' + (i + 1), 'warn'); return; }
          quiz.push({ q: qText, options: opts, answer: answer, explain: explain });
        }
        if (!quiz.length) { A.toast('أضف سؤالًا واحدًا على الأقل مع خياراته', 'warn'); return; }

        var lessonObj = {
          id: data.id, categoryId: catSelect.value, title: t, level: levelSelect.value,
          intro: intro.value.trim(), rules: rules, examples: examples, quiz: quiz
        };
        Store.saveLesson(lessonObj);
        A.toast(isNew ? 'تمت إضافة الدرس' : 'تم حفظ تعديلات الدرس', 'ok');
        renderLessons(container);
      }
    });
    var cancelBtn = el('button', { class: 'btn btn-ghost btn-lg', type: 'button', text: 'إلغاء', onclick: function () { renderLessons(container); } });
    container.appendChild(el('div', { class: 'flex mt-2' }, [saveBtn, cancelBtn]));
    window.scrollTo(0, 0);
  }

  /* ==================== تبويب النسخ الاحتياطي ==================== */
  function renderBackup(container) {
    container.innerHTML = '';

    var exportBtn = el('button', {
      class: 'btn btn-primary', type: 'button', text: 'تصدير نسخة احتياطية (JSON)',
      onclick: function () {
        try {
          var payload = Store.buildBackup();
          var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
          var url = URL.createObjectURL(blob);
          var link = document.createElement('a');
          var stamp = new Date().toISOString().slice(0, 10);
          link.href = url;
          link.download = 'tajweed-backup-' + stamp + '.json';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          A.toast('تم تصدير النسخة الاحتياطية بنجاح', 'ok');
        } catch (e) {
          A.toast('تعذّر تصدير النسخة الاحتياطية', 'warn');
        }
      }
    });

    var fileInput = el('input', { type: 'file', id: 'backup-file', accept: '.json,application/json' });
    var importBtn = el('button', {
      class: 'btn btn-outline', type: 'button', text: 'استعادة نسخة احتياطية',
      onclick: function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) { A.toast('اختر ملف نسخة احتياطية أولًا', 'warn'); return; }
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || ''));
            Store.importBackup(parsed);
            A.toast('تمت استعادة النسخة الاحتياطية بنجاح', 'ok');
            renderDashboard();
          } catch (e) {
            A.toast('ملف النسخة الاحتياطية غير صالح', 'warn');
          }
        };
        reader.readAsText(file, 'utf-8');
      }
    });

    container.appendChild(el('div', { class: 'panel mb-2' }, [
      el('div', { class: 'panel-head' }, [el('h3', { style: 'margin:0', text: 'تصدير واستعادة البيانات' })]),
      el('div', { class: 'panel-body' }, [
        el('p', { class: 'muted', text: 'احفظ نسخة احتياطية من محاولات الطلاب والدروس والأسئلة المضافة، أو استعد نسخة محفوظة سابقًا.' }),
        el('div', { class: 'flex flex-wrap mb-2' }, [exportBtn]),
        el('div', { class: 'field' }, [el('label', { for: 'backup-file', text: 'ملف النسخة الاحتياطية (.json)' }), fileInput]),
        el('div', { class: 'flex flex-wrap' }, [importBtn])
      ])
    ]));
  }

  /* ----- قفل لوحة المعلم وتغيير كلمة المرور ----- */
  function lockDashboard() {
    Store.setTeacherAuthed(false);
    Store.setMode('student');
    A.renderHeader('teacher');
    A.toast('تم قفل لوحة المعلم', 'warn');
    renderGate();
  }

  function field(labelText, input, id) {
    return el('div', { class: 'field' }, [el('label', { for: id, text: labelText }), input]);
  }

  function openChangePassword() {
    var cur = el('input', { type: 'password', id: 'cp-current', autocomplete: 'current-password' });
    var nw = el('input', { type: 'password', id: 'cp-new', autocomplete: 'new-password' });
    var cf = el('input', { type: 'password', id: 'cp-confirm', autocomplete: 'new-password' });
    var err = el('div', { class: 'form-error hidden', role: 'alert' });
    var ctrl = A.openModal({
      title: 'تغيير كلمة مرور المعلم',
      body: [
        err,
        field('كلمة المرور الحالية', cur, 'cp-current'),
        field('كلمة المرور الجديدة', nw, 'cp-new'),
        el('p', { class: 'modal-hint', text: 'اختر كلمة مرور جديدة من 6 أحرف على الأقل.' }),
        field('تأكيد كلمة المرور الجديدة', cf, 'cp-confirm')
      ],
      actions: [
        { label: 'إلغاء', class: 'btn-ghost', onClick: function (close) { close(); } },
        { label: 'حفظ كلمة المرور', class: 'btn-primary', onClick: function (close) { save(close); } }
      ]
    });
    function showErr(m) { err.textContent = m; err.classList.remove('hidden'); }
    function save(close) {
      if (!cur.value) { showErr('يرجى إدخال كلمة المرور الحالية.'); return; }
      if (!Store.verifyPassword(cur.value)) { showErr('كلمة المرور الحالية غير صحيحة.'); return; }
      if (nw.value.length < 6) { showErr('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.'); return; }
      if (nw.value !== cf.value) { showErr('كلمتا المرور الجديدتان غير متطابقتين.'); return; }
      if (Store.verifyPassword(nw.value)) { showErr('كلمة المرور الجديدة مطابقة للحالية، اختر كلمة أخرى.'); return; }
      Store.setPassword(nw.value);
      close();
      A.toast('تم تغيير كلمة المرور بنجاح', 'ok');
    }
    [cur, nw, cf].forEach(function (inp) {
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(ctrl.close); } });
    });
  }

  /* ----- البدء ----- */
  if (Store.getMode() === 'teacher' && Store.getTeacherAuthed()) { renderDashboard(); }
  else { renderGate(); }

  document.addEventListener('modechange', function (e) {
    if (e.detail.mode === 'teacher' && Store.getTeacherAuthed()) { renderDashboard(); }
    else { renderGate(); }
  });
})();