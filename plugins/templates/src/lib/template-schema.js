/**
 * The **rendering primitives**, and the attributes
 * that each one accepts.
 *
 * The tables mirror `skills/webhelp-lite-element-rendering/references/reference.md`. The loader
 * rejects a component name or an attribute name that is not listed here, and
 * every listed attribute has a component that reads it by name. A name that
 * only one of the two sides knows is a defect: the loader would accept a
 * binding the DOM never shows, or a component would read an attribute the
 * loader refuses.
 *
 * The table is a `Map` because the descriptor chooses the lookup key. A plain
 * object literal would turn `constructor` or `toString` into a hit. See
 * `skills/webhelp-lite-element-rendering/references/reference.md`.
 */

/** Shared attributes accepted by every content component. */
const SHARED = Object.freeze(['id', 'lang', 'dir', 'role', 'title', 'class']);

/** Content components that accept the shared attributes only. */
const PLAIN_COMPONENTS = Object.freeze([
  'Paragraph', 'Pre', 'ListItem', 'DefinitionList', 'DefinitionEntry',
  'DefinitionTerm', 'DefinitionDescription', 'TableCaption', 'TableHead',
  'TableBody', 'TableFoot', 'TableRow', 'Figure', 'Caption',
  'TableColumnGroup',
]);

/**
 * Control components. They control the descent, the context, repetition, and conditionals.
 *
 * @type {ReadonlyArray<readonly [string, readonly string[]]>}
 */
const CONTROL_COMPONENTS = Object.freeze([
  ['Fragment', []],
  ['Children', []],
  ['Default', []],
  ['ForEach', ['select']],
  ['If', ['test']],
  ['Choose', []],
  ['When', ['test']],
  ['Otherwise', []],
  ['ValueOf', ['select']],
  ['WithContext', ['select']],
]);

/**
 * Component name to accepted attribute names.
 *
 * @type {ReadonlyMap<string, readonly string[]>}
 */
export const TEMPLATE_COMPONENT_ATTRIBUTES = new Map([
  ...CONTROL_COMPONENTS,
  ...contentEntries(PLAIN_COMPONENTS, []),
  ...contentEntries(['Article', 'Section', 'Block', 'Inline', 'Phrase', 'Separator'], ['kind']),
  ...contentEntries(['Heading'], ['level']),
  ...contentEntries(['CodeBlock'], ['language']),
  ...contentEntries(['Tabs', 'CodeGroup'], []),
  ...contentEntries(['Tab'], ['label']),
  ...contentEntries(['List'], ['ordered', 'start']),
  ...contentEntries(['Table'], ['summary']),
  ...contentEntries(['TableColumn'], ['span', 'width']),
  ...contentEntries(['TableCell'], ['header', 'scope', 'colspan', 'rowspan', 'headers']),
  ...contentEntries(['Image'], ['src', 'alt', 'placement', 'scale', 'width', 'height', 'usemap']),
  ...contentEntries(['ImageMap'], ['name']),
  ...contentEntries(['Area'], ['href', 'alt', 'shape', 'coords']),
  ...contentEntries(['Video'], ['src', 'poster', 'controls', 'width', 'height']),
  ...contentEntries(['Audio'], ['src', 'controls']),
  ...contentEntries(['Embed'], ['src', 'format', 'width', 'height']),
  ...contentEntries(['Svg'], ['source', 'src']),
  ...contentEntries(['Math'], ['source', 'display']),
  ...contentEntries(['Link'], ['href', 'format', 'scope']),
  ...contentEntries(['Quote'], ['cite']),
  ...contentEntries(['LinkList'], ['label']),
  ...contentEntries(['Card'], ['href']),
  ...contentEntries(['CardGroup'], []),
  ...contentEntries(['Footnote'], ['marker']),
  ...contentEntries(['Callout'], ['type', 'label']),
  ...contentEntries(['Foldable'], ['summary', 'open']),
  ...contentEntries(['Avatar'], ['src', 'alt', 'name', 'size']),
  ...contentEntries(['Rating'], ['value', 'max', 'label']),
  ...contentEntries(
    ['DataTable'],
    ['sortable', 'filterable', 'filterLabel', 'emptyLabel', 'summary'],
  ),
]);

/**
 * Build allowlist entries for content components.
 *
 * @param {readonly string[]} names Component names.
 * @param {readonly string[]} attrs Attributes on top of the shared ones.
 * @returns {Array<readonly [string, readonly string[]]>} Allowlist entries.
 */
function contentEntries(names, attrs) {
  return names.map((name) => [name, [...SHARED, ...attrs]]);
}
