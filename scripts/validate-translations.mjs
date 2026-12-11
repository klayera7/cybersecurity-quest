import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const root = new URL('../src/data/', import.meta.url);
const questions = JSON.parse(await readFile(new URL('questoes.json', root), 'utf8'));
const taxonomy = JSON.parse(await readFile(new URL('taxonomy.json', root), 'utf8'));
const ids = new Map(questions.map((q) => [q.id, q]));
const locales = ['en', 'es', 'fr', 'zh-CN'];
const errors = [];
const i18nSource = await readFile(new URL('../src/i18n.ts', import.meta.url), 'utf8');
const compiledI18n = ts.transpileModule(i18nSource, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
const i18nModule = await import(`data:text/javascript;base64,${Buffer.from(compiledI18n).toString('base64')}`);
const messages = i18nModule.messages;
const topicNames = i18nModule.topicNames;
const uiSourceFiles = [
  await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8'),
  await readFile(new URL('../src/components/LanguagePicker.tsx', import.meta.url), 'utf8'),
].join('\n');
const usedKeys = new Set([...uiSourceFiles.matchAll(/t\(locale\s*,\s*['"]([^'"]+)['"]\s*\)/g)].map((match) => match[1]));
const baseKeys = Object.keys(messages['pt-BR']).sort();
for (const locale of ['pt-BR', ...locales]) {
  const keys = Object.keys(messages[locale]).sort();
  if (keys.join('|') !== baseKeys.join('|')) errors.push(`${locale}: conjunto de chaves de interface difere de pt-BR.`);
  for (const key of usedKeys) if (!messages[locale][key]) errors.push(`${locale}: chave de interface ausente: ${key}.`);
  for (const topic of taxonomy.topics) if (!topicNames[locale]?.[topic.label]) errors.push(`${locale}: assunto sem tradução: ${topic.label}.`);
}

for (const locale of locales) {
  const file = new URL(`i18n/${locale}/questoes.json`, root);
  const raw = await readFile(file, 'utf8');
  const entryIds = [...raw.matchAll(/^\s*"((?:au|web)-\d+)"\s*:/gm)].map((match) => match[1]);
  const duplicates = [...new Set(entryIds.filter((id, index) => entryIds.indexOf(id) !== index))];
  for (const id of duplicates) errors.push(`${locale}/${id}: ID duplicado no arquivo JSON.`);
  const translations = JSON.parse(raw);
  for (const [id, value] of Object.entries(translations)) {
    const source = ids.get(id);
    if (!source) { errors.push(`${locale}/${id}: ID inexistente no banco.`); continue; }
    if (!value || typeof value !== 'object') { errors.push(`${locale}/${id}: tradução inválida.`); continue; }
    if (typeof value.enunciado !== 'string' || !value.enunciado.trim()) errors.push(`${locale}/${id}: enunciado vazio.`);
    if (typeof value.explicacao !== 'string' || !value.explicacao.trim()) errors.push(`${locale}/${id}: explicação vazia.`);
    if (!Array.isArray(value.alternativas) || value.alternativas.length !== source.alternativas.length) errors.push(`${locale}/${id}: quantidade de alternativas difere da fonte.`);
    else if (value.alternativas.some((option) => typeof option !== 'string' || !option.trim())) errors.push(`${locale}/${id}: alternativa vazia.`);
    if ('gabarito' in value || Object.keys(value).some((key) => !['enunciado','alternativas','explicacao'].includes(key))) errors.push(`${locale}/${id}: formato inválido; gabarito e outros campos devem permanecer na fonte base.`);
    const answerIndex = source.alternativas.indexOf(source.gabarito);
    if (answerIndex < 0 || !value.alternativas?.[answerIndex]) errors.push(`${locale}/${id}: posição do gabarito não pode ser verificada.`);
  }
  const missing = questions.length - Object.keys(translations).length;
  console.log(`${locale}: ${Object.keys(translations).length}/${questions.length} traduzidas; ${missing} pendentes.`);
}

if (errors.length) {
  console.error(`Validação falhou (${errors.length} problemas):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else console.log('Traduções não vazias, alternativas alinhadas e gabaritos-base preservados.');
