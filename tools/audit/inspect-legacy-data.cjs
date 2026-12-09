/* Local, read-only analysis of the checked-in SELECT factory dataset. */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const filename = 'pamyatka-povara (6).html';
const html = readFileSync(join(__dirname, '..', '..', filename), 'utf8');
const lines = html.split(/\r?\n/);

function section(start, end) {
  const first = lines.findIndex(line => line.startsWith(start));
  const last = lines.findIndex((line, index) => index > first && line.startsWith(end));
  if (first < 0 || last < 0) throw new Error(`Missing source boundaries: ${start}, ${end}`);
  return lines.slice(first, last).join('\n');
}

// Evaluate the bundled data declarations and pure lookup helpers from this local file.
// Keep browser startup, storage, and event handlers outside the evaluated sections.
const factoryDeclarations = section('const BAKE =', 'const store =');
const ingredientLookups = section('function normIng(', 'function baseTargetName(');
const evaluated = runInNewContext(
  `${factoryDeclarations}\nconst D = FACTORY;\n${ingredientLookups}\n` +
    '({ D, normIng, ING_LINKS, ING_CTX, ING_SHELF, ING_STOP, ingTarget, shelfMatch, defrostMatch, baseItems })',
  Object.create(null),
  { filename, timeout: 1000, contextCodeGeneration: { strings: false, wasm: false } },
);
const { D, normIng, ING_LINKS, ING_CTX, ING_SHELF, ING_STOP, ingTarget, shelfMatch, defrostMatch, baseItems } = evaluated;
const { cats, recipes, sandInfo, shelf, shelfNotes, defrost, sources } = D;
const cards = [...recipes, ...sandInfo, ...defrost];

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function duplicates(items, keyOf) {
  return Object.fromEntries([...groupBy(items, keyOf)].filter(([, group]) => group.length > 1));
}

function histogram(items, keyOf) {
  return Object.fromEntries([...groupBy(items, keyOf)].map(([key, group]) => [key, group.length]));
}

function lineOf(fragment, start = 1) {
  const index = lines.findIndex((line, index) => index >= start - 1 && line.includes(fragment));
  return index < 0 ? null : index + 1;
}

function recordRef(record) {
  return { id: record.id, line: lineOf(`{id:${JSON.stringify(record.id)}`), name: record.name ?? record.title };
}

function hasTab(category, tab) {
  return Boolean(cats[category]?.tabs.some(([key]) => key === tab));
}

function stepEvidence(records) {
  return records.flatMap(record => (record.steps || []).map((step, index) => ({
    record: recordRef(record),
    index,
    text: typeof step === 'string' ? step : step.t,
    inlineTimer: typeof step === 'string' ? null : step.timer ?? null,
    mappedTimer: record.timers?.[index] ?? null,
  })));
}

const recipeSteps = stepEvidence(recipes);
const defrostSteps = stepEvidence(defrost);
const timedSteps = [...recipeSteps, ...defrostSteps].filter(step => step.inlineTimer || step.mappedTimer);
const fixedRows = recipes.flatMap(r => (r.ing || []).map(([name, qty, target]) => ({
  ...recordRef(r), category: r.cat, name, qty, target: target ?? null, kind: target ? 'component' : 'ingredient',
})));
const batchRows = recipes.flatMap(r => (r.batch?.rows || []).map(([name, qty]) => ({
  ...recordRef(r), category: r.cat, name, qty, target: null, kind: 'batch',
})));
const ingredientRows = [...fixedRows.filter(row => !row.target), ...batchRows];
const components = fixedRows.filter(row => row.target);
const ingredientLabels = ingredientRows.map(row => row.name);
const aliases = [...groupBy(ingredientLabels, normIng)]
  .map(([key, labels]) => ({ key, labels: [...new Set(labels)] }))
  .filter(entry => entry.labels.length > 1);
const shelfRows = shelf.flatMap(g => g.rows.map(([name, qualifier, duration]) => ({
  group: g.id, name, qualifier, duration, line: lineOf(JSON.stringify(name), recordRef(g).line),
})));
const sandwichBlocks = sandInfo.flatMap(info => info.blocks);
const rawSapRows = sandwichBlocks.flatMap(block => block.list || []);
const sandwichShelfRows = sandwichBlocks.flatMap(block => block.table || []);
const sourceUsage = histogram(cards.filter(r => r.src), r => r.src);
const categoryTabs = Object.entries(cats).flatMap(([category, c]) => c.tabs.map(([tab, label]) => ({
  category, tab, label,
  recipes: recipes.filter(r => r.cat === category && r.tab === tab).length,
  operationalCards: sandInfo.filter(r => r.cat === category && r.tab === tab).length,
})));
const allRouteTargets = [...Object.values(ING_LINKS), ...Object.values(ING_CTX).flatMap(Object.values)];
const uniqueTargets = [...new Set(allRouteTargets)];
const directLinks = ingredientRows.map(row => ({ ...row, href: ingTarget(row.name, row.category) }));

function invalidRoute(href) {
  const [, view, first, second] = href.split('/');
  if (view === 'r') return !cards.some(r => r.id === first);
  return view !== 'cat' || !hasTab(first, second);
}

const batchChecks = recipes.filter(r => r.batch).map(r => {
  const { sizes, rows, unit = ' г', def = Math.min(2, sizes.length - 1), extra } = r.batch;
  const input = sizes.map((_, index) => Math.round(rows.reduce((sum, [, values]) => sum + values[index], 0) * 1000) / 1000);
  return {
    ...recordRef(r), sizes, unit, def, input, explicitOutput: extra?.out ?? null, explicitRemainder: extra?.rest ?? null,
    rowLengthErrors: rows.filter(([, values]) => values.length !== sizes.length),
    nonPositiveQuantities: rows.flatMap(([name, values]) => values.flatMap((quantity, index) =>
      Number.isFinite(quantity) && quantity > 0 ? [] : [{ name, index, quantity }])),
    defaultIndexValid: Number.isInteger(def) && def >= 0 && def < sizes.length,
    extraLengthsValid: !extra || (extra.out.length === sizes.length && extra.rest.length === sizes.length),
  };
});

const numericQuantity = /^(?<amount>[0-9]+(?:[.,][0-9]+)?)\s*(?<unit>г|шт|порция|порции)(?:\s*\((?<note>.+)\))?(?:\s*\+\s*(?<additional>[0-9]+(?:[.,][0-9]+)?)\s*г)?$/u;
const quantityParts = fixedRows.map(row => ({ row, parts: row.qty.match(numericQuantity)?.groups }));
const numberFromLabel = label => Number(label.replace(',', '.'));
const productSets = recipes.filter(record => record.tab === 'sets').map(record => {
  const rows = quantityParts.filter(item => item.row.id === record.id);
  const componentSum = rows.reduce((total, { row, parts }) => {
    const target = recipes.find(candidate => candidate.id === row.target);
    return total + parseFloat(target?.weight) * numberFromLabel(parts?.amount ?? '');
  }, 0);
  return { ...recordRef(record), declaredWeight: record.weight, componentSum, condimentNotes: record.info ?? [] };
});
const exactName = value => value.trim().toLowerCase().replace(/ё/g, 'е');
const shelfProbes = ['Сыр Чеддер', 'Тортилья', 'Перец халапеньо (кубик 0,5×0,5 см)', 'Филе форели', 'Икра Тобико-масаго']
  .map(name => ({ name, matches: shelfMatch(name).map(({ g, row, score }) => ({ group: g.id, row, score })), defrost: defrostMatch(name) }));
const summary = {
  filename, version: D.version, datasetDate: D.date,
  categories: Object.keys(cats).length, subcategories: categoryTabs.length, categoryTabs,
  recipeRecords: recipes.length,
  finishedRecipeRecords: recipes.filter(r => r.tab !== 'pf').length,
  preparationTabRecords: recipes.filter(r => r.tab === 'pf').length,
  recipeRecordsWithWeight: recipes.filter(r => typeof r.weight === 'string').length,
  operationalSandwichCards: sandInfo.length, defrostCards: defrost.length, addressableCards: cards.length,
  recipeSteps: recipeSteps.length, defrostSteps: defrostSteps.length,
  timedRecipeStepsInline: recipeSteps.filter(step => step.inlineTimer).length,
  timedRecipeStepsByIndex: recipeSteps.filter(step => step.mappedTimer).length,
  timedDefrostSteps: defrostSteps.filter(step => step.inlineTimer || step.mappedTimer).length,
  timedSteps: timedSteps.length,
  timerHistogramSeconds: histogram(timedSteps, step => step.inlineTimer || step.mappedTimer),
  fixedIngredientRows: fixedRows.length - components.length,
  batchTables: batchChecks.length, batchIngredientRows: batchRows.length,
  ingredientsExactLabels: new Set(ingredientLabels).size, normalizedIngredientEntries: baseItems().length,
  fixedAndBatchIngredientUses: ingredientRows.length,
  fixedQuantityUnits: histogram(quantityParts.filter(item => item.parts), item => item.parts.unit),
  componentRows: components.length, distinctComponentTargets: new Set(components.map(row => row.target)).size,
  shelfGroups: shelf.length, shelfRows: shelfRows.length, shelfRowsByGroup: histogram(shelfRows, row => row.group),
  shelfNotes: shelfNotes.length, sandwichBlocks: sandwichBlocks.length,
  sandwichShelfSourceRows: sandwichShelfRows.length, sandwichRawIngredientSapRows: rawSapRows.length,
  sourceCatalogLabels: sources.length, sourceAttributions: Object.values(sourceUsage).reduce((a, b) => a + b, 0),
  distinctAttributedSourceLabels: Object.keys(sourceUsage).length,
  ingredientMappings: {
    globalAliases: Object.keys(ING_LINKS).length, contextAliases: Object.keys(ING_CTX).length,
    contextRules: Object.values(ING_CTX).flatMap(Object.values).length,
    distinctRouteTargets: uniqueTargets.length, shelfAliases: Object.keys(ING_SHELF).length, stopWords: ING_STOP.size,
    mappedIngredientUses: directLinks.filter(row => row.href).length,
    rawIngredientFallbackUses: directLinks.filter(row => !row.href).length,
  },
};

const checks = {
  duplicateCardIds: duplicates(cards.map(recordRef), item => item.id),
  duplicateCardNames: duplicates(cards.map(recordRef), item => exactName(item.name)),
  missingCardIds: cards.filter(r => !r.id).map(recordRef),
  duplicateShelfGroupIds: duplicates(shelf.map(recordRef), item => item.id),
  duplicateShelfLabels: duplicates(shelfRows, item => exactName(item.name)),
  duplicateSourceCatalogLabels: duplicates(sources, item => item),
  unusedSourceCatalogLabelsByCard: sources.filter(source => !sourceUsage[source]),
  cardsWithoutSource: cards.filter(r => !r.src).map(recordRef),
  cardsWhoseSourceLabelIsMissingFromCatalog: cards.filter(r => r.src && !sources.includes(r.src)).map(recordRef),
  invalidCategoryOrTab: [...recipes, ...sandInfo].filter(r => !hasTab(r.cat, r.tab)).map(recordRef),
  invalidIngredientRoutes: uniqueTargets.filter(invalidRoute),
  invalidComponentReferences: components.filter(row => !recipes.some(r => r.id === row.target)),
  duplicateRawSapCodes: duplicates(rawSapRows, row => row[0]),
  implausibleFixedQuantityValues: quantityParts.filter(({ parts }) => !parts || numberFromLabel(parts.amount) <= 0 ||
    (parts.additional && numberFromLabel(parts.additional) <= 0)).map(({ row }) => row),
  compoundFixedQuantities: quantityParts.filter(item => item.parts?.additional).map(({ row }) => row),
  emptyRecipeSteps: recipes.filter(r => !r.steps?.length).map(recordRef),
  invalidStepTexts: [...recipeSteps, ...defrostSteps].filter(step => typeof step.text !== 'string' || !step.text.trim()),
  invalidTimedStepValues: timedSteps.filter(step => !Number.isInteger(step.inlineTimer || step.mappedTimer) || (step.inlineTimer || step.mappedTimer) <= 0),
  invalidMappedTimerIndexes: cards.flatMap(r => Object.keys(r.timers || {})
    .filter(index => !/^\d+$/.test(index) || Number(index) >= (r.steps?.length || 0))
    .map(index => ({ ...recordRef(r), index }))),
  batchShapeErrors: batchChecks.filter(batch => batch.rowLengthErrors.length || !batch.defaultIndexValid || !batch.extraLengthsValid),
  implausibleBatchQuantityValues: batchChecks.filter(batch => batch.nonPositiveQuantities.length),
  gramLabelBatchesWithInputSumDifference: batchChecks.filter(batch => batch.unit.trim() === 'г' && !batch.explicitOutput &&
    batch.sizes.some((size, index) => size !== batch.input[index])).map(({ id, line, name, sizes, input }) => ({ id, line, name, sizes, input })),
  explicitBatchOutputsOverInput: batchChecks.filter(batch => batch.explicitOutput).map(batch => ({
    id: batch.id,
    line: batch.line,
    excess: batch.input.map((input, index) => batch.explicitOutput[index] + batch.explicitRemainder[index] - input),
  })),
  constantUseCounts: Object.fromEntries([...factoryDeclarations.matchAll(/^const ([A-Z][A-Z_0-9]*) =/gm)]
    .map(([, name]) => [name, [...html.matchAll(new RegExp(`\\b${name}\\b`, 'g'))].length - 1])),
};

const details = { aliases, sourceUsage, batchChecks, productSets, components, timedSteps, shelfProbes };
console.log(JSON.stringify({ summary, checks, ...(process.argv.includes('--details') ? { details } : {}) }, null, 2));
