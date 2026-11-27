/*
 * مخزن الحالة — يحفظ بيانات الطالب والمحاولات وتعديلات الدروس والأسئلة
 * في localStorage ليستمر التقدّم بين الصفحات والزيارات.
 */
(function (global) {
  'use strict';

  var KEY = 'tajweed_platform_v1';

  function hasStorage() {
    try { return typeof localStorage !== 'undefined'; } catch (e) { return false; }
  }

  var memory = null; // بديل عند غياب localStorage (مثل بيئة الاختبار)

  function defaults() {
    return {
      profile: { name: '', gender: 'male' },
      mode: 'student',
      attempts: [],
      overrides: {} // معرّف الدرس -> نسخة معدّلة/مضافة
    };
  }

  function load() {
    if (!hasStorage()) { return memory || (memory = defaults()); }
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { return defaults(); }
      var parsed = JSON.parse(raw);
      var base = defaults();
      return {
        profile: Object.assign(base.profile, parsed.profile || {}),
        mode: parsed.mode === 'teacher' ? 'teacher' : 'student',
        attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
        overrides: parsed.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {}
      };
    } catch (e) {
      return defaults();
    }
  }

  function save(state) {
    if (!hasStorage()) { memory = state; return; }
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* تجاهل امتلاء التخزين */ }
  }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function now() { return new Date().toISOString(); }

  /* ----- حماية وضع المعلم بكلمة مرور ----- */
  var AUTH_KEY = 'tajweed_teacher_auth';
  var PW_KEY = 'tajweed_teacher_pw';
  var DEFAULT_PW = 'tajweed123';
  var memoryAuth = false;

  function hashStr(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) { h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0; }
    return h.toString(16);
  }
  function hasSession() { try { return typeof sessionStorage !== 'undefined'; } catch (e) { return false; } }
  function currentPasswordHash() {
    if (!hasStorage()) { return hashStr(DEFAULT_PW); }
    try { return localStorage.getItem(PW_KEY) || hashStr(DEFAULT_PW); } catch (e) { return hashStr(DEFAULT_PW); }
  }
  // يبني تمثيلًا معياريًا للدرس لمقارنة النسخ الاحتياطية بالأصل بغضّ النظر عن ترتيب المفاتيح
  function canonLesson(l) {
    l = l || {};
    return JSON.stringify({
      title: l.title || '', categoryId: l.categoryId || '', level: l.level || '', intro: l.intro || '',
      rules: (l.rules || []).map(function (r) { return { name: r.name || '', text: r.text || '', letters: r.letters || '' }; }),
      examples: (l.examples || []).map(function (e) { return { verse: e.verse || '', focus: e.focus || '', ref: e.ref || '' }; }),
      quiz: (l.quiz || []).map(function (q) { return { q: q.q || '', options: q.options || [], answer: q.answer || 0, explain: q.explain || '' }; })
    });
  }
  function normalizeQuestion(item) {
    item = item || {};
    var opts = Array.isArray(item.options) ? item.options.slice(0, 4) : [];
    while (opts.length < 4) { opts.push(''); }
    var ans = Number(item.answer);
    if (!Number.isInteger(ans) || ans < 0 || ans > 3) { ans = 0; }
    return {
      q: String(item.q || '').trim(),
      options: opts.map(function (o) { return String(o || '').trim(); }),
      answer: ans,
      explain: String(item.explain || '').trim()
    };
  }

  var Store = {
    uid: uid,
    now: now,

    /* ----- حماية المعلم ----- */
    getTeacherAuthed: function () {
      if (!hasSession()) { return memoryAuth; }
      try { return sessionStorage.getItem(AUTH_KEY) === '1'; } catch (e) { return memoryAuth; }
    },
    setTeacherAuthed: function (v) {
      if (!hasSession()) { memoryAuth = !!v; return; }
      try { if (v) { sessionStorage.setItem(AUTH_KEY, '1'); } else { sessionStorage.removeItem(AUTH_KEY); } } catch (e) { memoryAuth = !!v; }
    },
    ensureTeacherPassword: function () {
      if (!hasStorage()) { return; }
      try { if (!localStorage.getItem(PW_KEY)) { localStorage.setItem(PW_KEY, hashStr(DEFAULT_PW)); } } catch (e) {}
    },
    getDefaultPassword: function () { return DEFAULT_PW; },
    isDefaultPassword: function () { return currentPasswordHash() === hashStr(DEFAULT_PW); },
    verifyPassword: function (pw) { return hashStr(String(pw || '')) === currentPasswordHash(); },
    setPassword: function (pw) {
      if (!hasStorage()) { return false; }
      try { localStorage.setItem(PW_KEY, hashStr(String(pw))); return true; } catch (e) { return false; }
    },

    /* ----- الملف الشخصي والوضع ----- */
    getProfile: function () { return load().profile; },
    setProfile: function (patch) {
      var s = load();
      s.profile = Object.assign({}, s.profile, patch || {});
      save(s);
      return s.profile;
    },
    getMode: function () { return load().mode; },
    setMode: function (mode) {
      var s = load();
      s.mode = mode === 'teacher' ? 'teacher' : 'student';
      save(s);
      return s.mode;
    },

    /* ----- المحاولات ----- */
    getAttempts: function () {
      return load().attempts.slice().sort(function (a, b) {
        return new Date(b.date) - new Date(a.date);
      });
    },
    getAttempt: function (id) {
      var list = load().attempts;
      for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
      return null;
    },
    addAttempt: function (attempt) {
      var s = load();
      var record = Object.assign({
        id: uid('att'),
        date: now(),
        certified: false,
        teacherNote: '',
        certifiedBy: '',
        certifiedDate: ''
      }, attempt);
      s.attempts.push(record);
      save(s);
      return record;
    },
    updateAttempt: function (id, patch) {
      var s = load();
      for (var i = 0; i < s.attempts.length; i++) {
        if (s.attempts[i].id === id) {
          s.attempts[i] = Object.assign({}, s.attempts[i], patch);
          save(s);
          return s.attempts[i];
        }
      }
      return null;
    },
    deleteAttempt: function (id) {
      var s = load();
      s.attempts = s.attempts.filter(function (a) { return a.id !== id; });
      save(s);
    },

    /* ----- الدروس (الأساس + التعديلات) ----- */
    getCategories: function () {
      return (global.TajweedData && global.TajweedData.categories) || [];
    },
    getLessons: function () {
      var base = (global.TajweedData && global.TajweedData.lessons) || [];
      var ov = load().overrides;
      var baseIds = {};
      var merged = base.map(function (l) {
        baseIds[l.id] = true;
        return ov[l.id] ? Object.assign({}, l, ov[l.id]) : l;
      });
      // الدروس المضافة من المعلم (غير الموجودة في الأساس)
      Object.keys(ov).forEach(function (id) {
        if (!baseIds[id]) { merged.push(ov[id]); }
      });
      return merged;
    },
    getLesson: function (id) {
      var list = this.getLessons();
      for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
      return null;
    },
    isCustom: function (id) {
      var base = (global.TajweedData && global.TajweedData.lessons) || [];
      return !base.some(function (l) { return l.id === id; });
    },
    isEdited: function (id) {
      return !!load().overrides[id] && !this.isCustom(id);
    },
    saveLesson: function (lesson) {
      if (!lesson || !lesson.id) { return null; }
      var s = load();
      s.overrides[lesson.id] = lesson;
      save(s);
      return lesson;
    },
    deleteLesson: function (id) {
      var s = load();
      delete s.overrides[id];
      save(s);
    },
    resetLesson: function (id) {
      // إعادة درس أساسي إلى نسخته الأصلية
      var s = load();
      delete s.overrides[id];
      save(s);
    },

    /* ----- إدارة أسئلة الدروس ----- */
    getLessonQuestions: function (lessonId) {
      var lesson = this.getLesson(lessonId);
      return lesson && Array.isArray(lesson.quiz) ? lesson.quiz.slice() : [];
    },
    saveLessonQuestions: function (lessonId, questions) {
      var lesson = this.getLesson(lessonId);
      if (!lesson) { return null; }
      var cleanQuiz = (Array.isArray(questions) ? questions : []).map(normalizeQuestion);
      var updated = Object.assign({}, lesson, { quiz: cleanQuiz });
      return this.saveLesson(updated);
    },
    addLessonQuestion: function (lessonId, questionItem) {
      var list = this.getLessonQuestions(lessonId);
      list.push(normalizeQuestion(questionItem));
      return this.saveLessonQuestions(lessonId, list);
    },
    updateLessonQuestion: function (lessonId, index, questionItem) {
      var list = this.getLessonQuestions(lessonId);
      if (index < 0 || index >= list.length) { return null; }
      list[index] = normalizeQuestion(questionItem);
      return this.saveLessonQuestions(lessonId, list);
    },
    deleteLessonQuestion: function (lessonId, index) {
      var list = this.getLessonQuestions(lessonId);
      if (index < 0 || index >= list.length) { return null; }
      list.splice(index, 1);
      return this.saveLessonQuestions(lessonId, list);
    },

    /* ----- النسخ الاحتياطي (JSON) ----- */
    buildBackup: function () {
      var s = load();
      return {
        app: 'tajweed-platform',
        version: 1,
        exportedAt: now(),
        profile: s.profile,
        attempts: s.attempts,
        lessons: this.getLessons()
      };
    },
    importBackup: function (data) {
      if (!data || typeof data !== 'object' || !Array.isArray(data.lessons)) { throw new Error('invalid-backup'); }
      data.lessons.forEach(function (l) {
        if (!l || !l.id || !Array.isArray(l.quiz)) { throw new Error('invalid-lesson'); }
      });
      var base = (global.TajweedData && global.TajweedData.lessons) || [];
      var baseMap = {};
      base.forEach(function (l) { baseMap[l.id] = l; });
      var s = load();
      var ov = {};
      data.lessons.forEach(function (l) {
        // لا يُخزَّن كتعديل إلا الدرس المختلف فعليًا عن الأصل أو المضاف حديثًا
        if (!baseMap[l.id] || canonLesson(baseMap[l.id]) !== canonLesson(l)) { ov[l.id] = l; }
      });
      s.overrides = ov;
      if (Array.isArray(data.attempts)) { s.attempts = data.attempts; }
      if (data.profile && typeof data.profile === 'object') { s.profile = Object.assign({}, s.profile, data.profile); }
      save(s);
      return true;
    },

    /* ----- إعادة الضبط الكامل ----- */
    resetAll: function () {
      if (hasStorage()) { try { localStorage.removeItem(KEY); localStorage.removeItem(PW_KEY); } catch (e) {} }
      if (hasSession()) { try { sessionStorage.removeItem(AUTH_KEY); } catch (e) {} }
      memoryAuth = false;
      memory = defaults();
    }
  };

  global.Store = Store;
  if (typeof module !== 'undefined' && module.exports) { module.exports = Store; }
})(typeof window !== 'undefined' ? window : globalThis);