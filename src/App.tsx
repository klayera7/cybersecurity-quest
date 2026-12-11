import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  Activity, ArrowLeft, ArrowRight, Award, BookOpen, Bookmark, Check, CheckCircle2,
  ChevronDown, ChevronUp, ClipboardCheck, Clock, Code2, Download, FileUp, Flame,
  GitBranch, Globe, Home, KeyRound, Layers, LayoutGrid, ListFilter, LockKeyhole, Moon, Network,
  Play, RotateCcw, Search, SearchCheck, Server, Settings, Shield, Sparkles, Star, Sun,
  Target, Timer, TrendingUp, Trophy, UserRound, Wifi, Bug, X, Zap,
  type LucideIcon,
} from 'lucide-react';
import { languageOptions, t, topicName } from './i18n';
import taxonomy from './data/taxonomy.json';
import LanguagePicker from './components/LanguagePicker';
import type { Locale, Question, QuestionTranslation, SessionConfig, StoredProgress, ThemeMode } from './types';

type Page = 'home' | 'setup' | 'session' | 'results' | 'stats' | 'mistakes' | 'favorites' | 'marked' | 'profile';
type Result = { questions: Question[]; answers: Record<string, string>; correct: number; elapsed: number; review: string[] };
type ActiveSession = { questions: Question[]; answers: Record<string, string>; confirmed: string[]; review: string[]; orders: Record<string, string[]>; index: number; startedAt: number; config: SessionConfig };

const { default: rawQuestions } = await import('./data/questoes.json');
const questions = rawQuestions as Question[];
const topics = taxonomy.topics;
const questionTranslationLoaders = import.meta.glob<{ default: Record<string, QuestionTranslation> }>('./data/i18n/*/questoes.json');
const emptyConfig: SessionConfig = {
  count: 10, mode: 'practice', timed: false, minutes: 20, shuffleOptions: true,
  subjects: [], banks: [], years: [], certifications: [], difficulties: [], types: [], onlyMistakes: false, onlyUnanswered: false, query: '',
};
const blankProgress: StoredProgress = {
  answers: {}, answerLog: [], favorites: [], mistakes: [], reviewIds: [], sessions: [],
  streakBest: 0, xp: 0, dailyGoal: 20, config: emptyConfig, theme: 'system', locale: 'pt-BR',
};
const trueFalseKeys: Record<Locale, [string,string]> = { 'pt-BR':['C','E'], en:['T','F'], es:['C','F'], 'zh-CN':['1','2'], fr:['V','F'] };
const validLocales = languageOptions.map((option) => option.locale);
const browserLocale = (): Locale => {
  const lang = typeof navigator === 'undefined' ? 'pt-BR' : navigator.language.toLowerCase();
  if (lang.startsWith('en')) return 'en';
  if (lang.startsWith('es')) return 'es';
  if (lang.startsWith('zh')) return 'zh-CN';
  if (lang.startsWith('fr')) return 'fr';
  return 'pt-BR';
};
const normalizeLocale = (locale: unknown): Locale => locale === 'en-US' ? 'en' : validLocales.includes(locale as Locale) ? locale as Locale : 'pt-BR';
const knownIds = new Set(questions.map((q) => q.id));
const matchesQuestion = (q: Question, config: SessionConfig, progress: StoredProgress, translations: Record<string, QuestionTranslation>, locale: Locale, ignoreSubjects = false) => {
  if (!ignoreSubjects && config.subjects.length && !config.subjects.includes(q.assunto)) return false;
  if (config.banks.length && (!q.banca || !config.banks.includes(q.banca))) return false;
  if (config.years.length && (!q.ano || !config.years.includes(String(q.ano)))) return false;
  if (config.certifications.length && (!q.certificacao || !config.certifications.includes(q.certificacao))) return false;
  if (config.difficulties.length && !config.difficulties.includes(q.dificuldade)) return false;
  if (config.types.length && !config.types.includes(q.tipo)) return false;
  if (config.onlyMistakes && !progress.mistakes.includes(q.id)) return false;
  if (config.onlyUnanswered && progress.answers[q.id]) return false;
  const search = config.query.trim().toLocaleLowerCase();
  if (search) {
    const translated = translations[q.id];
    const searchable = `${q.enunciado} ${q.alternativas.join(' ')} ${q.explicacao} ${translated?.enunciado ?? ''} ${translated?.alternativas.join(' ') ?? ''} ${translated?.explicacao ?? ''} ${topicName(locale,q.assunto)} ${q.tags.join(' ')}`.toLocaleLowerCase();
    if (!searchable.includes(search)) return false;
  }
  return true;
};
const sanitizeProgress = (value: Record<string, unknown>): StoredProgress => {
  const config = value.config && typeof value.config === 'object' ? value.config as Record<string, unknown> : {};
  const validIds = (input: unknown) => Array.isArray(input) ? [...new Set(input.filter((id): id is string => typeof id === 'string' && knownIds.has(id)))] : [];
  const answerEntries = value.answers && typeof value.answers === 'object' ? Object.entries(value.answers as Record<string, unknown>) : [];
  const answers = Object.fromEntries(answerEntries.filter(([id, answer]) => knownIds.has(id) && !!answer && typeof answer === 'object' && typeof (answer as { correct?: unknown }).correct === 'boolean' && typeof (answer as { at?: unknown }).at === 'string').map(([id, answer]) => [id, { correct: (answer as { correct: boolean }).correct, at: (answer as { at: string }).at }]));
  const answerLog = Array.isArray(value.answerLog) ? value.answerLog.filter((item): item is StoredProgress['answerLog'][number] => !!item && typeof item === 'object' && knownIds.has(String((item as { id?: unknown }).id)) && typeof (item as { correct?: unknown }).correct === 'boolean' && typeof (item as { at?: unknown }).at === 'string' && Number.isFinite(Date.parse((item as { at: string }).at))).slice(-10000) : [];
  const sessions = Array.isArray(value.sessions) ? value.sessions.filter((item): item is StoredProgress['sessions'][number] => !!item && typeof item === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String((item as { date?: unknown }).date)) && typeof (item as { correct?: unknown }).correct === 'number' && Number.isFinite((item as { correct: number }).correct) && typeof (item as { total?: unknown }).total === 'number' && Number.isFinite((item as { total: number }).total) && typeof (item as { seconds?: unknown }).seconds === 'number' && Number.isFinite((item as { seconds: number }).seconds) && typeof (item as { subject?: unknown }).subject === 'string').slice(-3000) : [];
  const types = ['multiple-choice', 'true-false'];
  const difficulties = ['fácil', 'médio', 'difícil'];
  const configArray = (input: unknown, allowed: string[]) => Array.isArray(input) ? input.filter((item): item is string => typeof item === 'string' && allowed.includes(item)) : [];
  return {
    ...blankProgress, answers, answerLog, sessions,
    favorites: validIds(value.favorites), mistakes: validIds(value.mistakes), reviewIds: validIds(value.reviewIds),
    xp: typeof value.xp === 'number' && Number.isFinite(value.xp) ? Math.max(0, Math.min(1_000_000_000, value.xp)) : 0,
    streakBest: typeof value.streakBest === 'number' && Number.isFinite(value.streakBest) ? Math.max(0, Math.min(10000, value.streakBest)) : 0,
    dailyGoal: typeof value.dailyGoal === 'number' && Number.isFinite(value.dailyGoal) ? Math.max(1, Math.min(100, value.dailyGoal)) : blankProgress.dailyGoal,
    theme: ['system','light','dark'].includes(String(value.theme)) ? value.theme as ThemeMode : 'system',
    locale: normalizeLocale(value.locale),
    config: {
      ...emptyConfig,
      count: typeof config.count === 'number' && Number.isFinite(config.count) ? Math.max(1, Math.min(100, config.count)) : emptyConfig.count,
      mode: config.mode === 'exam' ? 'exam' : 'practice',
      timed: config.timed === true, minutes: typeof config.minutes === 'number' && Number.isFinite(config.minutes) ? Math.max(1, Math.min(240, config.minutes)) : emptyConfig.minutes,
      shuffleOptions: config.shuffleOptions !== false,
      subjects: configArray(config.subjects, [...new Set(questions.map((q) => q.assunto))]),
      banks: configArray(config.banks, [...new Set(questions.flatMap((q) => q.banca ? [q.banca] : []))]),
      years: configArray(config.years, [...new Set(questions.flatMap((q) => q.ano ? [String(q.ano)] : []))]),
      certifications: configArray(config.certifications, [...new Set(questions.flatMap((q) => q.certificacao ? [q.certificacao] : []))]),
      difficulties: configArray(config.difficulties, difficulties), types: configArray(config.types, types),
      onlyMistakes: config.onlyMistakes === true, onlyUnanswered: config.onlyUnanswered === true,
      query: typeof config.query === 'string' ? config.query.slice(0, 200) : '',
    },
  };
};
const formatNumber = (locale:Locale, value:number) => new Intl.NumberFormat(locale).format(value);
const formatTime = (seconds: number, locale:Locale) => `${new Intl.NumberFormat(locale,{minimumIntegerDigits:2,useGrouping:false}).format(Math.floor(seconds / 60))}:${new Intl.NumberFormat(locale,{minimumIntegerDigits:2,useGrouping:false}).format(Math.floor(seconds % 60))}`;
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const countDayStreak = (days: string[], reference = new Date()) => {
  const studied = new Set(days);
  const cursor = new Date(reference); cursor.setHours(0,0,0,0);
  if (!studied.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (studied.has(dayKey(cursor))) { count++; cursor.setDate(cursor.getDate() - 1); }
  return count;
};
const fisherYates = <T,>(input: T[]) => {
  const items = [...input];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};
const safeProgress = (): StoredProgress => {
  try {
    const saved = localStorage.getItem('netsec-progress-v1');
    if (!saved) return { ...blankProgress, locale: browserLocale() };
    const parsed = JSON.parse(saved);
    return sanitizeProgress(parsed);
  } catch { return { ...blankProgress, locale: browserLocale() }; }
};
const typeName = (locale: Locale, type: string) => type === 'true-false' ? t(locale, 'trueFalse') : t(locale, 'multiple');
const difficultyName = (locale: Locale, difficulty: Question['dificuldade']) => difficulty === 'fácil' ? t(locale,'easy') : difficulty === 'médio' ? t(locale,'medium') : t(locale,'hard');

export default function App() {
  const [progress, setProgress] = useState<StoredProgress>(safeProgress);
  const [page, setPage] = useState<Page>('home');
  const [config, setConfig] = useState<SessionConfig>(() => ({ ...emptyConfig, ...safeProgress().config }));
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [questionTranslations, setQuestionTranslations] = useState<Record<string, QuestionTranslation>>({});
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
  const [now, setNow] = useState(Date.now());
  const [searchText, setSearchText] = useState('');
  const [notice, setNotice] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const locale = progress.locale;
  const themeMode = progress.theme;
  const resolvedDark = themeMode === 'dark' || (themeMode === 'system' && systemDark);
  const elapsed = session ? Math.floor((now - session.startedAt) / 1000) : 0;
  const remaining = session?.config.timed ? Math.max(0, session.config.minutes * 60 - elapsed) : null;

  useEffect(() => {
    try { localStorage.setItem('netsec-progress-v1', JSON.stringify(progress)); localStorage.setItem('netsec-theme', progress.theme); } catch { /* Local progress is best-effort when storage is disabled/full. */ }
    document.documentElement.dataset.theme = resolvedDark ? 'dark' : 'light';
    document.documentElement.lang = progress.locale;
  }, [progress, resolvedDark]);

  useEffect(() => {
    if (themeMode !== 'system') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const update = () => setSystemDark(media.matches);
    setSystemDark(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [themeMode]);

  useEffect(() => {
    if (locale === 'pt-BR') { setQuestionTranslations({}); return; }
    const loader = questionTranslationLoaders[`./data/i18n/${locale}/questoes.json`];
    let active = true;
    if (!loader) { setQuestionTranslations({}); return; }
    loader().then((module) => { if (active) setQuestionTranslations(module.default); }).catch(() => { if (active) setQuestionTranslations({}); });
    return () => { active = false; };
  }, [locale]);

  useEffect(() => {
    if (page !== 'session') return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [page]);

  const availableSubjects = useMemo(() => topics.map((topic) => topic.label), []);
  const allSubjectCounts = useMemo(() => Object.fromEntries(availableSubjects.map((subject) => [subject, questions.filter((q) => q.assunto === subject).length])), [availableSubjects]);
  const availableBanks = useMemo(() => [...new Set(questions.flatMap((q) => q.banca ? [q.banca] : []))].sort(), []);
  const availableYears = useMemo(() => [...new Set(questions.flatMap((q) => q.ano ? [String(q.ano)] : []))].sort((a,b)=>Number(b)-Number(a)), []);
  const availableCertifications = useMemo(() => [...new Set(questions.flatMap((q) => q.certificacao ? [q.certificacao] : []))].sort(), []);
  const answeredCount = progress.answerLog.length;
  const accuracy = answeredCount ? Math.round((progress.answerLog.filter((a) => a.correct).length / answeredCount) * 100) : 0;
  const studyDays = [...new Set(progress.sessions.map((s) => s.date))].sort().reverse();
  const currentStreak = useMemo(() => countDayStreak(studyDays), [studyDays]);

  const filteredCount = useMemo(() => questions.filter((q) => matchesQuestion(q, config, progress, questionTranslations, locale)).length, [config, progress, questionTranslations, locale]);
  const subjectCounts = useMemo(() => Object.fromEntries(availableSubjects.map((subject) => [subject, questions.filter((q) => q.assunto === subject && matchesQuestion(q, config, progress, questionTranslations, locale, true)).length])), [availableSubjects, config, progress, questionTranslations, locale]);

  const startSession = (overrides: Partial<SessionConfig> = {}, requestedIds?: string[]) => {
    const chosenConfig = { ...config, ...overrides };
    let pool = questions.filter((q) => (!requestedIds || requestedIds.includes(q.id)) && matchesQuestion(q, chosenConfig, progress, questionTranslations, locale));
    if (!pool.length) {
      setNotice(t(locale, 'noQuestions'));
      return;
    }
    pool = fisherYates(pool).slice(0, Math.min(chosenConfig.count, pool.length));
    const orders: Record<string, string[]> = {};
    for (const q of pool) orders[q.id] = chosenConfig.shuffleOptions && q.tipo === 'multiple-choice' ? fisherYates(q.alternativas) : q.alternativas;
    setConfig(chosenConfig);
    setProgress((p) => ({ ...p, config: chosenConfig }));
    setSession({ questions: pool, answers: {}, confirmed: [], review: [], orders, index: 0, startedAt: Date.now(), config: chosenConfig });
    setResult(null); setNow(Date.now()); setPage('session'); setNotice('');
  };

  const finishSession = () => {
    if (!session) return;
    const correct = session.questions.filter((q) => session.answers[q.id] === q.gabarito).length;
    const sessionResult: Result = { questions: session.questions, answers: session.answers, correct, elapsed, review: session.review };
    setResult(sessionResult);
    const at = new Date().toISOString();
    const day = dayKey(new Date());
    const newLog = session.questions.filter((q) => session.answers[q.id]).map((q) => ({ id: q.id, correct: session.answers[q.id] === q.gabarito, at }));
    const nextMistakes = new Set(progress.mistakes);
    for (const q of session.questions) {
      if (!session.answers[q.id]) continue;
      if (session.answers[q.id] === q.gabarito) nextMistakes.delete(q.id); else nextMistakes.add(q.id);
    }
    const subject = session.config.subjects.length === 1 ? session.config.subjects[0] : t(locale,'general');
    const sessions = [...progress.sessions, { date: day, correct, total: session.questions.filter((q) => session.answers[q.id]).length, seconds: elapsed, subject }];
    const lastLog = [...progress.answerLog, ...newLog];
    let correctRun = 0;
    for (let i = lastLog.length - 1; i >= 0 && lastLog[i].correct; i--) correctRun++;
    const uniqueDays = [...new Set(sessions.map((s) => s.date))].sort().reverse();
    const streak = countDayStreak(uniqueDays);
    const answers = { ...progress.answers };
    for (const q of session.questions) if (session.answers[q.id]) answers[q.id] = { correct: session.answers[q.id] === q.gabarito, at };
    setProgress((p) => ({
      ...p, answers, sessions, answerLog: lastLog, mistakes: [...nextMistakes], reviewIds: [...new Set([...p.reviewIds, ...session.review])],
      xp: p.xp + correct * 10, streakBest: Math.max(p.streakBest, streak),
    }));
    setSession(null); setPage('results');
    if (correctRun >= 10 && progress.answerLog.length < 10) setNotice(`${t(locale, 'achievement')}: ${t(locale, 'achievementStreak')}`);
    else if (answeredCount + newLog.length >= 100 && answeredCount < 100) setNotice(`${t(locale, 'achievement')}: ${t(locale, 'achievement100')}`);
  };

  useEffect(() => {
    if (page === 'session' && session?.config.timed && remaining === 0) finishSession();
    // The timer is intentionally keyed to elapsed seconds, not the changing session object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, remaining]);

  const toggleProgressList = (key: 'favorites' | 'reviewIds', id: string) => setProgress((p) => ({
    ...p, [key]: p[key].includes(id) ? p[key].filter((x) => x !== id) : [...p[key], id],
  }));

  useEffect(() => {
    if (page !== 'session' || !session) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
      const q = session.questions[session.index];
      if (!q) return;
      const confirmed = session.confirmed.includes(q.id);
      if (event.key === 'ArrowLeft') { event.preventDefault(); setSession((s) => s && ({ ...s, index: Math.max(0, s.index - 1) })); }
      if (event.key === 'ArrowRight' && confirmed) { event.preventDefault(); setSession((s) => s && ({ ...s, index: Math.min(s.questions.length - 1, s.index + 1) })); }
      if (event.key === 'Enter') { event.preventDefault(); if (confirmed) { if (session.index === session.questions.length - 1) finishSession(); else setSession((s) => s && ({ ...s, index: s.index + 1 })); } else saveConfirmedAnswer(q); }
      if (!confirmed) {
        const keys = q.tipo === 'true-false' ? trueFalseKeys[locale].map((key)=>key.toLowerCase()) : ['a', 'b', 'c', 'd', 'e'];
        const keyIndex = keys.indexOf(event.key.toLowerCase());
        const options = session.orders[q.id] ?? q.alternativas;
        if (keyIndex >= 0 && options[keyIndex]) setSession((s) => s && ({ ...s, answers: { ...s.answers, [q.id]: options[keyIndex] } }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // finishSession and current session are captured for this active question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, session]);

  const saveConfirmedAnswer = (q: Question) => {
    if (!session || !session.answers[q.id]) { setNotice(t(locale, 'choose')); return; }
    setSession((s) => s && ({ ...s, confirmed: [...new Set([...s.confirmed, q.id])] }));
    if (session.config.mode === 'practice') {
      const correct = session.answers[q.id] === q.gabarito;
      setProgress((p) => ({
        ...p, answers: { ...p.answers, [q.id]: { correct, at: new Date().toISOString() } },
        mistakes: correct ? p.mistakes.filter((id) => id !== q.id) : [...new Set([...p.mistakes, q.id])],
      }));
    }
    setNotice('');
  };

  const updateConfig = <K extends keyof SessionConfig>(key: K, value: SessionConfig[K]) => setConfig((c) => ({ ...c, [key]: value }));
  const toggleFilter = (key: 'subjects' | 'banks' | 'years' | 'certifications' | 'difficulties' | 'types', value: string) => setConfig((c) => ({
    ...c, [key]: c[key].includes(value) ? c[key].filter((v) => v !== value) : [...c[key], value],
  }));
  const exportProgress = () => {
    const blob = new Blob([JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), progress }, null, 2)], { type: 'application/json' });
    const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'netsec-quest-progresso.json'; link.click(); URL.revokeObjectURL(link.href);
    setNotice(t(locale, 'exportDone'));
  };
  const importProgress = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new Error('too large');
      const payload = JSON.parse(await file.text());
      const data = payload.progress ?? payload;
      if (!data || typeof data !== 'object' || !Array.isArray(data.favorites) || !Array.isArray(data.mistakes) || !data.answers || typeof data.answers !== 'object') throw new Error('invalid');
      setProgress(sanitizeProgress(data));
      setNotice(t(locale, 'imported')); setImportOpen(false);
    } catch { setNotice(t(locale,'invalidImport')); }
    if (importInput.current) importInput.current.value = '';
  };

  const nav = [
    { page: 'home' as Page, text: t(locale, 'navHome'), Icon: Home },
    { page: 'setup' as Page, text: t(locale, 'navTrain'), Icon: Play },
    { page: 'stats' as Page, text: t(locale, 'navStats'), Icon: Activity },
    { page: 'mistakes' as Page, text: t(locale, 'navMistakes'), Icon: RotateCcw },
    { page: 'profile' as Page, text: t(locale, 'profile'), Icon: UserRound },
  ];
  const goTrain = (subject?: string) => {
    setConfig((c) => ({ ...c, subjects: subject ? [subject] : [], query: '' }));
    setPage('setup');
  };
  const navActive = (target: Page) => target === 'mistakes' ? ['mistakes','favorites','marked'].includes(page) : page === target || (target === 'setup' && page === 'session');
  const toggleTheme = () => setProgress((p) => ({ ...p, theme: resolvedDark ? 'light' : 'dark' }));

  return <div className="app-shell">
    <main className="main-area">
      <header className="topbar">
        <button className="brand top-brand" onClick={() => setPage('home')} aria-label={t(locale,'navHome')}><span className="brand-mark"><Network size={20}/></span><span><b>netsec<span>quest</span></b><small>{t(locale,'tagline')}</small></span></button>
        <nav className="desktop-nav" aria-label={t(locale,'mainNavigation')}>{nav.map(({ page: target, text, Icon })=><button key={target} className={navActive(target)?'active':''} onClick={()=>setPage(target)}><Icon size={17}/><span>{text}</span>{target==='mistakes'&&progress.mistakes.length>0&&<em>{progress.mistakes.length}</em>}</button>)}</nav>
        <div className="top-search"><Search size={17} /><input value={searchText} onChange={(e) => setSearchText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { updateConfig('query', searchText); setPage('setup'); } }} placeholder={t(locale, 'searchPlaceholder')} aria-label={t(locale, 'search')} /><kbd>↵</kbd></div>
        <div className="top-controls">
          <LanguagePicker locale={locale} onChange={(next)=>setProgress((p)=>({...p,locale:next}))}/>
          <button className="theme-toggle" type="button" title={t(locale,'toggleTheme')} aria-label={t(locale,'toggleTheme')} onClick={toggleTheme}><span className="theme-icon-wrap">{resolvedDark?<Moon className="theme-icon moon" size={19}/>:<Sun className="theme-icon sun" size={19}/>}</span></button>
        </div>
      </header>

      {notice && <div className="toast" role="status"><CheckCircle2 size={16} />{notice}<button onClick={() => setNotice('')} aria-label={t(locale, 'close')}><X size={15} /></button></div>}

      <div className="page-content">
        {page === 'home' && <HomePage locale={locale} progress={progress} accuracy={accuracy} currentStreak={currentStreak} answeredCount={answeredCount} subjects={availableSubjects} subjectCounts={allSubjectCounts} onQuick={() => startSession({ ...emptyConfig, count: 10 })} onExam={() => { setConfig({ ...emptyConfig, mode: 'exam', count: 30, timed: true, minutes: 60 }); setPage('setup'); }} onSubject={goTrain} onSetup={() => setPage('setup')} onMistakes={() => progress.mistakes.length ? startSession({ ...emptyConfig, onlyMistakes: true, count: progress.mistakes.length }) : setPage('mistakes')} />}
        {page === 'setup' && <SetupPage locale={locale} config={config} subjects={availableSubjects} subjectCounts={subjectCounts} banks={availableBanks} years={availableYears} certifications={availableCertifications} count={filteredCount} onUpdate={updateConfig} onToggle={toggleFilter} onStart={() => startSession()} onReset={() => setConfig(emptyConfig)} />}
        {page === 'session' && session && <SessionPage locale={locale} session={session} translations={questionTranslations} elapsed={elapsed} remaining={remaining} favorites={progress.favorites} onSelect={(value) => setSession((s) => s && !s.confirmed.includes(s.questions[s.index].id) ? ({ ...s, answers: { ...s.answers, [s.questions[s.index].id]: value } }) : s)} onConfirm={() => saveConfirmedAnswer(session.questions[session.index])} onMove={(index) => setSession((s) => s && ({ ...s, index }))} onFinish={finishSession} onToggleReview={(id) => setSession((s) => s && ({ ...s, review: s.review.includes(id) ? s.review.filter((x) => x !== id) : [...s.review, id] }))} onToggleFavorite={(id) => toggleProgressList('favorites', id)} />}
        {page === 'results' && result && <ResultsPage locale={locale} result={result} translations={questionTranslations} onRetry={() => startSession({ ...emptyConfig, count: Math.max(1, result.questions.filter((q) => result.answers[q.id] !== q.gabarito).length), onlyMistakes: true }, result.questions.filter((q) => result.answers[q.id] !== q.gabarito).map((q) => q.id))} onHome={() => setPage('home')} />}
        {page === 'stats' && <StatsPage locale={locale} progress={progress} accuracy={accuracy} answeredCount={answeredCount} currentStreak={currentStreak} onDailyGoal={(value) => { setProgress((p) => ({ ...p, dailyGoal: value })); setNotice(t(locale, 'goalSaved')); }} onExport={exportProgress} onImport={() => setImportOpen(true)} />}
        {['mistakes','favorites','marked'].includes(page) && <CollectionPage locale={locale} page={page as 'mistakes'|'favorites'|'marked'} translations={questionTranslations} progress={progress} onNavigate={setPage} onStart={(ids) => startSession({ ...emptyConfig, onlyMistakes: page === 'mistakes', count: ids.length }, ids)} onToggle={(id) => page==='favorites'?toggleProgressList('favorites',id):page==='marked'?toggleProgressList('reviewIds',id):setProgress((p)=>({...p,mistakes:p.mistakes.filter((x)=>x!==id)}))} />}
        {page === 'profile' && <ProfilePage locale={locale} progress={progress} onTheme={(theme)=>setProgress((p)=>({...p,theme}))} onLocale={(next)=>setProgress((p)=>({...p,locale:next}))} onGoal={(dailyGoal)=>setProgress((p)=>({...p,dailyGoal}))} onExport={exportProgress} onImport={()=>setImportOpen(true)} />}
      </div>
      <footer className="page-footer"><span>NETSEC QUEST <i>•</i> {t(locale,'footerTagline')}</span><button onClick={exportProgress}><Download size={14} /> {t(locale, 'export')}</button></footer>
    </main>
    <nav className="mobile-nav" aria-label={t(locale,'mainNavigation')}>{nav.map(({ page: target, text, Icon }) => <button key={target} className={navActive(target) ? 'active' : ''} onClick={() => setPage(target)}><Icon size={19} /><span>{text}</span></button>)}</nav>
    {importOpen && <div className="modal-backdrop" role="presentation" onClick={() => setImportOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="import-title" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setImportOpen(false)} aria-label={t(locale, 'close')}><X size={18} /></button><div className="modal-icon"><FileUp size={22} /></div><h2 id="import-title">{t(locale, 'importProgress')}</h2><p>{t(locale,'selectJson')}</p><input ref={importInput} type="file" accept="application/json,.json" onChange={(e) => void importProgress(e.target.files?.[0])} /><div className="modal-actions"><button className="button secondary" onClick={() => setImportOpen(false)}>{t(locale, 'cancel')}</button></div></div></div>}
  </div>;
}

const topicIconMap: Record<string, LucideIcon> = { Network, Server, Activity, Layers, Globe, GitBranch, Wifi, Shield, Bug, KeyRound, LockKeyhole, Code2, SearchCheck, ClipboardCheck };

function HomePage({ locale, progress, accuracy, currentStreak, answeredCount, subjects, subjectCounts, onQuick, onExam, onSubject, onSetup, onMistakes }: {
  locale: Locale; progress: StoredProgress; accuracy: number; currentStreak: number; answeredCount: number; subjects: string[]; subjectCounts:Record<string,number>;
  onQuick: () => void; onExam: () => void; onSubject: (s: string) => void; onSetup: () => void; onMistakes: () => void;
}) {
  const xpLevel = Math.floor(progress.xp / 500) + 1;
  const dailyAnswered = progress.answerLog.filter((a) => new Date(a.at).toDateString() === new Date().toDateString()).length;
  return <>
    <div className="welcome-row"><div><div className="eyebrow"><span className="pulse-dot" /> {t(locale, 'heroKicker')}</div><h1>{t(locale, 'heroTitle').split('\n')[0]}<br /><span>{t(locale, 'heroTitle').split('\n')[1]}</span></h1><p>{t(locale, 'heroText')}</p><div className="hero-actions"><button className="button primary" onClick={onQuick}><Play size={16} fill="currentColor" /> {t(locale, 'quick')} <ArrowRight size={16} /></button><button className="button ghost-light" onClick={onExam}><Timer size={16} /> {t(locale, 'exam')}</button></div></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="orbit orbit-c"/><div className="hero-core"><Shield size={56} strokeWidth={1.2}/><span>{t(locale,'heroArt')}</span></div><span className="node node-a"/><span className="node node-b"/><span className="node node-c"/><span className="node node-d"/><div className="hero-chip chip-a">TCP/IP</div><div className="hero-chip chip-b">{t(locale,'zeroTrust')}</div><div className="hero-chip chip-c">{formatNumber(locale,progress.xp)} XP</div></div>
    </div>
    <div className="metric-grid">
      <Metric icon={<Target size={17}/>} label={t(locale,'goal')} value={`${dailyAnswered}/${progress.dailyGoal}`} suffix={t(locale,'today')} color="cyan" progress={Math.min(100, dailyAnswered / progress.dailyGoal * 100)} />
      <Metric icon={<CheckCircle2 size={17}/>} label={t(locale,'accuracy')} value={`${accuracy}%`} suffix={`${answeredCount} ${t(locale,'answered').toLowerCase()}`} color="green" />
      <Metric icon={<Flame size={17}/>} label={t(locale,'streak')} value={`${currentStreak}`} suffix={t(locale,'questions')} color="orange" />
      <Metric icon={<Zap size={17}/>} label={`${t(locale,'level')} ${xpLevel}`} value={`${progress.xp}`} suffix={t(locale,'xp')} color="violet" />
    </div>
    <div className="section-heading"><div><span className="eyebrow">{t(locale,'clickTitle')}</span><h2>{t(locale,'chooseNext')}</h2></div><button className="text-button" onClick={onSetup}>{t(locale,'configure')} <ArrowRight size={15}/></button></div>
    <div className="quick-grid">
      <button className="quick-card quick-cyan" onClick={onQuick}><span className="quick-icon"><Zap size={20}/></span><span><b>{t(locale,'quick')}</b><small>{t(locale,'quickSubtitle')}</small></span><ArrowRight size={18}/></button>
      <button className="quick-card quick-purple" onClick={onExam}><span className="quick-icon"><Clock size={20}/></span><span><b>{t(locale,'exam')}</b><small>{t(locale,'examSubtitle')}</small></span><ArrowRight size={18}/></button>
      <button className="quick-card quick-green" onClick={() => onSubject(subjects.find((s) => s.includes('Segurança')) ?? subjects[0])}><span className="quick-icon"><Shield size={20}/></span><span><b>{t(locale,'subjects')}</b><small>{t(locale,'focusSubtitle')}</small></span><ArrowRight size={18}/></button>
      <button className="quick-card quick-orange" onClick={onMistakes}><span className="quick-icon"><RotateCcw size={20}/></span><span><b>{t(locale,'mistakes')}</b><small>{progress.mistakes.length} {t(locale,'mistakeCount')}</small></span><ArrowRight size={18}/></button>
    </div>
    <div className="section-heading subject-heading"><div><span className="eyebrow">{t(locale,'learningMap')}</span><h2>{t(locale,'exploreTopics')}</h2></div><span className="subtle">{subjects.length} {t(locale,'availableAreas')}</span></div>
    <div className="topic-grid">{subjects.map((subject) => {
      const meta = topics.find((topic) => topic.label === subject);
      const Icon = topicIconMap[meta?.icon ?? 'Network'] ?? Network;
      const count = subjectCounts[subject] ?? 0;
      return <button className={`topic-card topic-${meta?.accent ?? 'cyan'}`} key={subject} onClick={() => onSubject(subject)}><span className="topic-icon"><Icon size={19}/></span><span className="topic-copy"><span className="topic-name">{topicName(locale,subject)}</span><span className="topic-subtitle">{t(locale,'questions')}</span></span><span className="topic-count">{formatNumber(locale,count)}</span></button>;
    })}</div>
    <div className="home-bottom-row"><div className="achievement-card"><div className="achievement-symbol"><Trophy size={20}/></div><div><span className="eyebrow">{t(locale,'achievements')}</span><h3>{progress.xp >= 1000 ? t(locale,'levelAdvanced') : t(locale,'levelGrowing')}</h3><p>{answeredCount >= 100 ? t(locale,'achievement100') : `${t(locale,'achievement100')} · ${Math.max(0,100-answeredCount)}`}</p></div><div className="achievement-ring"><Award size={21}/></div></div><div className="goal-card"><div className="goal-top"><span><Target size={17}/> {t(locale,'dailyTarget')}</span><b>{dailyAnswered}/{progress.dailyGoal}</b></div><div className="goal-track"><i style={{width:`${Math.min(100,dailyAnswered/progress.dailyGoal*100)}%`}}/></div><small>{dailyAnswered >= progress.dailyGoal ? t(locale,'goalComplete') : `${Math.max(0,progress.dailyGoal-dailyAnswered)} ${t(locale,'goalRemaining')}`}</small></div></div>
  </>;
}

function Metric({ icon, label, value, suffix, color, progress }: { icon: ReactNode; label: string; value: string; suffix: string; color: string; progress?: number }) {
  return <div className="metric-card"><div className="metric-label"><span className={`metric-icon ${color}`}>{icon}</span><span>{label}</span></div><div className="metric-value">{value}</div><div className="metric-foot">{progress !== undefined ? <span className="mini-track"><i style={{width:`${progress}%`}}/></span> : <span className={`metric-spark ${color}`}><TrendingUp size={13}/></span>}<small>{suffix}</small></div></div>;
}

function SetupPage({ locale, config, subjects, subjectCounts, banks, years, certifications, count, onUpdate, onToggle, onStart, onReset }: { locale: Locale; config: SessionConfig; subjects: string[]; subjectCounts: Record<string,number>; banks:string[]; years:string[]; certifications:string[]; count: number; onUpdate: <K extends keyof SessionConfig>(key: K, value: SessionConfig[K]) => void; onToggle: (key: 'subjects'|'banks'|'years'|'certifications'|'difficulties'|'types', value: string) => void; onStart: () => void; onReset: () => void }) {
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const chip = (title: string, key: 'subjects'|'banks'|'years'|'certifications'|'difficulties'|'types', options: string[], selected: string[], display?: (v: string) => string, counts?: Record<string,number>, expandable=false) => {
    const visible = expandable && !showAllSubjects ? options.slice(0, 8) : options;
    return <div className="filter-group"><h4>{title}</h4><div className="filter-chips">{key==='subjects'&&<button className={`filter-chip filter-clear ${selected.length===0?'selected':''}`} aria-pressed={selected.length===0} onClick={()=>onUpdate('subjects',[])}>{t(locale,'all')}</button>}{visible.map((option) => <button key={option} aria-pressed={selected.includes(option)} className={`filter-chip ${selected.includes(option) ? 'selected' : ''}`} onClick={() => onToggle(key, option)}><span>{display ? display(option) : option}</span>{counts&&<b>{counts[option]??0}</b>}</button>)}</div>{expandable&&options.length>8&&<button className="show-more" onClick={()=>setShowAllSubjects((v)=>!v)}>{showAllSubjects?t(locale,'showLess'):t(locale,'showMore')}</button>}</div>;
  };
  const difficultyValues = ['fácil','médio','difícil'];
  const typeValues = ['multiple-choice','true-false'];
  return <div className="setup-wrap"><div className="page-title-row"><div><div className="eyebrow">{t(locale,'setupKicker')}</div><h1>{t(locale,'setupTitle')}</h1><p>{t(locale,'setupText')}</p></div><button className="button secondary" onClick={onReset}><RotateCcw size={15}/> {t(locale,'clearFilters')}</button></div>
    <div className="setup-layout"><section className="setup-panel"><div className="setup-panel-title"><span className="panel-number">01</span><div><h3>{t(locale,'formatTitle')}</h3><p>{t(locale,'setPace')}</p></div></div>
      <div className="field-row"><label className="field-label">{t(locale,'amount')}<span className="input-number-wrap"><input type="number" min="1" max="100" value={config.count} onChange={(e) => onUpdate('count', Math.max(1,Math.min(100,Number(e.target.value)||1)))}/><small>{t(locale,'questionsUpper')}</small></span></label>
        <div className="field-label">{t(locale,'mode')}<div className="segmented"><button className={config.mode==='practice'?'on':''} onClick={() => onUpdate('mode','practice')}><Zap size={15}/>{t(locale,'practice')}</button><button className={config.mode==='exam'?'on':''} onClick={() => onUpdate('mode','exam')}><Clock size={15}/>{t(locale,'examMode')}</button></div></div></div>
      <p className="helper-text">{config.mode==='practice'?t(locale,'immediate'):t(locale,'finalFeedback')}</p>
      <div className="field-row field-row-bottom"><label className="switch-row"><span className="switch-copy"><b>{t(locale,'time')}</b><small>{config.timed?t(locale,'timedHint'):t(locale,'unlimitedHint')}</small></span><input type="checkbox" checked={config.timed} onChange={(e) => onUpdate('timed',e.target.checked)}/><span className="switch"/></label>{config.timed&&<label className="minutes-field">{t(locale,'minutes')}<input type="number" min="1" max="240" value={config.minutes} onChange={(e)=>onUpdate('minutes',Math.max(1,Math.min(240,Number(e.target.value)||1)))}/></label>}</div>
      <div className="field-row field-row-bottom"><label className="switch-row"><span className="switch-copy"><b>{t(locale,'shuffle')}</b><small>{t(locale,'preserveFormat')}</small></span><input type="checkbox" checked={config.shuffleOptions} onChange={(e)=>onUpdate('shuffleOptions',e.target.checked)}/><span className="switch"/></label><div className="keyboard-hint"><kbd>A–E</kbd><kbd>Enter</kbd><kbd>← →</kbd><small>{t(locale,'shortcuts')}</small></div></div>
    </section>
     <section className="setup-panel filter-panel"><div className="setup-panel-title"><span className="panel-number">02</span><div><h3>{t(locale,'filtersContent')}</h3><p>{t(locale,'combineFilters')}</p></div><span className="available-count"><b>{count}</b> {t(locale,'questions')}</span><button className="accordion-toggle" type="button" aria-expanded={filtersOpen} aria-label={filtersOpen?t(locale,'collapseFilters'):t(locale,'expandFilters')} onClick={()=>setFiltersOpen((open)=>!open)}>{filtersOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</button></div>
      {filtersOpen&&<>
      <div className="filter-search"><Search size={16}/><input value={config.query} onChange={(e)=>onUpdate('query',e.target.value)} placeholder={t(locale,'searchPlaceholder')}/>{config.query&&<button onClick={()=>onUpdate('query','')} aria-label={t(locale,'clearSearch')}><X size={15}/></button>}</div>
      {chip(t(locale,'subjectsFilter'),'subjects',subjects,config.subjects, (subject)=>topicName(locale,subject), subjectCounts, true)}
      {banks.length>2&&chip(t(locale,'bankFilter'),'banks',banks,config.banks)}
      {years.length>2&&chip(t(locale,'yearFilter'),'years',years,config.years)}
      {!!certifications.length&&chip(t(locale,'certFilter'),'certifications',certifications,config.certifications)}
      {chip(t(locale,'difficulty'),'difficulties',difficultyValues,config.difficulties,(v)=>v==='fácil'?t(locale,'easy'):v==='médio'?t(locale,'medium'):t(locale,'hard'))}
      {chip(t(locale,'types'),'types',typeValues,config.types,(v)=>typeName(locale,v))}
      <div className="filter-toggles"><button className={`filter-check ${config.onlyMistakes?'checked':''}`} onClick={()=>onUpdate('onlyMistakes',!config.onlyMistakes)}><span>{config.onlyMistakes&&<Check size={13}/>}</span>{t(locale,'onlyMistakes')}</button><button className={`filter-check ${config.onlyUnanswered?'checked':''}`} onClick={()=>onUpdate('onlyUnanswered',!config.onlyUnanswered)}><span>{config.onlyUnanswered&&<Check size={13}/>}</span>{t(locale,'onlyUnanswered')}</button></div>
      {count===0&&<div className="empty-filter" role="status"><p>{t(locale,'noQuestions')} {t(locale,'filtersZeroHint')}</p><button className="button secondary" onClick={onReset}>{t(locale,'clearFilters')}</button></div>}
      </>}
    </section></div>
    <div className="setup-launch"><div className="launch-count"><span className="launch-icon"><ListFilter size={19}/></span><span><b>{Math.min(config.count,count)} {t(locale,'questions')}</b><small>{count} {t(locale,'filtered')}</small></span></div><button className="button primary" disabled={!count} onClick={onStart}><Play size={16} fill="currentColor"/> {t(locale,'start')} <ArrowRight size={16}/></button></div>
  </div>;
}

function SessionPage({ locale, session, translations, elapsed, remaining, favorites, onSelect, onConfirm, onMove, onFinish, onToggleReview, onToggleFavorite }: {
  locale: Locale; session: ActiveSession; translations:Record<string,QuestionTranslation>; elapsed: number; remaining: number|null; favorites: string[]; onSelect:(v:string)=>void; onConfirm:()=>void; onMove:(n:number)=>void; onFinish:()=>void; onToggleReview:(id:string)=>void; onToggleFavorite:(id:string)=>void;
}) {
  const q = session.questions[session.index];
  const translation = translations[q.id];
  const displayedText = translation?.enunciado ?? q.enunciado;
  const selected = session.answers[q.id];
  const confirmed = session.confirmed.includes(q.id);
  const isCorrect = selected === q.gabarito;
  const marked = session.review.includes(q.id);
  const optionList = session.orders[q.id] ?? q.alternativas;
  const progressPercent = ((session.index + (confirmed ? 1 : 0)) / session.questions.length) * 100;
      const keyFor = (index:number) => q.tipo === 'true-false' ? trueFalseKeys[locale][index] : String.fromCharCode(65+index);
  const clockValue = remaining === null ? elapsed : remaining;
  return <div className="session-wrap"><div className="session-topline"><button className="back-link" onClick={onFinish}><ArrowLeft size={16}/>{t(locale,'navTrain')}</button><div className="session-meta"><span className={`mode-badge ${session.config.mode}`}><span/> {session.config.mode==='exam'?t(locale,'examMode'):t(locale,'practice')}</span>{remaining!==null&&<span className={`timer-badge ${remaining<60?'urgent':''}`}><Timer size={15}/>{formatTime(clockValue,locale)}</span>}<span className="timer-badge muted"><Clock size={14}/>{formatTime(elapsed,locale)}</span></div></div>
    <div className="session-progress-row"><div className="progress-label"><span>{t(locale,'question')} <b>{session.index+1}</b> <small>/ {session.questions.length}</small></span><span>{session.questions.filter((item)=>session.answers[item.id]).length} {t(locale,'answered').toLowerCase()}</span></div><div className="session-progress"><i style={{width:`${Math.max(progressPercent,((session.index)/session.questions.length)*100)}%`}}/></div></div>
     <div className="quiz-layout"><div className="quiz-main"><div className="question-top"><div className="question-badges"><span className="subject-badge">{topicName(locale,q.assunto)}</span><span className={`difficulty-badge ${q.dificuldade}`}>{difficultyName(locale,q.dificuldade)}</span>{q.certificacao&&<span className="certification-badge">{q.certificacao}</span>}</div><div className="question-tools"><button className={favorites.includes(q.id)?'tool-button on':'tool-button'} title={favorites.includes(q.id)?t(locale,'unfavorite'):t(locale,'favorite')} aria-label={favorites.includes(q.id)?t(locale,'unfavorite'):t(locale,'favorite')} onClick={()=>onToggleFavorite(q.id)}><Star size={17} fill={favorites.includes(q.id)?'currentColor':'none'}/></button><button className={marked?'tool-button on':'tool-button'} title={t(locale,'markReview')} aria-label={t(locale,'markReview')} onClick={()=>onToggleReview(q.id)}><Bookmark size={17} fill={marked?'currentColor':'none'}/></button></div></div>
      {locale!=='pt-BR'&&!translation&&<div className="question-fallback"><Globe size={13}/>{t(locale,'availableInPortuguese')}</div>}
      {q.urlGabarito&&<div className="question-source-link"><a href={q.urlGabarito} target="_blank" rel="noreferrer">{t(locale,'officialKeyLink')} ↗</a></div>}
      <h1 className="question-stem">{displayedText}</h1>
      <div className="options-list" role="radiogroup" aria-label={t(locale,'question')}>
        {optionList.map((baseOption,index)=>{
          const baseIndex=q.alternativas.indexOf(baseOption);
          const option=translation?.alternativas[baseIndex]??baseOption;
          const chosen=selected===baseOption, right=confirmed&&baseOption===q.gabarito, wrong=confirmed&&chosen&&!isCorrect;
          return <button key={`${q.id}-${baseIndex}`} className={`answer-option ${chosen?'selected':''} ${right?'correct':''} ${wrong?'incorrect':''} ${confirmed&&!right&&!chosen?'dimmed':''}`} onClick={()=>!confirmed&&onSelect(baseOption)} disabled={confirmed} role="radio" aria-checked={chosen}>
            <span className="option-key">{keyFor(index)}</span><span className="option-copy">{option}</span>{right&&<CheckCircle2 className="option-result" size={19} />}{wrong&&<X className="option-result" size={19} />}
          </button>;
        })}
      </div>
      {confirmed&&session.config.mode==='practice'&&<div className={`feedback-box ${isCorrect?'success':'error'}`}><span className="feedback-icon">{isCorrect?<CheckCircle2 size={18}/>:<X size={18}/>}</span><div><b>{isCorrect?t(locale,'correct'):t(locale,'incorrect')}</b><p>{translation?.explicacao??q.explicacao}</p></div><Sparkles className="feedback-spark" size={18}/></div>}
      {confirmed&&session.config.mode==='exam'&&<div className="recorded-note"><CheckCircle2 size={16}/>{t(locale,'sessionRecorded')}</div>}
      <div className="question-nav"><button className="button secondary" disabled={session.index===0} onClick={()=>onMove(session.index-1)}><ArrowLeft size={16}/>{t(locale,'previous')}</button><button className="skip-button" onClick={()=>session.index===session.questions.length-1?onFinish():onMove(session.index+1)}>{session.index===session.questions.length-1?t(locale,'finish'):t(locale,'skip')}<ArrowRight size={15}/></button><button className="button primary" onClick={()=>confirmed?(session.index===session.questions.length-1?onFinish():onMove(session.index+1)):onConfirm()}>{confirmed?(session.index===session.questions.length-1?t(locale,'finish'):t(locale,'next')):t(locale,'confirm')}<ArrowRight size={16}/></button></div>
    </div><aside className="quiz-side"><div className="quiz-side-card"><div className="side-card-title"><LayoutGrid size={16}/><b>{t(locale,'questionGrid')}</b><span>{session.questions.length}</span></div><div className="question-palette">{session.questions.map((item,index)=>{const done=!!session.answers[item.id], current=index===session.index, flag=session.review.includes(item.id);return <button key={item.id} className={`${current?'current':''} ${done?'done':''} ${flag?'flagged':''}`} onClick={()=>onMove(index)} aria-label={`${t(locale,'question')} ${index+1}`} title={`${t(locale,'question')} ${index+1}`}>{index+1}</button>;})}</div><div className="palette-legend"><span><i className="legend-current"/> {t(locale,'current')}</span><span><i className="legend-done"/> {t(locale,'done')}</span><span><i className="legend-flag"/> {t(locale,'toReview')}</span></div></div><div className="keyboard-card"><div className="keyboard-title"><span className="keyboard-icon"><BookOpen size={16}/></span><b>{t(locale,'shortcuts')}</b></div><div><kbd>{q.tipo==='true-false'?'C / E':'A – E'}</kbd><span>{t(locale,'chooseAnswer')}</span></div><div><kbd>Enter</kbd><span>{t(locale,'confirmAdvance')}</span></div><div><kbd>← →</kbd><span>{t(locale,'navigateQuestions')}</span></div></div><div className="tip-card"><Sparkles size={16}/><p>{t(locale,'reviewTip')}</p></div></aside></div>
  </div>;
}

function ResultsPage({ locale, result, translations, onRetry, onHome }: { locale: Locale; result: Result; translations:Record<string,QuestionTranslation>; onRetry:()=>void; onHome:()=>void }) {
  const attempted=result.questions.filter((q)=>result.answers[q.id]);
  const wrong=result.questions.filter((q)=>result.answers[q.id]&&result.answers[q.id]!==q.gabarito);
  const percent=attempted.length?Math.round(result.correct/attempted.length*100):0;
  const bySubject=Object.entries(attempted.reduce<Record<string,{correct:number;total:number}>>((acc,q)=>{acc[q.assunto]??={correct:0,total:0};acc[q.assunto].total++;if(result.answers[q.id]===q.gabarito)acc[q.assunto].correct++;return acc;},{})).sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total);
  return <div className="results-wrap"><div className="result-hero"><div className="result-ring" style={{'--score':`${percent*3.6}deg`} as CSSProperties}><div><strong>{percent}%</strong><small>{t(locale,'performance')}</small></div></div><div className="result-copy"><span className="eyebrow">{t(locale,'sessionFinishedTag')}</span><h1>{percent>=80?t(locale,'excellent'):percent>=60?t(locale,'goodProgress'):t(locale,'keepLearning')}</h1><p>{t(locale,'resultTitle')}</p><div className="result-actions"><button className="button primary" onClick={onHome}><Home size={16}/>{t(locale,'returnHome')}</button>{wrong.length>0&&<button className="button secondary" onClick={onRetry}><RotateCcw size={15}/>{t(locale,'retryErrors')} ({wrong.length})</button>}</div></div><div className="result-decoration"><Trophy size={70}/><span>+{result.correct*10} XP</span></div></div>
    <div className="result-metrics"><div><span className="result-metric-icon green"><CheckCircle2 size={17}/></span><small>{t(locale,'right')}</small><b>{formatNumber(locale,result.correct)}</b></div><div><span className="result-metric-icon red"><X size={17}/></span><small>{t(locale,'wrong')}</small><b>{formatNumber(locale,wrong.length)}</b></div><div><span className="result-metric-icon cyan"><Clock size={17}/></span><small>{t(locale,'timeSpent')}</small><b>{formatTime(result.elapsed,locale)}</b></div><div><span className="result-metric-icon purple"><BookOpen size={17}/></span><small>{t(locale,'answered')}</small><b>{formatNumber(locale,attempted.length)}/{formatNumber(locale,result.questions.length)}</b></div></div>
    <div className="result-content-grid"><section className="result-subjects"><div className="section-heading compact"><div><span className="eyebrow">{t(locale,'analysis')}</span><h2>{t(locale,'bySubject')}</h2></div></div>{bySubject.length?bySubject.map(([subject,stat])=><div className="subject-result" key={subject}><div><b>{topicName(locale,subject)}</b><span>{stat.correct}/{stat.total}</span></div><div className="bar-track"><i className={stat.correct===stat.total?'perfect':''} style={{width:`${stat.correct/stat.total*100}%`}}/></div></div>):<p className="empty-copy">{t(locale,'noHistory')}</p>}</section>
      <section className="answer-review"><div className="section-heading compact"><div><span className="eyebrow">{t(locale,'reviewSection')}</span><h2>{t(locale,'review')}</h2></div></div><div className="review-list">{result.questions.slice(0,6).map((q,index)=>{const isRight=result.answers[q.id]===q.gabarito;const tr=translations[q.id];const answerIndex=q.alternativas.indexOf(q.gabarito);const correctLabel=tr?.alternativas[answerIndex]??q.gabarito;return <article className="review-item" key={q.id}><span className={isRight?'review-mark right':'review-mark wrong'}>{isRight?<Check size={14}/>:<X size={14}/>}</span><div>{locale!=='pt-BR'&&!tr&&<small className="question-fallback-inline">{t(locale,'availableInPortuguese')}</small>}<b>{index+1}. {tr?.enunciado??q.enunciado}</b><small>{isRight?t(locale,'correct'):result.answers[q.id]?`${t(locale,'incorrect')} · ${t(locale,'correct')}: ${correctLabel}`:t(locale,'unansweredLabel')}</small></div></article>;})}</div></section></div>
  </div>;
}

function ProfilePage({ locale, progress, onTheme, onLocale, onGoal, onExport, onImport }: { locale:Locale; progress:StoredProgress; onTheme:(theme:ThemeMode)=>void; onLocale:(locale:Locale)=>void; onGoal:(goal:number)=>void; onExport:()=>void; onImport:()=>void }) {
  return <div className="profile-wrap"><div className="page-title-row"><div><div className="eyebrow">{t(locale,'preferences')}</div><h1>{t(locale,'profile')}</h1><p>{t(locale,'profileIntro')}</p></div></div>
    <div className="profile-grid"><section className="profile-panel"><div className="profile-panel-heading"><span className="profile-panel-icon"><Globe size={19}/></span><div><h2>{t(locale,'language')}</h2><p>{t(locale,'languageDescription')}</p></div></div><LanguagePicker locale={locale} onChange={onLocale}/></section>
      <section className="profile-panel"><div className="profile-panel-heading"><span className="profile-panel-icon"><Sun size={19}/></span><div><h2>{t(locale,'chooseTheme')}</h2><p>{t(locale,'themeDescription')}</p></div></div><div className="theme-options">{(['system','light','dark'] as const).map((theme)=>{const Icon=theme==='dark'?Moon:theme==='light'?Sun:Settings;return <button key={theme} type="button" className={`theme-option ${progress.theme===theme?'selected':''}`} aria-pressed={progress.theme===theme} onClick={()=>onTheme(theme)}><Icon size={18}/><span>{t(locale,theme==='system'?'followSystem':theme)}</span>{progress.theme===theme&&<Check size={16}/>}</button>;})}</div></section>
      <section className="profile-panel"><div className="profile-panel-heading"><span className="profile-panel-icon"><Target size={19}/></span><div><h2>{t(locale,'dailyTarget')}</h2><p>{t(locale,'dailyGoalDescription')}</p></div></div><div className="goal-options">{[10,20,30,50].map((goal)=><button key={goal} className={progress.dailyGoal===goal?'chosen':''} aria-pressed={progress.dailyGoal===goal} onClick={()=>onGoal(goal)}>{goal}</button>)}</div></section>
      <section className="profile-panel"><div className="profile-panel-heading"><span className="profile-panel-icon"><BookOpen size={19}/></span><div><h2>{t(locale,'progress')}</h2><p>{t(locale,'progressOnDevice')}</p></div></div><div className="profile-progress-row"><b>{progress.answerLog.length}</b><span>{t(locale,'savedAnswers')}</span><span className="profile-xp">{progress.xp} XP</span></div><div className="profile-actions"><button className="button secondary" onClick={onExport}><Download size={16}/>{t(locale,'export')}</button><button className="button secondary" onClick={onImport}><FileUp size={16}/>{t(locale,'import')}</button></div></section>
    </div>
  </div>;
}

function StatsPage({ locale, progress, accuracy, answeredCount, currentStreak, onDailyGoal, onExport, onImport }: { locale:Locale; progress:StoredProgress; accuracy:number; answeredCount:number; currentStreak:number; onDailyGoal:(n:number)=>void; onExport:()=>void; onImport:()=>void }) {
  const subjects=Object.entries(progress.answerLog.reduce<Record<string,{correct:number;total:number}>>((acc,a)=>{const q=questions.find((item)=>item.id===a.id);if(!q)return acc;acc[q.assunto]??={correct:0,total:0};acc[q.assunto].total++;if(a.correct)acc[q.assunto].correct++;return acc;},{})).sort((a,b)=>a[1].correct/a[1].total-b[1].correct/b[1].total);
  const recent=progress.sessions.slice(-7);
  const weak=subjects.slice(0,4);
  return <div className="stats-wrap"><div className="page-title-row"><div><div className="eyebrow">{t(locale,'statsKicker')}</div><h1>{t(locale,'statsTitle')}</h1><p>{t(locale,'statsSubtitle')}</p></div><div className="data-actions"><button className="button secondary" onClick={onExport}><Download size={15}/>{t(locale,'export')}</button><button className="button secondary" onClick={onImport}><FileUp size={15}/>{t(locale,'import')}</button></div></div>
    <div className="stats-overview"><div className="stats-big-card"><span className="metric-icon cyan"><BookOpen size={17}/></span><small>{t(locale,'answered')}</small><b>{answeredCount}</b><span className="subtle">{t(locale,'dataTotal')}</span></div><div className="stats-big-card"><span className="metric-icon green"><Target size={17}/></span><small>{t(locale,'accuracy')}</small><b>{accuracy}%</b><span className="subtle">{t(locale,'overall')}</span></div><div className="stats-big-card"><span className="metric-icon orange"><Flame size={17}/></span><small>{t(locale,'streak')}</small><b>{currentStreak} {t(locale,'days')}</b><span className="subtle">{t(locale,'bestStreakLabel')}: {progress.streakBest}</span></div><div className="stats-big-card"><span className="metric-icon violet"><Zap size={17}/></span><small>{t(locale,'totalXP')}</small><b>{progress.xp}</b><span className="subtle">{t(locale,'level')} {Math.floor(progress.xp/500)+1}</span></div></div>
    <div className="stats-panels"><section className="stats-panel"><div className="section-heading compact"><div><span className="eyebrow">{t(locale,'trend')}</span><h2>{t(locale,'evolution')}</h2></div><TrendingUp size={18}/></div>{recent.length?<div className="evolution-chart"><div className="chart-y"><span>100%</span><span>50%</span><span>0%</span></div><div className="chart-bars">{recent.map((s,i)=><div className="chart-column" key={`${s.date}-${i}`}><div className="chart-bar-wrap"><i style={{height:`${s.total?Math.max(6,s.correct/s.total*100):0}%`}} title={`${s.correct}/${s.total}`}/></div><small>{new Date(`${s.date}T00:00:00`).toLocaleDateString(locale,{day:'2-digit',month:'short'})}</small></div>)}</div></div>:<p className="empty-copy">{t(locale,'noHistory')}</p>}</section>
      <section className="stats-panel weak-panel"><div className="section-heading compact"><div><span className="eyebrow">{t(locale,'smartFocus')}</span><h2>{t(locale,'weakTopics')}</h2></div><Target size={18}/></div>{weak.length?weak.map(([subject,stat],i)=><div className="weak-row" key={subject}><span className={`weak-number n${i+1}`}>0{i+1}</span><div className="weak-copy"><b>{topicName(locale,subject)}</b><div className="bar-track"><i style={{width:`${stat.correct/stat.total*100}%`}}/></div></div><span className="weak-percent">{Math.round(stat.correct/stat.total*100)}%</span></div>):<p className="empty-copy">{t(locale,'noHistory')}</p>}</section></div>
    <div className="stats-bottom"><section className="stats-panel goal-settings"><div className="section-heading compact"><div><span className="eyebrow">{t(locale,'consistency')}</span><h2>{t(locale,'dailyTarget')}</h2></div><Flame size={18}/></div><p>{t(locale,'dailyGoalDescription')}</p><div className="goal-options">{[10,20,30,50].map((n)=><button key={n} className={progress.dailyGoal===n?'chosen':''} onClick={()=>onDailyGoal(n)}>{n}</button>)}</div></section><section className="stats-panel certification-panel"><div className="cert-mark"><Award size={22}/></div><div><span className="eyebrow">{t(locale,'achievements')}</span><h3>{progress.xp>=1500?t(locale,'levelAdvanced'):progress.xp>=500?t(locale,'levelGrowing'):t(locale,'startLevel')}</h3><p>{t(locale,'achievement100')} · {t(locale,'achievementStreak')}</p></div></section></div>
  </div>;
}

function CollectionPage({ locale, page, translations, progress, onNavigate, onStart, onToggle }: { locale:Locale; page:'mistakes'|'favorites'|'marked'; translations:Record<string,QuestionTranslation>; progress:StoredProgress; onNavigate:(page:Page)=>void; onStart:(ids:string[])=>void; onToggle:(id:string)=>void }) {
  const favorite = page === 'favorites';
  const ids = page === 'mistakes' ? progress.mistakes : page === 'favorites' ? progress.favorites : progress.reviewIds;
  const title = page === 'mistakes' ? t(locale,'navMistakes') : page === 'favorites' ? t(locale,'navFavorites') : t(locale,'navReview');
  const items=ids.map((id)=>questions.find((q)=>q.id===id)).filter((q):q is Question=>!!q);
  return <div className="collection-wrap"><div className="page-title-row"><div><div className="eyebrow">{t(locale,'personalReview')}</div><h1>{title}</h1><p>{items.length} {t(locale,'questions')}</p></div>{items.length>0&&<button className="button primary" onClick={()=>onStart(items.map((q)=>q.id))}><Play size={15} fill="currentColor"/> {t(locale,'start')}</button>}</div>
    <div className="collection-tabs" role="tablist" aria-label={t(locale,'navMistakes')}>{(['mistakes','favorites','marked'] as const).map((tab)=><button type="button" role="tab" aria-selected={page===tab} className={page===tab?'active':''} key={tab} onClick={()=>onNavigate(tab)}>{t(locale,tab==='mistakes'?'tabMistakes':tab==='favorites'?'tabFavorites':'tabMarked')}<b>{tab==='mistakes'?progress.mistakes.length:tab==='favorites'?progress.favorites.length:progress.reviewIds.length}</b></button>)}</div>
    {items.length===0?<div className="empty-state"><span className="empty-icon">{favorite?<Star size={24}/>:<CheckCircle2 size={24}/>}</span><h3>{favorite?t(locale,'noFavorites'):t(locale,'noMistakes')}</h3><p>{t(locale,'collectionIntro')}</p></div>:<div className="collection-list">{items.map((q,index)=>{const tr=translations[q.id];const answerIndex=q.alternativas.indexOf(q.gabarito);return <article className="collection-item" key={q.id}><span className="collection-index">{String(index+1).padStart(2,'0')}</span><div className="collection-question"><div className="question-badges"><span className="subject-badge">{topicName(locale,q.assunto)}</span></div>{locale!=='pt-BR'&&!tr&&<small className="question-fallback-inline">{t(locale,'availableInPortuguese')}</small>}<h3>{tr?.enunciado??q.enunciado}</h3><p><b>{t(locale,'answerKey')}:</b> {tr?.alternativas[answerIndex]??q.gabarito} <span>·</span> {tr?.explicacao??q.explicacao}</p></div><button className="tool-button on" aria-label={favorite?t(locale,'unfavorite'):t(locale,'removeFromBook')} onClick={()=>onToggle(q.id)}>{favorite?<Star size={17} fill="currentColor"/>:<X size={17}/>}</button></article>;})}</div>}
  </div>;
}
