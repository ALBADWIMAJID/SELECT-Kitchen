/* Deterministic factory snapshot for the unchanged Phase 01 HTML. */
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync, mkdirSync, writeFileSync } = require('node:fs');
const { join, dirname } = require('node:path');
const { runInNewContext } = require('node:vm');

const root = join(__dirname, '..', '..');
const filename = 'pamyatka-povara (6).html';
const baseline = JSON.parse(readFileSync(join(root, 'docs/audit/source-inventory.json'), 'utf8').replace(/^\uFEFF/, ''));
const source = readFileSync(join(root, filename));
const sha256 = createHash('sha256').update(source).digest('hex');
assert.equal(sha256, baseline.discovered_sources.find(row => row.filename === filename)?.sha256,
  'Legacy snapshot extraction requires the Phase 01 source bytes');
const lines = source.toString('utf8').split(/\r?\n/);
const sourceId = `src:${sha256.slice(0, 16)}`;

function lineAt(start) {
  const index = lines.findIndex(line => line.startsWith(start));
  assert.ok(index >= 0, `Cannot find legacy source anchor: ${start}`);
  return index;
}

function declaration(name) {
  const start = lineAt(`const ${name} =`);
  const end = lines.findIndex((line, index) => index >= start && line.trimEnd().endsWith(';') &&
    (index === start || /^[}\]];\s*$/.test(line)));
  assert.ok(end >= start, `Unclosed data declaration: ${name}`);
  return { start, end, text: lines.slice(start, end + 1).join('\n') };
}

const shared = ['BAKE', 'DOUGH', 'SCREEN', 'OIL', 'SAUCET', 'CHEESET', 'CUT8', 'GLOVE',
  'R34', 'RFLIP', 'SQ', 'C8', 'UP', 'SALAM', 'HATUP', 'ST_ROLL', 'ST_HOT'];
const datasets = ['CATS', 'RECIPES', 'SAND_INFO', 'SHELF', 'SHELF_NOTES', 'DEFROST', 'SOURCES', 'FACTORY',
  'ING_LINKS', 'ING_CTX', 'ING_SHELF', 'ING_STOP', 'FONTS'];
const names = [...shared, ...datasets];
const definitions = Object.fromEntries(names.map(name => [name, declaration(name)]));
// Reuse Phase 01's restricted VM approach. Only fixed named declarations from the verified
// file enter the context. No application helpers, event handlers or startup code are loaded.
const values = JSON.parse(runInNewContext(
  `${names.map(name => definitions[name].text).join('\n')}\n` +
  `JSON.stringify({${names.map(name => name === 'ING_STOP' ? 'ING_STOP: [...ING_STOP]' : name).join(',')}})`,
  Object.create(null), { filename, timeout: 1000, contextCodeGeneration: { strings: false, wasm: false } },
));

function locator(start, end = start) {
  return { sourceId, filename, lineStart: start + 1, lineEnd: end + 1 };
}

function arrayRecords(name) {
  const { start, end } = definitions[name];
  const positions = lines.slice(start, end + 1).flatMap((line, offset) =>
    /^\{id:"/.test(line) ? [start + offset] : []);
  assert.equal(positions.length, values[name].length, name);
  return values[name].map((record, index) => {
    const first = positions[index];
    assert.ok(lines[first].startsWith(`{id:${JSON.stringify(record.id)}`));
    const next = positions[index + 1] ?? end;
    const last = lines.findLastIndex((line, lineIndex) => lineIndex < next && lineIndex >= first &&
      line.trim() && !line.trim().startsWith('/*'));
    const raw = lines.slice(first, last + 1).join('\n');
    const code = raw.replace(/"(?:\\.|[^"\\])*"/gu, '""');
    const constantReferences = shared.filter(key => new RegExp(`\\b${key}\\b`).test(code))
      .map(key => ({ key, ...locator(definitions[key].start, definitions[key].end) }));
    return { data: record, locator: locator(first, last), constantReferences };
  });
}

const { FACTORY, ...rawDatasets } = values;
const snapshot = {
  formatVersion: 1,
  classification: 'HISTORICAL_SOURCE_EVIDENCE',
  approvalStatus: 'NOT_APPROVED_FOR_OPERATIONAL_USE',
  source: { id: sourceId, relativePath: filename, sha256, sizeBytes: source.length },
  factory: { version: FACTORY.version, date: FACTORY.date, keys: Object.keys(FACTORY) },
  datasets: Object.fromEntries(datasets.filter(name => name !== 'FACTORY').map(name => [name, rawDatasets[name]])),
  sharedConstants: Object.fromEntries(shared.map(name => [name, rawDatasets[name]])),
  declarationLocators: Object.fromEntries(names.map(name => [name, locator(definitions[name].start, definitions[name].end)])),
  recordProvenance: Object.fromEntries(['RECIPES', 'SAND_INFO', 'SHELF', 'DEFROST'].map(name => [name,
    arrayRecords(name).map(({ data, ...rest }) => ({ id: data.id, ...rest }))])),
  applicationRuleEvidence: [
    { field: 'timerResolution', locator: locator(lineAt('function stepsHtml('), lineAt('function blocksHtml(') - 1) },
    { field: 'ingredientLinkAndMaterialHeuristics', locator: locator(lineAt('function normIng('), lineAt('function baseTargetName(') - 1) },
    { field: 'batchDisplayAndYield', locator: locator(lineAt('function batchDef('), lineAt('function calcHtml(') - 1) },
    { field: 'riceDressingFormula', locator: locator(lineAt('  if(e.target.id==="riceCalc")'), lineAt('  if(e.target.id==="riceCalc")') + 5), coefficients: { sushidza: 0.15, oil: 0.009 }, rounding: 'legacy Math.round' },
  ],
};

const output = join(root, 'data/staging/legacy/legacy-snapshot.json');
const serialized = `${JSON.stringify(snapshot, null, 2)}\n`;
if (process.argv[2] === '--stdout') {
  process.stdout.write(serialized);
} else {
  assert.equal(process.argv.length, 2, 'Usage: node tools/data/extract-legacy.cjs [--stdout]');
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, serialized, 'utf8');
  const { RECIPES, SAND_INFO, DEFROST } = snapshot.datasets;
  console.log(`Preserved ${RECIPES.length} recipes and ${RECIPES.length + SAND_INFO.length + DEFROST.length} addressable cards from ${sha256}`);
}
