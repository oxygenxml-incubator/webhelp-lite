import fs from 'node:fs';

import { parse } from '@babel/parser';

import { listPluginSources } from '../util/plugin-sources.js';

/** Words that name a planning concept in an identifier or a string. */
const PLANNING_WORDS = new Set(['slot', 'slots', 'planned', 'planner', 'planning']);

/**
 * Words that name a planning concept in an identifier only. A string can hold
 * them as an HTML value, for example `loading="lazy"`.
 */
const IDENTIFIER_PLANNING_WORDS = new Set(['lazy']);

/** Attributes the renderer must not read: DITA-OT resolves them. */
const REFERENCE_ATTRIBUTES = new Set(['keyref', 'conref', 'conkeyref']);

/** Word pairs that name a key resolver or a glossary loader. */
const FORBIDDEN_PAIRS = [
  ['key', 'resolver'],
  ['key', 'resolution'],
  ['resolve', 'key'],
  ['glossary', 'loader'],
  ['load', 'glossary'],
];

/**
 * Find the code that names a planning concept in the source of the plugins.
 *
 * The guard reads identifiers, JSX names, and string literals. It does not read
 * comments, so a comment can still explain why a concept is absent.
 *
 * @param {string} rootDir Repository root that holds `plugins/`.
 * @returns {string[]} One message for each forbidden name.
 */
export function findPlanningNames(rootDir) {
  const findings = [];
  for (const source of listPluginSources(rootDir, { subdirectories: ['src'] })) {
    for (const { name, line, isString } of namesOf(fs.readFileSync(source.file, 'utf8'))) {
      const reason = forbiddenReason(name, isString);
      if (reason) findings.push(`${source.relative}:${line} '${name}': ${reason}`);
    }
  }
  return findings;
}

function forbiddenReason(name, isString) {
  const words = wordsOf(name);
  if (REFERENCE_ATTRIBUTES.has(name.toLowerCase()) || words.some((word) => REFERENCE_ATTRIBUTES.has(word))) {
    return 'reads a reference attribute';
  }
  const planning = words.find((word) => PLANNING_WORDS.has(word) || (!isString && IDENTIFIER_PLANNING_WORDS.has(word)));
  if (planning) return `names '${planning}'`;
  const pair = FORBIDDEN_PAIRS.find(([first, second]) => containsPair(words, first, second));
  return pair ? `names '${pair.join(' ')}'` : null;
}

function containsPair(words, first, second) {
  return words.some((word, index) => word.startsWith(first) && (words[index + 1] ?? '').startsWith(second));
}

function wordsOf(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word.toLowerCase());
}

function namesOf(text) {
  const ast = parse(text, { sourceType: 'module', plugins: ['jsx'] });
  const names = [];
  visit(ast.program, (node) => {
    const name = nameOf(node);
    const isString = node.type === 'StringLiteral' || node.type === 'TemplateElement';
    if (name) names.push({ name, line: node.loc?.start.line ?? 0, isString });
  });
  return names;
}

function nameOf(node) {
  switch (node.type) {
    case 'Identifier':
    case 'JSXIdentifier':
    case 'PrivateName':
      return node.name ?? node.id?.name ?? null;
    case 'StringLiteral':
      return node.value;
    case 'TemplateElement':
      return node.value.cooked ?? null;
    default:
      return null;
  }
}

function visit(node, onNode) {
  if (!node || typeof node.type !== 'string') return;
  onNode(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'leadingComments' || key === 'trailingComments' || key === 'innerComments') continue;
    if (Array.isArray(value)) value.forEach((child) => visit(child, onNode));
    else if (value && typeof value === 'object') visit(value, onNode);
  }
}
