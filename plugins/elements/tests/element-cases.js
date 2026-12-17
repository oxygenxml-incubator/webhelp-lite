/**
 * Small topic trees for the component tests of `elements`, one list for each
 * component module. `expected-html.json` holds the HTML of each tree.
 * `CHANGED` names the cases whose HTML changed on purpose, with the reason.
 */

import GENERATED_TEXT from './generated-text-dita-ot.json';

/**
 * @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode
 * @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} ElementNode
 */

/**
 * Build an element node. An element with an `@xml:lang` gets the
 * `@__generatedText` that `html5-generated-text.xsl` of `core` writes for that
 * language. `generated-text-dita-ot.json` holds the output of the stylesheet
 * with DITA-OT 4.2.4 for each language of the cases.
 *
 * @param {string} tag Element name.
 * @param {string} classValue The `@class` value, for example `- topic/p `.
 * @param {Record<string, string>|null} attrs Other attributes.
 * @param {...(TopicNode|string)} children Child nodes. A string becomes a text node.
 * @returns {ElementNode} The node.
 */
export function e(tag, classValue, attrs, ...children) {
  return {
    kind: 'element',
    tag,
    attrs: withGeneratedText({ class: classValue, ...(attrs || {}) }),
    children: children.map((child) => (typeof child === 'string' ? { kind: 'text', value: child } : child)),
  };
}

export const t = (tag, attrs, ...children) => e(tag, `- topic/${tag} `, attrs, ...children);
const title = (text) => t('title', null, text);
const p = (...children) => t('p', null, ...children);
const topic = (id, ...children) => t('topic', { id }, title('Title'), t('body', null, ...children));

/** @type {Record<string, Array<{ name: string, nodes: TopicNode[] }>>} */
export const CASES = {
  'topic-types': [
    { name: 'topic', nodes: [topic('t1', p('Text'))] },
    { name: 'concept', nodes: [e('concept', '- topic/topic concept/concept ', { id: 'c1', 'xml:lang': 'ar' }, title('C'), e('conbody', '- topic/body concept/conbody ', null, p('Body')))] },
    { name: 'task', nodes: [e('task', '- topic/topic task/task ', { id: 'k1' }, title('K'), e('taskbody', '- topic/body task/taskbody ', null, e('context', '- topic/section task/context ', null, p('Ctx'))))] },
    { name: 'reference', nodes: [e('reference', '- topic/topic reference/reference ', { id: 'r1' }, title('R'), e('refbody', '- topic/body reference/refbody ', null, t('section', null, title('S'), p('x'))))] },
    { name: 'nested topics', nodes: [t('topic', { id: 'a' }, title('A'), t('topic', { id: 'b' }, title('B')))] },
    { name: 'topic nested deeper than six levels', nodes: [['t1', 't2', 't3', 't4', 't5', 't6', 't7'].reduceRight(
      (inner, id) => t('topic', { id }, title(id.toUpperCase()), ...(inner ? [inner] : [])), null)] },
    { name: 'nested topic in a right-to-left topic', nodes: [t('topic', { id: 'r', 'xml:lang': 'he' }, title('R'), t('topic', { id: 'n' }, title('N')))] },
    { name: 'troubleshooting', nodes: [e('troubleshooting', '- topic/topic troubleshooting/troubleshooting ', { id: 'ts' }, title('T'),
      e('troublebody', '- topic/body troubleshooting/troublebody ', null,
        e('condition', '- topic/section troubleshooting/condition ', null, p('Cond')),
        e('troubleSolution', '- topic/bodydiv troubleshooting/troubleSolution ', null,
          e('cause', '- topic/section troubleshooting/cause ', null, p('Cause')),
          e('remedy', '- topic/section troubleshooting/remedy ', null, e('responsibleParty', '- topic/p troubleshooting/responsibleParty ', null, 'Admin')))))] },
  ],
  'body-blocks': [
    { name: 'shortdesc and paragraph', nodes: [topic('t', p('One ', t('b', null, 'bold'), ' ', t('i', null, 'it')))] },
    { name: 'footnote', nodes: [topic('t', p('A', t('fn', { id: 'f1' }, 'Note text')))] },
    { name: 'shortdesc', nodes: [t('topic', { id: 't' }, title('T'), t('shortdesc', null, 'Short'), t('body', null))] },
    { name: 'abstract', nodes: [t('abstract', null, t('shortdesc', null, 'Short'), p('More'))] },
    { name: 'paragraph that holds a list', nodes: [p('Before', t('ul', null, t('li', null, 'item')))] },
    { name: 'footnotes with no id and with a callout', nodes: [topic('t', p('A', t('fn', null, 'Inline'), t('fn', { id: 'f2', callout: '*' }, 'Starred')))] },
    { name: 'footnote of a nested topic', nodes: [t('topic', { id: 'a' }, title('A'), t('body', null, p('x', t('fn', { id: 'f1' }, 'Outer'))),
      t('topic', { id: 'b' }, title('B'), t('body', null, p('y', t('fn', { id: 'f2' }, 'Inner')))))] },
    { name: 'footnote in a topic title', nodes: [t('topic', { id: 'ft' }, t('title', null, 'Title', t('fn', null, 'Title note')), t('body', null, p('Body', t('fn', null, 'Body note'))))] },
  ],
  term: [
    { name: 'term with no target', nodes: [p(t('term', null, 'plain'))] },
    { name: 'glossary term', nodes: [p(t('term', { href: 'gloss.dita', type: 'glossentry', __linkTitle: 'A plant that lives long.' }, 'perennial'))] },
  ],
  phrases: [
    { name: 'phrases', nodes: [p(t('ph', null, 'ph'), e('codeph', '+ topic/ph pr-d/codeph ', null, 'code'), e('sub', '+ topic/ph hi-d/sub ', null, '2'), e('sup', '+ topic/ph hi-d/sup ', null, '3'))] },
    { name: 'codeblock', nodes: [e('codeblock', '+ topic/pre pr-d/codeblock ', { outputclass: 'language-js', 'xml:space': 'preserve' }, 'let a = 1;\n')] },
    { name: 'ui phrases', nodes: [p(e('menucascade', '+ topic/ph ui-d/menucascade ', null, e('uicontrol', '+ topic/ph ui-d/uicontrol ', null, 'File'), e('uicontrol', '+ topic/ph ui-d/uicontrol ', null, 'Open')), ' ', e('filepath', '+ topic/ph sw-d/filepath ', null, '/etc'))] },
    { name: 'trademark', nodes: [p(t('tm', { tmtype: 'reg', __tmFirstUse: 'true' }, 'Acme'), ' ', t('tm', { tmtype: 'tm', __tmFirstUse: 'false' }, 'Acme'))] },
    { name: 'quote and cite', nodes: [p(t('q', null, 'said'), ' ', t('cite', null, 'Book')), t('lq', null, 'Long quote')] },
    { name: 'codeblock from a coderef with blank edges', nodes: [e('codeblock', '+ topic/pre pr-d/codeblock ', null, '\n      greet(name);\n    ')] },
    { name: 'codeblock with line numbers and blank edges', nodes: [e('codeblock', '+ topic/pre pr-d/codeblock ', { outputclass: 'show-line-numbers' }, '\nline one  \nline two\n\n')] },
    { name: 'long quote with a source', nodes: [t('lq', { reftitle: 'The Book', href: 'https://example.com/book', scope: 'external', format: 'html' }, 'Quoted'), t('lq', { reftitle: 'Unlinked' }, 'Plain')] },
    { name: 'shortcut and state', nodes: [p(e('shortcut', '+ topic/keyword ui-d/shortcut ', null, 'Ctrl+S'), ' ', t('state', { name: 'mode', value: 'on' }))] },
    { name: 'XML mentions', nodes: [p(
      e('xmlelement', '+ topic/keyword markup-d/markupname xml-d/xmlelement ', null, 'p'), ' ',
      e('xmlatt', '+ topic/keyword markup-d/markupname xml-d/xmlatt ', null, 'id'), ' ',
      e('textentity', '+ topic/keyword markup-d/markupname xml-d/textentity ', null, 'nbsp'), ' ',
      e('parameterentity', '+ topic/keyword markup-d/markupname xml-d/parameterentity ', null, 'ents'), ' ',
      e('numcharref', '+ topic/keyword markup-d/markupname xml-d/numcharref ', null, '#x20'), ' ',
      e('xmlnsname', '+ topic/keyword markup-d/markupname xml-d/xmlnsname ', null, 'xs'), ' ',
      e('xmlpi', '+ topic/keyword markup-d/markupname xml-d/xmlpi ', null, 'pi'))] },
  ],
  foreign: [
    { name: 'foreign with unknown vocabulary', nodes: [t('foreign', null, 'Fallback')] },
  ],
  'lists-and-task': [
    { name: 'lists', nodes: [t('ul', null, t('li', null, 'a'), t('li', null, 'b')), t('ol', null, t('li', null, 'c'))] },
    { name: 'definition list', nodes: [t('dl', null, t('dlentry', null, t('dt', null, 'Term'), t('dd', null, 'Def')))] },
    { name: 'steps', nodes: [e('steps', '- topic/ol task/steps ', null,
      e('step', '- topic/li task/step ', null, e('cmd', '- topic/ph task/cmd ', null, 'Do it'), e('info', '- topic/itemgroup task/info ', null, 'More')),
      e('step', '- topic/li task/step ', null, e('cmd', '- topic/ph task/cmd ', null, 'Then'), e('stepresult', '- topic/itemgroup task/stepresult ', null, 'Done')))] },
    { name: 'choices', nodes: [e('choices', '- topic/ul task/choices ', null, e('choice', '- topic/li task/choice ', null, 'One'))] },
    { name: 'definition list with a header', nodes: [t('dl', { compact: 'yes' }, t('dlhead', null, t('dthd', null, 'Name'), t('ddhd', null, 'Meaning')), t('dlentry', null, t('dt', null, 'a'), t('dd', null, 'b')))] },
    { name: 'step importance and substeps', nodes: [e('steps', '- topic/ol task/steps ', null,
      e('step', '- topic/li task/step ', { importance: 'optional' }, e('cmd', '- topic/ph task/cmd ', null, 'Maybe'),
        e('substeps', '- topic/ol task/substeps ', null,
          e('substep', '- topic/li task/substep ', { importance: 'required' }, e('cmd', '- topic/ph task/cmd ', null, 'Must')))),
      e('step', '- topic/li task/step ', null, e('cmd', '- topic/ph task/cmd ', null, 'Run'), e('stepxmp', '- topic/itemgroup task/stepxmp ', null, 'run -x')))] },
    { name: 'task parts', nodes: [e('taskbody', '- topic/body task/taskbody ', null,
      e('prereq', '- topic/section task/prereq ', null, p('Before')),
      e('steps-unordered', '- topic/ul task/steps-unordered ', null, e('step', '- topic/li task/step ', null, e('cmd', '- topic/ph task/cmd ', null, 'Any'))),
      e('result', '- topic/section task/result ', null, p('Done')),
      e('tasktroubleshooting', '- topic/section task/tasktroubleshooting ', null, p('Fix')),
      e('postreq', '- topic/section task/postreq ', null, p('After')))] },
    { name: 'parameter list', nodes: [e('parml', '+ topic/dl pr-d/parml ', null, e('plentry', '+ topic/dlentry pr-d/plentry ', null, e('pt', '+ topic/dt pr-d/pt ', null, 'x'), e('pd', '+ topic/dd pr-d/pd ', null, 'value')))] },
    { name: 'step importance in German', nodes: [e('steps', '- topic/ol task/steps ', { 'xml:lang': 'de-DE' },
      e('step', '- topic/li task/step ', { importance: 'required' }, e('cmd', '- topic/ph task/cmd ', null, 'Laden')),
      e('step', '- topic/li task/step ', { importance: 'optional', 'xml:lang': 'fr' }, e('cmd', '- topic/ph task/cmd ', null, 'Vérifier')))] },
    { name: 'step pushed into an ordered list', nodes: [t('ol', null,
      e('step', '- topic/li task/step ', { importance: 'required' }, e('cmd', '- topic/ph task/cmd ', null, 'Replacement command.')))] },
  ],
  media: [
    { name: 'image', nodes: [t('image', { href: 'images/a.png', alt: 'A' })] },
    { name: 'figure with title', nodes: [t('fig', { id: 'f' }, title('Fig title'), t('image', { href: 'b.png', placement: 'break' }))] },
    { name: 'blocked image', nodes: [t('image', { href: 'https://untrusted.example/a.png' })] },
    { name: 'image with an alt element', nodes: [t('image', { href: 'a.png', alt: 'Old' }, t('alt', null, 'The  new\ntext'))] },
    { name: 'image with an authored size', nodes: [t('image', { href: 'a.png', width: '120', height: '2.5in' })] },
    { name: 'break image with align and scalefit', nodes: [t('image', { href: 'a.png', placement: 'break', align: 'center', scalefit: 'yes' })] },
    { name: 'image with no href', nodes: [t('image', null, t('alt', null, 'Missing'))] },
    { name: 'figure with frame and expanse', nodes: [t('fig', { id: 'f', frame: 'topbot', expanse: 'spread' }, t('image', { href: 'b.png', placement: 'break' }))] },
    { name: 'figure with title and description', nodes: [t('fig', { id: 'f' }, title('Fig'), t('desc', null, 'About'), t('image', { href: 'b.png', placement: 'break' }))] },
    { name: 'figure with a description only', nodes: [t('fig', null, t('desc', null, 'About'), t('image', { href: 'b.png', placement: 'break' }))] },
    { name: 'figure group', nodes: [t('fig', { id: 'f' }, title('Outer'), t('figgroup', null, title('Part'), t('image', { href: 'b.png' })))] },
    { name: 'figure and image placeholder in German', nodes: [t('fig', { id: 'f', 'xml:lang': 'de' }, title('Aufbau'), t('image', { placement: 'break' }))] },
  ],
  'embedded-object': [
    { name: 'object with no data', nodes: [t('object', null, 'Fallback')] },
    { name: 'video object', nodes: [t('object', { data: 'movie.mp4', type: 'video/mp4' }, t('desc', null, 'A movie'))] },
    { name: 'blocked frame', nodes: [t('object', { data: 'https://evil.example/x', outputclass: 'iframe' }, t('desc', null, 'Embed'))] },
    { name: 'video with sources, poster, and track', nodes: [t('video', { width: '480', height: '270' },
      t('desc', null, 'A clip'),
      t('video-poster', { href: 'poster.png' }),
      t('media-source', { href: 'clip.webm', format: 'video/webm' }),
      t('media-source', { href: 'clip.mp4', format: 'mp4' }),
      t('media-track', { href: 'en.vtt', kind: 'captions', srclang: 'en' }, 'English'))] },
    { name: 'audio with playback attributes', nodes: [t('audio', { href: 'a.mp3', autoplay: 'true', loop: 'true', muted: 'true', controls: 'false' })] },
    { name: 'video on an untrusted host', nodes: [t('video', { href: 'https://untrusted.example/clip.mp4' }, t('desc', null, 'Clip'))] },
    { name: 'video with no source', nodes: [t('video', null, t('fallback', null, t('p', null, 'No video.')))] },
  ],
  links: [
    { name: 'cross references', nodes: [p(t('xref', { href: 'other.dita#other/p1' }, 'Other'), ' ', t('xref', { href: 'https://example.com', scope: 'external', format: 'html' }, 'Web', t('desc', null, 'Tooltip')))] },
    { name: 'unsafe link', nodes: [p(t('xref', { href: 'javascript:alert(1)' }, 'Bad'))] },
    { name: 'related links', nodes: [t('related-links', null, t('link', { href: 'a.dita' }, t('linktext', null, 'A')), t('linklist', null, title('Group'), t('link', { href: 'b.dita' }, t('linktext', null, 'B'))))] },
    { name: 'family navigation links only', nodes: [t('related-links', null, t('linkpool', null, t('link', { href: 'up.dita', role: 'parent' }, t('linktext', null, 'Up'))), t('linkpool', null, t('link', { href: 'n.dita', role: 'next' }, t('linktext', null, 'N')), t('link', { href: 'p.dita', role: 'previous' }, t('linktext', null, 'P'))))] },
    { name: 'family navigation and child links', nodes: [t('related-links', null, t('linkpool', null, t('link', { href: 'up.dita', role: 'parent' }, t('linktext', null, 'Up')), t('link', { href: 'c.dita', role: 'child' }, t('linktext', null, 'C'))))] },
    { name: 'keyword', nodes: [p(t('keyword', null, 'kw'), ' ', t('keyword', { href: 'k.dita' }, 'linked'))] },
    { name: 'related links by target type', nodes: [t('related-links', null, t('linkpool', null,
      t('link', { href: 'c.dita', type: 'concept' }, t('linktext', null, 'C')),
      t('link', { href: 'k.dita', type: 'task' }, t('linktext', null, 'K')),
      t('link', { href: 'r.dita', type: 'reference' }, t('linktext', null, 'R'), t('desc', null, 'About R'))))] },
    { name: 'related link with no text', nodes: [t('related-links', null, t('link', { href: 'https://example.com/x', scope: 'external', format: 'html' }))] },
    { name: 'linklist title with a colon', nodes: [t('related-links', null, t('linklist', null, title('See also:'), t('desc', null, 'Intro'), t('link', { href: 'b.dita' }, t('linktext', null, 'B')), t('linkinfo', null, 'More')))] },
    { name: 'child link to this document', nodes: [t('related-links', null,
      t('link', { href: 'current.dita#t2', role: 'child' }, t('linktext', null, 'Same page')),
      t('link', { href: 'other.dita', role: 'child' }, t('linktext', null, 'Other page')))] },
    { name: 'cross reference with an empty href', nodes: [p(t('xref', { href: '' }, 'Gone'), ' ', t('xref', { href: '', type: 'fn' }))] },
    { name: 'cross reference with an empty href and no text', nodes: [p('Before', t('xref', { href: '' }), ' after')] },
    { name: 'figure description', nodes: [t('fig', { id: 'f' }, title('Fig'), t('desc', null, 'About the figure'))] },
    { name: 'related links in German', nodes: [t('related-links', { 'xml:lang': 'de' }, t('linkpool', null,
      t('link', { href: 'c.dita', type: 'concept' }, t('linktext', null, 'C')),
      t('link', { href: 'k.dita', type: 'task' }, t('linktext', null, 'K'))))] },
    { name: 'broken link in French', nodes: [p({ kind: 'element', tag: 'xref', attrs: { class: '- topic/xref ', href: '', 'xml:lang': 'fr' }, children: [{ kind: 'text', value: 'Perdu' }] })] },
  ],
  glossary: [
    { name: 'glossary entry', nodes: [e('glossentry', '- topic/topic concept/concept glossentry/glossentry ', { id: 'g' },
      e('glossterm', '- topic/title concept/title glossentry/glossterm ', null, 'Perennial'),
      e('glossdef', '- topic/abstract concept/abstract glossentry/glossdef ', null, 'Lives long.'))] },
    { name: 'glossary group', nodes: [e('glossgroup', '- topic/topic concept/concept glossgroup/glossgroup ', { id: 'gg' }, title('Group'),
      e('glossentry', '- topic/topic concept/concept glossentry/glossentry ', { id: 'ge' },
        e('glossterm', '- topic/title concept/title glossentry/glossterm ', null, 'Term')))] },
  ],
  tables: [
    { name: 'CALS table', nodes: [t('table', { id: 'tb' }, title('Tab'), '\n', t('tgroup', { cols: '2' }, t('colspec', { colname: 'c1' }), t('colspec', { colname: 'c2' }),
      t('thead', null, t('row', null, t('entry', null, 'H1'), t('entry', null, 'H2'))),
      t('tbody', null, '\n ', t('row', null, t('entry', { namest: 'c1', nameend: 'c2' }, 'Span')))))] },
    { name: 'CALS column widths and description', nodes: [t('table', { frame: 'topbot' }, title('Widths'), t('desc', null, 'About the table'),
      t('tgroup', { cols: '2' }, t('colspec', { colname: 'c1', colwidth: '1*' }), t('colspec', { colname: 'c2', colwidth: '3*' }),
        t('tbody', null, t('row', null, t('entry', null, 'A'), t('entry', null, 'B')))))] },
    { name: 'CALS row span moves the next entry', nodes: [t('table', { rowheader: 'firstcol' }, t('tgroup', { cols: '3' },
      t('colspec', { colname: 'c1' }), t('colspec', { colname: 'c2' }), t('colspec', { colname: 'c3', align: 'right', colsep: '0' }),
      t('tbody', null,
        t('row', null, t('entry', { morerows: '1' }, 'Key'), t('entry', null, 'A'), t('entry', null, '1')),
        t('row', { rowsep: '1' }, t('entry', null, 'B'), t('entry', null, '2')))))] },
    { name: 'CALS character alignment', nodes: [t('table', null, t('tgroup', { cols: '1', align: 'char', char: '.' },
      t('tbody', null, t('row', null, t('entry', null, '1.5')), t('row', null, t('entry', null, '10.25')))))] },
    { name: 'simple table', nodes: [t('simpletable', null, t('sthead', null, t('stentry', null, 'H')), t('strow', null, t('stentry', null, 'V')))] },
    { name: 'simple table key column and short row', nodes: [t('simpletable', { keycol: '1', relcolwidth: '1* 2*' },
      t('strow', null, t('stentry', null, 'Name'), t('stentry', null, 'Value')),
      t('strow', null, t('stentry', null, 'Only')))] },
    { name: 'simple table spans', nodes: [t('simpletable', null,
      t('strow', null, t('stentry', { rowspan: '2' }, 'Tall'), t('stentry', null, 'A')),
      t('strow', null, t('stentry', null, 'B')),
      t('strow', null, t('stentry', { colspan: '2' }, 'Wide')))] },
    { name: 'table caption in French', nodes: [t('table', { 'xml:lang': 'fr' }, title('Ports'), t('tgroup', { cols: '1' },
      t('tbody', null, t('row', null, t('entry', null, '8080')))))] },
  ],
  'task-tables': [
    { name: 'properties', nodes: [e('properties', '- topic/simpletable reference/properties ', null,
      e('prophead', '- topic/sthead reference/prophead ', null, e('proptypehd', '- topic/stentry reference/proptypehd ', null, 'Type')),
      e('property', '- topic/strow reference/property ', null, e('proptype', '- topic/stentry reference/proptype ', null, 'string')))] },
    { name: 'properties with no header row', nodes: [e('properties', '- topic/simpletable reference/properties ', null,
      e('property', '- topic/strow reference/property ', null,
        e('propvalue', '- topic/stentry reference/propvalue ', null, 'on'), e('propdesc', '- topic/stentry reference/propdesc ', null, 'Turns it on')))] },
    { name: 'properties with no header row in German', nodes: [e('properties', '- topic/simpletable reference/properties ', { 'xml:lang': 'de' },
      e('property', '- topic/strow reference/property ', null,
        e('proptype', '- topic/stentry reference/proptype ', null, 'Zahl'), e('propvalue', '- topic/stentry reference/propvalue ', null, '1'),
        e('propdesc', '- topic/stentry reference/propdesc ', null, 'Eins')))] },
    { name: 'choice table', nodes: [e('choicetable', '- topic/simpletable task/choicetable ', null,
      e('chrow', '- topic/strow task/chrow ', null, e('choption', '- topic/stentry task/choption ', null, 'A'), e('chdesc', '- topic/stentry task/chdesc ', null, 'Do A')))] },
  ],
  notes: [
    { name: 'notes', nodes: [t('note', null, 'Plain'), t('note', { type: 'warning' }, 'Warn'), t('note', { type: 'other', othertype: 'Custom' }, 'Other')] },
    { name: 'note types', nodes: [t('note', { type: 'tip' }, 'Hint'), t('note', { type: 'important' }, 'Key'), t('note', { type: 'caution' }, 'Care')] },
    { name: 'note title from spectitle and other type', nodes: [t('note', { spectitle: 'Read me' }, 'A'), t('note', { type: 'other' }, 'B'), t('note', { type: 'notice' }, 'C'), t('note', { type: 'danger' }, 'D')] },
    { name: 'notes in other languages', nodes: [t('note', null, 'Topic language'),
      t('note', { type: 'tip', 'xml:lang': 'fr-FR' }, 'Conseil'), t('note', { type: 'important', 'xml:lang': 'zh-CN' }, 'Zh'),
      t('note', { type: 'caution', 'xml:lang': 'ja' }, 'Ja'), t('note', { type: 'notice', 'xml:lang': 'nl' }, 'Nl'),
      t('section', { 'xml:lang': 'de-AT' }, t('note', { type: 'warning' }, 'De')), t('note', { 'xml:lang': 'pt-BR' }, 'Pt')] },
  ],
  hazard: [
    { name: 'hazard statement', nodes: [e('hazardstatement', '+ topic/note hazard-d/hazardstatement ', { type: 'danger' },
      e('messagepanel', '+ topic/ul hazard-d/messagepanel ', null,
        e('typeofhazard', '+ topic/li hazard-d/typeofhazard ', null, 'Heat'),
        e('consequence', '+ topic/li hazard-d/consequence ', null, 'Burns'),
        e('howtoavoid', '+ topic/li hazard-d/howtoavoid ', null, 'Wait')))] },
    { name: 'hazard statement with no type, other type, and a symbol', nodes: [
      e('hazardstatement', '+ topic/note hazard-d/hazardstatement ', null,
        e('messagepanel', '+ topic/ul hazard-d/messagepanel ', null, e('typeofhazard', '+ topic/li hazard-d/typeofhazard ', null, 'Sharp'))),
      e('hazardstatement', '+ topic/note hazard-d/hazardstatement ', { type: 'other', othertype: 'Hot surface' },
        e('messagepanel', '+ topic/ul hazard-d/messagepanel ', null, e('typeofhazard', '+ topic/li hazard-d/typeofhazard ', null, 'Heat')),
        e('hazardsymbol', '+ topic/image hazard-d/hazardsymbol ', { href: 'hot.svg', placement: 'break' }))] },
    { name: 'hazard statements in French', nodes: [
      e('hazardstatement', '+ topic/note hazard-d/hazardstatement ', { type: 'caution', 'xml:lang': 'fr' },
        e('messagepanel', '+ topic/ul hazard-d/messagepanel ', null, e('typeofhazard', '+ topic/li hazard-d/typeofhazard ', null, 'Chaud'))),
      e('hazardstatement', '+ topic/note hazard-d/hazardstatement ', { type: 'warning', 'xml:lang': 'fr' },
        e('messagepanel', '+ topic/ul hazard-d/messagepanel ', null, e('typeofhazard', '+ topic/li hazard-d/typeofhazard ', null, 'Glissant')))] },
  ],
  'metadata-null': [
    { name: 'list after text and an index term', nodes: [p('Values:', t('indexterm', null, 'idx'), t('ul', null, t('li', null, 'a')))] },
    { name: 'metadata renders nothing', nodes: [t('topic', { id: 'm' }, title('M'), t('prolog', null, t('metadata', null, t('keywords', null, t('keyword', null, 'k')))), t('body', null, p('x', t('indexterm', null, 'idx'), t('draft-comment', null, 'secret'))))] },
  ],
  sections: [
    { name: 'section and example', nodes: [t('section', { id: 's' }, title('Sec'), p('x')), t('example', null, title('Ex'), p('y'))] },
    { name: 'pre and lines', nodes: [t('pre', { 'xml:space': 'preserve' }, 'a\n  b'), t('lines', null, 'l1\nl2')] },
    { name: 'section title from spectitle and refsyn', nodes: [t('section', { spectitle: 'Special' }, p('x')), e('refsyn', '- topic/section reference/refsyn ', null, title('Syntax'), p('y'))] },
    { name: 'preformatted text with blank edges', nodes: [t('pre', null, '\n  code  \n\n'), e('screen', '+ topic/pre ui-d/screen ', null, '\n$ ls\n')] },
    { name: 'language, direction, and text after a phrase', nodes: [t('section', { 'xml:lang': 'ar', dir: 'rtl' }, p('x')), p(t('ph', null, 'a'), t('ul', { dir: 'lro' }, t('li', null, 'b')))] },
    { name: 'unknown element', nodes: [e('mystery', '- custom/mystery ', null, 'text')] },
  ],
  'supplemental-elements': [
    { name: 'keyword spans', nodes: [p(e('wintitle', '+ topic/keyword ui-d/wintitle ', null, 'Win'), ' ', e('varname', '+ topic/keyword sw-d/varname ', null, 'v'))] },
    { name: 'simple list', nodes: [t('sl', null, t('sli', null, 'a'))] },
    { name: 'script and style render nothing', nodes: [p('x', { kind: 'element', tag: 'script', attrs: {}, children: [{ kind: 'text', value: 'alert(1)' }] }, { kind: 'element', tag: 'style', attrs: {}, children: [{ kind: 'text', value: 'p{}' }] })] },
    { name: 'transparent linkpool', nodes: [t('related-links', null, t('linkpool', null, t('link', { href: 'a.dita' }, t('linktext', null, 'A'))))] },
  ],
  specialization: [
    { name: 'specialized note', nodes: [e('caution-note', '- topic/note acme-d/caution-note ', { type: 'caution' }, 'Careful')] },
    { name: 'specialized paragraph', nodes: [e('para', '- topic/p acme/para ', null, 'Text')] },
  ],
  equations: [
    { name: 'equation block with a number', nodes: [e('equation-block', '+ topic/div equation-d/equation-block ', { id: 'eb' }, 'a+b=c', e('equation-number', '+ topic/ph equation-d/equation-number ', null, '(1)'))] },
    { name: 'equation block with an empty number', nodes: [e('equation-block', '+ topic/div equation-d/equation-block ', null, 'y', e('equation-number', '+ topic/ph equation-d/equation-number ', null))] },
    { name: 'inline equation', nodes: [p('Inline ', e('equation-inline', '+ topic/ph equation-d/equation-inline ', null, 'E=mc2'), ' text.')] },
    { name: 'equation figure', nodes: [e('equation-figure', '+ topic/fig equation-d/equation-figure ', null, title('Energy'),
      e('equation-block', '+ topic/div equation-d/equation-block ', null, 'z', e('equation-number', '+ topic/ph equation-d/equation-number ', null, '2')))] },
  ],
  'syntax-diagram': [
    { name: 'groups and notes', nodes: [e('syntaxdiagram', '+ topic/fig pr-d/syntaxdiagram ', null, title('Copy'),
      e('groupseq', '+ topic/figgroup pr-d/groupseq ', null, kwd('COPY'),
        e('groupchoice', '+ topic/figgroup pr-d/groupchoice ', { importance: 'optional' }, kwd('A'), e('kwd', '+ topic/keyword pr-d/kwd ', { importance: 'default' }, 'B')),
        e('groupseq', '+ topic/figgroup pr-d/groupseq ', null, e('kwd', '+ topic/keyword pr-d/kwd ', { importance: 'optional' }, 'TO'), e('repsep', '+ topic/figgroup pr-d/repsep ', null, ',')),
        e('groupcomp', '+ topic/figgroup pr-d/groupcomp ', null, e('delim', '+ topic/ph pr-d/delim ', null, '='), e('oper', '+ topic/ph pr-d/oper ', null, '+')),
        e('synnoteref', '+ topic/xref pr-d/synnoteref ', { href: '#t/n1' })),
      e('synnote', '+ topic/fn pr-d/synnote ', { id: 'n1' }, 'A note.'))] },
    { name: 'fragment and syntax block', nodes: [e('syntaxdiagram', '+ topic/fig pr-d/syntaxdiagram ', null,
      e('fragment', '+ topic/figgroup pr-d/fragment ', null, title('Frag'), e('groupchoice', '+ topic/figgroup pr-d/groupchoice ', null, kwd('X'), kwd('Y'))),
      e('synblk', '+ topic/figgroup pr-d/synblk ', null, title('Block'), e('groupseq', '+ topic/figgroup pr-d/groupseq ', null, kwd('Z'))))] },
  ],
  learning: [
    { name: 'true or false interaction', nodes: [lc('lcTrueFalse', 'fig', 'learningInteractionBase-d/lcInteractionBase', title('Check'),
      lc('lcQuestion', 'p', 'learningInteractionBase-d/lcQuestion', 'Is it true?'),
      lc('lcAnswerOptionGroup', 'ul', '',
        lc('lcAnswerOption', 'li', '', lc('lcAnswerContent', 'p', '', 'True'), lc('lcCorrectResponse', 'data', ''), lc('lcFeedback', 'p', '', 'Yes.')),
        lc('lcAnswerOption', 'li', '', lc('lcAnswerContent', 'p', '', 'False'))),
      lc('lcFeedbackCorrect', 'p', '', 'Good.'))] },
    { name: 'sequencing interaction', nodes: [lc('lcSequencing', 'fig', 'learningInteractionBase-d/lcInteractionBase',
      lc('lcQuestion', 'p', 'learningInteractionBase-d/lcQuestion', 'Order them.'),
      lc('lcSequenceOptionGroup', 'ol', '', lc('lcSequenceOption', 'li', '', lc('lcAnswerContent', 'p', '', 'One'), lc('lcSequence', 'data', '', null, { value: '1' }))))] },
    { name: 'matching table', nodes: [lc('lcMatchTable', 'simpletable', '',
      lc('lcMatchingHeader', 'sthead', '', lc('lcItem', 'stentry', '', 'Left'), lc('lcMatchingItem', 'stentry', '', 'Right')),
      lc('lcMatchingPair', 'strow', '', lc('lcItem', 'stentry', '', 'a'), lc('lcMatchingItem', 'stentry', '', 'b')))] },
    { name: 'learning 2 interaction', nodes: [lc2('lcTrueFalse2', 'learningInteractionBase2-d/lcInteractionBase2',
      lc2('lcQuestion2', 'learningInteractionBase2-d/lcQuestionBase2', p('Is it true?')),
      e('lcAnswerOptionGroup2', '+ topic/ul learning2-d/lcAnswerOptionGroup2 ', null,
        e('lcAnswerOption2', '+ topic/li learning2-d/lcAnswerOption2 ', null, lc2('lcAnswerContent2', '', p('True')), lc2('lcFeedback2', '', p('Yes.')))))] },
    { name: 'objectives', nodes: [e('lcObjectives', '- topic/section learningBase/lcObjectives ', null,
      e('lcObjectivesStem', '- topic/ph learningBase/lcObjectivesStem ', null, 'You will:'),
      e('lcObjectivesGroup', '- topic/ul learningBase/lcObjectivesGroup ', null, e('lcObjective', '- topic/li learningBase/lcObjective ', null, 'Learn')))] },
  ],
  'ditaval-flags': [
    { name: 'text flags and style', nodes: [p(startprop({ color: 'red', backcolor: 'yellow', style: 'bold' }, flag('startflag', null, 'START')), 'Flagged.',
      endprop({}, flag('endflag', null, 'END')))] },
    { name: 'image flags', nodes: [p(startprop({}, flag('startflag', { imageref: 'start.png' }, 'Start')), 'Flagged.', endprop({}, flag('endflag', { imageref: 'end.png' })))] },
    { name: 'blocked image flag', nodes: [p(startprop({}, flag('startflag', { imageref: 'https://untrusted.example/start.png' }, 'Start')), 'Flagged.')] },
    { name: 'change bar', nodes: [p(startprop({ changebar: 'solid' }, null, 'revprop'), 'Changed.')] },
    { name: 'flagged table', nodes: [t('table', null, startprop({ color: 'red' }, flag('startflag', null, 'START')),
      t('tgroup', { cols: '1' }, t('tbody', null, t('row', null, t('entry', null, 'V')))), endprop({}, flag('endflag', null, 'END')))] },
    { name: 'flagged simple table', nodes: [t('simpletable', null, startprop({ color: 'red' }, flag('startflag', null, 'START')),
      t('strow', null, t('stentry', null, 'V')), endprop({}, flag('endflag', null, 'END')))] },
  ],
};

/**
 * @param {string} tag Element name of the learning domain.
 * @param {string} base Type name of the base element, for example `p`.
 * @param {string} middle The token between the base and the element, or an empty string.
 * @param {...(TopicNode|string|null|Record<string, string>)} rest Children. A last object that is not a node gives the attributes.
 * @returns {ElementNode} The node, with the `@class` of the `learning-d` domain.
 */
function lc(tag, base, middle, ...rest) {
  const attrs = rest.length > 1 && rest[rest.length - 1] && typeof rest[rest.length - 1] === 'object' && !('kind' in rest[rest.length - 1])
    ? rest.pop() : null;
  const children = rest.filter((child) => child !== null);
  return e(tag, `+ topic/${base} ${middle ? `${middle} ` : ''}learning-d/${tag} `, attrs, ...children);
}

/**
 * @param {string} tag Element name of the `learning2` domain.
 * @param {string} middle The token between `topic/div` and the element, or an empty string.
 * @param {...TopicNode} children Children.
 * @returns {ElementNode} The node, a `topic/div` of the `learning2-d` domain.
 */
function lc2(tag, middle, ...children) {
  return e(tag, `+ topic/div ${middle ? `${middle} ` : ''}learning2-d/${tag} `, null, ...children);
}

/**
 * @param {string} text Keyword text.
 * @returns {ElementNode} A `kwd` of the programming domain.
 */
function kwd(text) {
  return e('kwd', '+ topic/keyword pr-d/kwd ', null, text);
}

/**
 * A DITAVAL element in a flag marker. DITA-OT copies it with no `@class`.
 *
 * @param {string} tag Element name.
 * @param {Record<string, string>|null} attrs Attributes.
 * @param {string} [altText] The text of its `alt-text` child.
 * @returns {ElementNode} The node.
 */
function flag(tag, attrs, altText) {
  const alt = { kind: 'element', tag: 'alt-text', attrs: {}, children: [{ kind: 'text', value: altText ?? '' }] };
  return { kind: 'element', tag, attrs: attrs ?? {}, children: altText === undefined ? [] : [alt] };
}

/**
 * @param {Record<string, string>} ruleAttrs Attributes of the rule.
 * @param {ElementNode|null} startflag The flag of the rule, or null.
 * @param {string} [ruleTag] `prop` or `revprop`.
 * @returns {ElementNode} A `ditaval-startprop` marker.
 */
function startprop(ruleAttrs, startflag, ruleTag = 'prop') {
  const rule = { kind: 'element', tag: ruleTag, attrs: ruleAttrs, children: startflag ? [startflag] : [] };
  return e('ditaval-startprop', '+ topic/foreign ditaot-d/ditaval-startprop ', null, rule);
}

/**
 * @param {Record<string, string>} ruleAttrs Attributes of the rule.
 * @param {ElementNode} endflag The flag of the rule.
 * @returns {ElementNode} A `ditaval-endprop` marker.
 */
function endprop(ruleAttrs, endflag) {
  const rule = { kind: 'element', tag: 'prop', attrs: ruleAttrs, children: [endflag] };
  return e('ditaval-endprop', '+ topic/foreign ditaot-d/ditaval-endprop ', null, rule);
}

/**
 * Cases whose expected HTML changed on purpose, with the reason.
 *
 * @type {Record<string, string>}
 */
export const CHANGED = {
  'body-blocks/footnotes with no id and with a callout': 'The callout and the listed note link to each other (fnsrc_ and fntarg_ anchors), as in the html5 output.',
  'links/child link to this document': 'A child link to a topic of the same page shows, as in the html5 output of a chunk="to-content" page.',
  'phrases/codeblock from a coderef with blank edges': 'The code block keeps its last line of spaces before the end tag, as the html5 output does: the reader sees it as an empty line.',
  'phrases/codeblock with line numbers and blank edges': 'The code block keeps the line break after its start tag and its last line, as the html5 output does. Only the spaces at the end of a line are dropped.',
  'sections/preformatted text with blank edges': 'The preformatted text keeps the line break after its start tag and its last line, as the html5 output does. Only the spaces at the end of a line are dropped.',
  'lists-and-task/step importance in German': 'The labels are the strings that DITA-OT writes for the language. The French "Optional" string of DITA-OT ends with a space, as in the html5 output.',
  'media/figure and image placeholder in German': 'DITA-OT has no string for the image placeholder, because html5 writes none, so the placeholder text is English.',
  'links/related links in German': 'DITA-OT has no string for the related links area heading, because html5 writes none, so the heading is English. The group headings are the DITA-OT strings.',
  'links/broken link in French': 'DITA-OT has no string for the title of a broken link, because html5 writes none, so the title is English.',
  'notes/notes in other languages': 'DITA-OT writes the strings of each of its languages, so a note in Portuguese gets the Portuguese label.',
  'tables/CALS table': 'The table renders in a table frame with the html5 classes (table, frame-all, thead, row, entry). A header entry renders as th with scope, as in html5.',
  'tables/simple table': 'The simple table renders in a table frame with the html5 frame class, and each cell gets the class of its content.',
  'task-tables/properties': 'The properties table renders in a table frame. A cell sits in the column of its element type.',
  'task-tables/choice table': 'The choice table gets the header row that html5 generates, and the option in the key column renders as a row header.',
  'links/family navigation links only': 'The breadcrumb and the pager show the parent, the next, and the previous topic, so the related links leave out these links.',
  'links/family navigation and child links': 'The breadcrumb shows the parent topic, so the related links leave out the parent link. The child link is in the group of the child topics, with its html5 heading.',
  'links/related links': 'The related links sort the links into the groups of the html5 output. Each group and each top-level linklist has a heading, under one area heading.',
  'supplemental-elements/transparent linkpool': 'The links of a linkpool render in the group of the html5 output, with its heading.',
  'media/image': 'The image renders as html5 does, and it is marked as pending until it loads, so the style sheet reserves its box.',
  'media/figure with title': 'The break image is marked as pending until it loads, so the style sheet reserves its box.',
  'media/blocked image': 'A blocked image shows a placeholder box with its alternate text. A hidden image keeps the blocked source and loads nothing.',
  'links/figure description': 'The description of a figure is in the caption, after the title, as in the html5 output.',
  'embedded-object/video object': 'The video renders in a player box that keeps its size while the media loads, with the media type of the object.',
  'foreign/foreign with unknown vocabulary': 'The foreign element gets the html5 class foreign.',
  'term/glossary term': 'RTerm renders the resolved href and @__linkTitle, as the html5 transtype does. The plugin branch removed @keyref and rendered no link. A paragraph renders as p.p, as in html5.',
  'specialization/specialized note': 'Component selection reads the @class tokens first, so a specialized note renders as a note. The note label is in a bdi element, and the colon after CAUTION is in note__colon.',
  'specialization/specialized paragraph': 'Component selection reads the @class tokens first, so a specialized paragraph renders as a paragraph. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'topic-types/topic': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'topic-types/concept': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'topic-types/task': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. A task part renders as section.section with the class of the part, as in html5. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'topic-types/reference': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. A section renders as section.section and its title gets the html5 class sectiontitle. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'topic-types/nested topics': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction.',
  'topic-types/troubleshooting': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. The troubleshooting parts render as section.section with the class of the part. The responsible party renders as p.p.responsibleParty, as in html5. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'body-blocks/shortdesc and paragraph': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'body-blocks/footnote': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. The footnote text moves to the footnote list at the end of the topic, as in html5. A footnote with an id shows no callout at its location.',
  'body-blocks/shortdesc': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction.',
  'term/term with no target': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'phrases/phrases': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role. A short code phrase with no space gets the token class, so it does not break.',
  'phrases/ui phrases': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role. A short code phrase with no space gets the token class, so it does not break.',
  'phrases/trademark': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'phrases/quote and cite': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'lists-and-task/lists': 'The lists render with the html5 classes ul, ol, and li.',
  'lists-and-task/definition list': 'The definition list renders with the html5 classes dl, dt dlterm, and dd.',
  'lists-and-task/steps': 'The steps render in section.steps-container with the html5 classes (ol steps, li step, ph cmd). Text after a block gets dita-after-text.',
  'lists-and-task/choices': 'The choices render with the html5 classes ul choices and li choice.',
  'lists-and-task/parameter list': 'The parameter list renders with the html5 dl classes.',
  'embedded-object/video with no source': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'links/cross references': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'links/unsafe link': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'links/keyword': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'links/cross reference with an empty href': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'glossary/glossary entry': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. The glossary definition gets the html5 classes abstract and glossdef.',
  'notes/notes': 'The note label is in a bdi element, so a label in another direction does not mix with the note text.',
  'notes/note types': 'The note label is in a bdi element. The colon after a signal word (CAUTION, DANGER) is in note__colon, so the style sheet can hide it in the signal band.',
  'hazard/hazard statement': 'The messages and the symbols of a hazard statement are in hazardstatement__body, so the symbols sit in a column next to the messages.',
  'metadata-null/metadata renders nothing': 'A heading with no direction from the topic gets dir="auto", so its text sets the direction. A paragraph that holds a draft comment holds a block, so it renders as div.p.',
  'sections/section and example': 'A section renders as section.section and an example as section.section.example, as in html5. A section title gets the class sectiontitle. A heading with no direction from the topic gets dir="auto", so its text sets the direction. A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'sections/pre and lines': 'A pre renders as pre.pre with its text in pre__text, and lines as p.lines, as in html5.',
  'supplemental-elements/keyword spans': 'A paragraph renders as p.p, as in html5. A paragraph that holds a block renders as div.p with the paragraph role.',
  'supplemental-elements/simple list': 'The simple list renders with the html5 classes ul sl.',
};

/**
 * @param {Record<string, string>} attrs Element attributes.
 * @returns {Record<string, string>} The attributes, with the generated text of their `@xml:lang`.
 */
function withGeneratedText(attrs) {
  const text = GENERATED_TEXT[attrs['xml:lang']];
  return text && !attrs.__generatedText ? { ...attrs, __generatedText: JSON.stringify(text) } : attrs;
}
