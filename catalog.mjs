import { readdir, readFile } from 'node:fs/promises';
import { validateCase } from './core.mjs';

export async function loadCatalog(directory = new URL('./cases/', import.meta.url)) {
  const filenames = (await readdir(directory)).filter(name => name.endsWith('.json')).sort();
  if (filenames.length === 0) throw new Error('The catalog needs at least one JSON case.');
  return Promise.all(filenames.map(async name => {
    try {
      const source = await readFile(new URL(encodeURIComponent(name), directory), 'utf8');
      const entry = validateCase(JSON.parse(source));
      if (name !== entry.id + '.json') throw new Error('The case ID must match its filename.');
      return entry;
    } catch (error) {
      throw new Error(name + ' — ' + error.message, { cause: error });
    }
  }));
}
