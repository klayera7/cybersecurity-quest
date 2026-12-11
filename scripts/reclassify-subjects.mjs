import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

const questionsUrl = new URL('../src/data/questoes.json', import.meta.url);
const taxonomy = JSON.parse(await readFile(new URL('../src/data/taxonomy.json', import.meta.url), 'utf8'));
const questions = JSON.parse(await readFile(questionsUrl, 'utf8'));
const counts = new Map();
const changes = [];
const topicLabels = new Set(taxonomy.topics.map((topic) => topic.label));

for (const question of questions) {
  const next = topicLabels.has(question.assunto) ? question.assunto : taxonomy.mapping[question.assunto];
  if (!next) throw new Error(`Assunto sem mapeamento: ${question.assunto} (${question.id})`);
  counts.set(next, (counts.get(next) ?? 0) + 1);
  if (next !== question.assunto) changes.push({ id: question.id, de: question.assunto, para: next });
}
for (const topic of taxonomy.topics) {
  assert.ok((counts.get(topic.label) ?? 0) >= 10, `${topic.label}: menos de 10 questões`);
}

const updated = questions.map((question) => ({ ...question, assunto: topicLabels.has(question.assunto) ? question.assunto : taxonomy.mapping[question.assunto] }));
assert.equal(updated.length, questions.length, 'O total de questões mudou.');
assert.deepEqual(updated.map((q) => [q.id, q.gabarito]), questions.map((q) => [q.id, q.gabarito]), 'IDs ou gabaritos foram alterados.');
await writeFile(questionsUrl, `${JSON.stringify(updated, null, 2)}\n`, 'utf8');
const report = { total: updated.length, reclassificadas: changes.length, assuntos: Object.fromEntries(counts), mudancas: changes };
await writeFile(new URL('../src/data/relatorio-reclassificacao.json', import.meta.url), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(`Reclassificadas ${changes.length}/${questions.length} questões em ${taxonomy.topics.length} assuntos.`);
for (const topic of taxonomy.topics) console.log(`${counts.get(topic.label)}\t${topic.label}`);
console.log('Relatório salvo em src/data/relatorio-reclassificacao.json');
