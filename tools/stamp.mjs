/* Run before publishing: node tools/stamp.mjs
   1. Copies Firebase's browser files from node_modules into web/vendor (the version in package.json).
   2. Writes the list of site files and a version into web/sw.js, so installed apps notice a new version.
   "firebase deploy" runs it with the word publish, and then it stops if the privacy page would have no contact. */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), web = root + 'web/';
if (process.argv[2] === 'publish' && !(existsSync(web + 'contact.txt') && /^\S+$/.test(readFileSync(web + 'contact.txt', 'utf8').trim()))) {
  console.error('Not published yet. The privacy page has to say who answers questions: put your email address or a web address into web/contact.txt, on one line.'); process.exit(1);
}
mkdirSync(web + 'vendor', { recursive: true });
if (existsSync(root + 'node_modules/firebase')) for (const f of ['app', 'auth', 'firestore']) {
  const note = `/* Firebase JavaScript SDK ${JSON.parse(readFileSync(root + 'node_modules/firebase/package.json', 'utf8')).version}, by Google, Apache License 2.0 (LICENSE.txt). Changed here: it loads firebase-app.js from this folder. */\n`;
  const code = note + readFileSync(`${root}node_modules/firebase/firebase-${f}.js`, 'utf8').replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-app\.js/g, './firebase-app.js').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
  writeFileSync(`${web}vendor/firebase-${f}.js`, code);
}

const files = dir => readdirSync(web + dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(dir + e.name + '/') : [dir + e.name]);
const list = files('').filter(f => /\.(html|css|js|woff2|png|svg|webmanifest)$/.test(f) && f !== 'sw.js' && !f.startsWith('screens/')).sort();
const first = list.filter(f => !/^(vendor|icons)\/|latin-ext/.test(f)); // needed to open the planner; the rest is kept once it has been used
const version = createHash('sha256').update(list.map(f => f + createHash('sha256').update(readFileSync(web + f)).digest('hex')).join()).digest('hex').slice(0, 10);
if (existsSync(web + 'sw.js')) {
  const sw = readFileSync(web + 'sw.js', 'utf8').replace(/const VERSION = .*;/, `const VERSION = '${version}';`).replace(/const FILES = .*;/, `const FILES = ${JSON.stringify(first.map(f => f === 'index.html' ? './' : f))};`);
  writeFileSync(web + 'sw.js', sw);
}
console.log(`${list.length} files, version ${version}`);
