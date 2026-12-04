import { readFile, writeFile } from 'node:fs/promises';
import { loadCatalog } from './catalog.mjs';

const local = path => new URL(path, import.meta.url);
const [template, css, engine, game, cases] = await Promise.all([
  ...['web/index.html', 'web/style.css', 'core.mjs', 'web/play.mjs'].map(
    path => readFile(local(path), 'utf8')
  ),
  loadCatalog()
]);

// A literal '<' in contributed text must never end the JSON script element.
const payload = JSON.stringify(cases).replaceAll('<', '\\u003c');
const sections = new Map([
  ['<!-- STYLE -->', '<style>\n' + css + '\n</style>'],
  ['<!-- CASES -->', '<script type="application/json" id="case-data">' + payload + '</script>'],
  ['<!-- GAME -->', '<script type="module">\n' + engine + '\n' + game + '\n</script>']
]);
for (const marker of sections.keys()) {
  if (template.split(marker).length !== 2) throw new Error('Expected one ' + marker);
}
const page = template.replace(/<!-- (?:STYLE|CASES|GAME) -->/g, marker => sections.get(marker));
await writeFile(local('index.html'), page);
console.log('Built index.html with ' + cases.length + ' cases. Open it in a browser to play.');
