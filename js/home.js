/* الصفحة الرئيسية — الملف الشخصي، ملخّص التقدّم، واستكشاف التصنيفات */
(function () {
  'use strict';
  var A = window.App, Store = window.Store, el = A.el;

  A.initPage('home');

  /* ----- بطاقة الملف الشخصي ----- */
  function renderProfile() {
    var mount = A.$('#profile-card');
    var p = Store.getProfile();
    mount.innerHTML = '';

    mount.appendChild(el('div', { class: 'card-title' }, [
      el('h3', { style: 'margin:0', text: 'ملف الطالب' })
    ]));
    mount.appendChild(el('p', { class: 'muted small', text: 'أدخل اسمك وجنسك ليُحفظ تقدّمك وتُحرَّر شهاداتك باسمك الصحيح.' }));

    var nameInput = el('input', { type: 'text', id: 'profile-name', value: p.name || '', placeholder: 'الاسم الكامل', maxlength: '60' });
    var nameField = el('div', { class: 'field' }, [
      el('label', { for: 'profile-name', text: 'الاسم' }), nameInput
    ]);

    var male = el('input', { type: 'radio', name: 'gender', value: 'male' });
    var female = el('input', { type: 'radio', name: 'gender', value: 'female' });
    if (p.gender === 'female') { female.checked = true; } else { male.checked = true; }
    var pillM = el('label', { class: 'radio-pill' + (p.gender !== 'female' ? ' checked' : '') }, [male, document.createTextNode(A.strings.genderMale)]);
    var pillF = el('label', { class: 'radio-pill' + (p.gender === 'female' ? ' checked' : '') }, [female, document.createTextNode(A.strings.genderFemale)]);
    [male, female].forEach(function (r) {
      r.addEventListener('change', function () {
        pillM.classList.toggle('checked', male.checked);
        pillF.classList.toggle('checked', female.checked);
      });
    });
    var genderField = el('div', { class: 'field' }, [
      el('label', { text: 'الجنس' }),
      el('div', { class: 'radio-row' }, [pillM, pillF])
    ]);

    var saveBtn = el('button', {
      class: 'btn btn-primary', type: 'button', text: 'حفظ الملف',
      onclick: function () {
        var name = nameInput.value.trim();
        if (!name) { A.toast('يرجى إدخال الاسم أولًا', 'warn'); nameInput.focus(); return; }
        Store.setProfile({ name: name, gender: female.checked ? 'female' : 'male' });
        A.toast('تم حفظ الملف الشخصي', 'ok');
        renderProgress();
      }
    });

    mount.appendChild(nameField);
    mount.appendChild(genderField);
    mount.appendChild(saveBtn);
  }

  /* ----- ملخّص التقدّم ----- */
  function renderProgress() {
    var mount = A.$('#progress-card');
    var p = Store.getProfile();
    mount.innerHTML = '';
    mount.appendChild(el('div', { class: 'card-title' }, [el('h3', { style: 'margin:0', text: 'ملخّص تقدّمك' })]));

    var mine = Store.getAttempts().filter(function (a) { return p.name && a.studentName === p.name; });
    var best = mine.reduce(function (m, a) { return Math.max(m, a.percent); }, 0);
    var certified = mine.filter(function (a) { return a.certified; }).length;

    if (!p.name) {
      mount.appendChild(el('div', { class: 'empty-state' }, [
        el('div', { class: 'icon', text: '۞' }),
        el('p', { text: 'احفظ اسمك في الملف الشخصي لعرض ملخّص محاولاتك وشهاداتك.' })
      ]));
      return;
    }

    var stats = el('div', { class: 'grid-3' }, [
      el('div', { class: 'stat' }, [el('div', { class: 'num', text: String(mine.length) }), el('div', { class: 'lbl', text: 'محاولة' })]),
      el('div', { class: 'stat' }, [el('div', { class: 'num', text: best + '٪' }), el('div', { class: 'lbl', text: 'أعلى نتيجة' })]),
      el('div', { class: 'stat' }, [el('div', { class: 'num', text: String(certified) }), el('div', { class: 'lbl', text: 'شهادة معتمدة' })])
    ]);
    mount.appendChild(stats);

    if (mine.length) {
      var last = mine[0];
      mount.appendChild(el('p', { class: 'muted small mt-2', text: 'آخر محاولة: ' + last.lessonTitle + ' — ' + last.percent + '٪ (' + A.formatDate(last.date) + ')' }));
    } else {
      mount.appendChild(el('p', { class: 'muted small mt-2', text: 'لم تبدأ أيّ اختبار بعد. انطلق إلى الدروس وجرّب أوّل اختبار لك.' }));
    }
    mount.appendChild(el('a', { class: 'btn btn-outline btn-sm mt-1', href: 'results.html', text: 'عرض كل النتائج' }));
  }

  /* ----- شبكة التصنيفات ----- */
  function renderCategories() {
    var mount = A.$('#category-grid');
    var lessons = Store.getLessons();
    mount.innerHTML = '';
    Store.getCategories().forEach(function (c) {
      var count = lessons.filter(function (l) { return l.categoryId === c.id; }).length;
      var card = el('a', { class: 'card card-hover lesson-card', href: 'lessons.html?cat=' + encodeURIComponent(c.id) }, [
        el('div', { class: 'card-top' }, [
          el('span', { class: 'cat-icon', text: c.icon }),
          el('span', { class: 'badge badge-muted', text: count + ' دروس' })
        ]),
        el('h3', { text: c.title }),
        el('p', { class: 'lesson-intro', text: c.description }),
        el('span', { class: 'btn btn-ghost btn-sm', text: 'استعرض الدروس ←' })
      ]);
      mount.appendChild(card);
    });
  }

  renderProfile();
  renderProgress();
  renderCategories();

  document.addEventListener('modechange', function () { renderProgress(); });
})();
