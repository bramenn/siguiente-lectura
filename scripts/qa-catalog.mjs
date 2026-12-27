// Comprobaciones básicas del catálogo final.
import fs from 'node:fs';

const catalog = JSON.parse(fs.readFileSync('src/data/catalog.json', 'utf8'));
const active = catalog.filter((b) => !b.blocked);
const blocked = catalog.filter((b) => b.blocked);
const problems = [];
const ids = new Set();
const titles = new Set();
for (const b of catalog) {
  if (ids.has(b.id)) problems.push(`id duplicado: ${b.id}`);
  ids.add(b.id);
  const key = b.title.toLowerCase() + '|' + (b.authors[0] || '').toLowerCase();
  if (titles.has(key)) problems.push(`título duplicado: ${b.title} — ${b.authors[0]}`);
  titles.add(key);
  if (!b.title || !b.authors?.length) problems.push(`sin título/autor: ${b.id}`);
  if (!b.synopsis || b.synopsis.length < 80) problems.push(`sinopsis corta: ${b.title}`);
  if (b.score < 6 && !b.blocked) problems.push(`nota < 6 activo: ${b.title}`);
  if (b.title.length > 70) problems.push(`título largo: ${b.title}`);
  if (/bilingual|bilingüe|to learn spanish|summary|study guide|graphic novel|ilustrada|illustrated edition|audible|paperback|kindle/i.test(b.title)) problems.push(`edición sospechosa: ${b.title}`);
  if (b.series && b.series.total > 2) problems.push(`serie > 2: ${b.title}`);
  for (const a of b.authors) if (/^(roos|anónimo|anonymous)$/i.test(a)) problems.push(`autor dudoso: ${b.title} — ${a}`);
}
const byGenre = {};
for (const b of active) byGenre[b.genre] = (byGenre[b.genre] || 0) + 1;
const byFamily = active.reduce((acc, b) => ((acc[b.family] = (acc[b.family] || 0) + 1), acc), {});
const missingPages = active.filter((b) => !b.pages).length;
const missingCovers = active.filter((b) => !b.cover).length;
console.log(JSON.stringify({
  total: catalog.length, activos: active.length, rescatables: blocked.length,
  familias: byFamily, generos: byGenre,
  sinPaginas: missingPages, sinPortada: missingCovers,
  series: active.filter((b) => b.series).map((b) => `${b.series.name} ${b.series.position}/2: ${b.title}`),
  problemas: problems.length,
}, null, 2));
if (problems.length) console.log('PROBLEMAS:\n' + problems.map((p) => ' - ' + p).join('\n'));
