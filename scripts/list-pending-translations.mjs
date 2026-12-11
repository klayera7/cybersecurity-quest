import { readFile } from 'node:fs/promises';

const root = new URL('../src/data/', import.meta.url);
const questions = JSON.parse(await readFile(new URL('questoes.json', root), 'utf8'));
const requested = process.argv[2];
const locales = requested ? [requested] : ['en', 'es', 'fr', 'zh-CN'];

for (const locale of locales) {
  const translations = JSON.parse(await readFile(new URL(`i18n/${locale}/questoes.json`, root), 'utf8'));
  const missing = questions.filter((q) => !translations[q.id]);
  console.log(`\n${locale}: ${missing.length} traduções pendentes`);
  for (const q of missing) console.log(`${q.id}\t${q.assunto}\t${q.enunciado}`);
}
