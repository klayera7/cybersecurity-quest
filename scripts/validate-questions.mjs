import { readFile } from 'node:fs/promises';

const questions = JSON.parse(await readFile(new URL('../src/data/questoes.json', import.meta.url), 'utf8'));
const errors = [];
const seen = new Map();
const seenIds = new Set();
const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

if (questions.length < 300) errors.push(`Banco tem ${questions.length}; mínimo esperado: 300.`);
for (const q of questions) {
  if (seenIds.has(q.id)) errors.push(`${q.id}: ID duplicado.`);
  seenIds.add(q.id);
  for (const field of ['id', 'enunciado', 'tipo', 'alternativas', 'gabarito', 'explicacao', 'assunto', 'tags', 'dificuldade', 'fonte']) {
    if (q[field] === undefined || q[field] === null || q[field] === '') errors.push(`${q.id}: campo ${field} ausente.`);
  }
  if (!Array.isArray(q.alternativas) || q.alternativas.length < 2) errors.push(`${q.id}: alternativas insuficientes.`);
  if (Array.isArray(q.alternativas) && new Set(q.alternativas.map(normalize)).size !== q.alternativas.length) errors.push(`${q.id}: alternativas duplicadas.`);
  if (Array.isArray(q.alternativas) && !q.alternativas.includes(q.gabarito)) errors.push(`${q.id}: gabarito não aparece nas alternativas.`);
  if (q.tipo === 'multiple-choice' && ![4, 5].includes(q.alternativas.length)) errors.push(`${q.id}: múltipla escolha deve ter quatro ou cinco alternativas.`);
  if (q.tipo === 'true-false' && (q.alternativas.length !== 2 || !['Certo', 'Errado'].includes(q.gabarito))) errors.push(`${q.id}: item Certo/Errado inválido.`);
  if (q.fonte === 'web' && !/^https:\/\//.test(q.urlFonte ?? '')) errors.push(`${q.id}: questão web sem URL HTTPS.`);
  if (q.urlGabarito && !/^https:\/\//.test(q.urlGabarito)) errors.push(`${q.id}: URL de gabarito inválida.`);
  const key = normalize(q.enunciado);
  if (seen.has(key)) errors.push(`${q.id}: enunciado duplicado de ${seen.get(key)}.`);
  seen.set(key, q.id);
}

if (errors.length) {
  console.error(`Validação falhou (${errors.length} problemas):\n- ${errors.join('\n- ')}`);
  process.exitCode = 1;
} else {
  const counts = Object.groupBy(questions, (q) => q.fonte);
  console.log(`OK: ${questions.length} questões únicas e válidas. Fontes: ${Object.entries(counts).map(([k, v]) => `${k}=${v.length}`).join(', ')}.`);
}
