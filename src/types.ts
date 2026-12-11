export type Locale = 'pt-BR' | 'en' | 'es' | 'zh-CN' | 'fr';
export type ThemeMode = 'system' | 'light' | 'dark';
export type QuestionType = 'multiple-choice' | 'true-false';
export type QuestionSource = 'web' | 'autoral' | 'pdf';

export interface Question {
  id: string;
  enunciado: string;
  tipo: QuestionType;
  alternativas: string[];
  gabarito: string;
  explicacao: string;
  assunto: string;
  tags: string[];
  banca: string | null;
  orgao: string | null;
  cargo: string | null;
  ano: number | null;
  dificuldade: 'fácil' | 'médio' | 'difícil';
  fonte: QuestionSource;
  idioma: string;
  idiomaFonte?: string;
  urlFonte: string | null;
  urlGabarito?: string | null;
  certificacao?: string;
}

export interface QuestionTranslation {
  enunciado: string;
  alternativas: string[];
  explicacao: string;
}

export interface StoredProgress {
  answers: Record<string, { correct: boolean; at: string }>;
  answerLog: { id: string; correct: boolean; at: string }[];
  favorites: string[];
  mistakes: string[];
  reviewIds: string[];
  sessions: { date: string; correct: number; total: number; seconds: number; subject: string }[];
  streakBest: number;
  xp: number;
  dailyGoal: number;
  config: Partial<SessionConfig>;
  theme: ThemeMode;
  locale: Locale;
}

export interface SessionConfig {
  count: number;
  mode: 'practice' | 'exam';
  timed: boolean;
  minutes: number;
  shuffleOptions: boolean;
  subjects: string[];
  banks: string[];
  years: string[];
  certifications: string[];
  difficulties: string[];
  types: string[];
  onlyMistakes: boolean;
  onlyUnanswered: boolean;
  query: string;
}
