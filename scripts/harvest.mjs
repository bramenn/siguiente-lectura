// Etapa 1: descarga el catálogo bruto de Open Library
// (obras con al menos una edición en español y un mínimo de valoraciones configurable).
// Uso: MIN_VOTES=3 node scripts/harvest.mjs
import fs from 'node:fs/promises';
import path from 'node:path';

const CACHE = path.resolve('scripts/.cache');
const MIN_VOTES = process.env.MIN_VOTES || '3';
const MAX_DOCS = Number(process.env.MAX_DOCS || 9000);
const FIELDS = [
  'key', 'title', 'author_name', 'author_key', 'ratings_average', 'ratings_count',
  'ratings_count_1', 'ratings_count_2', 'ratings_count_3', 'ratings_count_4', 'ratings_count_5',
  'first_publish_year', 'number_of_pages_median', 'cover_i', 'edition_count', 'subject',
  'language', 'already_read_count', 'want_to_read_count', 'currently_reading_count',
  'readinglog_count', 'publisher', 'title_suggest'
].join(',');

const UA = 'SiguienteLecturaCatalogBuilder/1.0 (proyecto personal sin fines comerciales)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(40000) });
      if (res.status === 429) { await sleep(3000 * (i + 1)); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await sleep(1200 * (i + 1));
    }
  }
}

async function main() {
  await fs.mkdir(CACHE, { recursive: true });
  const out = path.join(CACHE, 'search.json');
  const q = `language:spa AND ratings_count:[${MIN_VOTES} TO *]`;
  let all = [];
  let numFound = Infinity;
  const limit = 100;
  for (let offset = 0; offset < Math.min(numFound, MAX_DOCS); offset += limit) {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&fields=${FIELDS}&limit=${limit}&offset=${offset}&sort=rating`;
    const data = await getJSON(url);
    if (offset === 0) {
      numFound = data.numFound;
      console.log('numFound:', numFound, '| min votos:', MIN_VOTES);
    }
    const docs = data.docs || [];
    all.push(...docs);
    if (docs.length < limit) break;
    if ((offset / limit) % 10 === 0) {
      await fs.writeFile(out + '.tmp', JSON.stringify({ numFound, minVotes: Number(MIN_VOTES), docs: all }));
      console.log(`offset ${offset}: total ${all.length}`);
    }
    await sleep(140);
  }
  await fs.writeFile(out + '.tmp', JSON.stringify({ numFound, minVotes: Number(MIN_VOTES), docs: all }));
  await fs.rename(out + '.tmp', out);
  console.log('Guardado', out, 'docs:', all.length);
}

main().catch((e) => { console.error(e); process.exit(1); });
