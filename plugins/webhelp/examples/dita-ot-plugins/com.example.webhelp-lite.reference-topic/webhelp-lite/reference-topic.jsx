/**
 * The topic page of a reference site: a Copy button on each code block, and
 * "Was this page helpful?" under each topic.
 *
 * - `elements` is the element selector of the module. It gives the element
 *   component `CopyCodeBlock` to each element whose `@class` has the
 *   `pr-d/codeblock` token. `ElementDefault` renders the code block as WebHelp
 *   renders it, so the component only adds the button around it.
 * - `TopicTemplate` replaces the topic page of the default skin. Its
 *   `afterTopic` area holds the feedback question. It reads the topic title
 *   with the `useTopic()` hook of the customization API.
 */

import { useState } from 'react';
import { ElementDefault, useDitaElement } from '@oxygenxml/webhelp-lite-core';
import { StaticDefault, useTopic } from '@oxygenxml/webhelp-lite/skin';

/**
 * The topic page.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return <StaticDefault.TopicTemplate afterTopic={<Feedback />} />;
}

/**
 * A code block with a Copy button.
 *
 * @returns {import('react').ReactElement} The code block.
 */
function CopyCodeBlock() {
  const { node } = useDitaElement();
  const [copied, setCopied] = useState(false);
  const text = textOf(node);
  const copy = async () => {
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="example-copy-code">
      <button type="button" className="example-copy-code__button" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
      <ElementDefault />
    </div>
  );
}

/**
 * @param {{kind: string, value?: string, children?: object[]}} node A node of the topic tree.
 * @returns {string} The text of the node and of its descendants.
 */
function textOf(node) {
  return node.kind === 'text' ? node.value : (node.children ?? []).map(textOf).join('');
}

/**
 * The feedback question, and the answer after a click.
 *
 * @returns {import('react').ReactElement} The feedback box.
 */
function Feedback() {
  const topic = useTopic();
  const [answer, setAnswer] = useState(null);
  return (
    <aside className="example-feedback" aria-label="Feedback">
      {answer === null ? (
        <>
          <span>Was “{topic.title}” helpful?</span>
          <button type="button" onClick={() => setAnswer('yes')}>Yes</button>
          <button type="button" onClick={() => setAnswer('no')}>No</button>
        </>
      ) : (
        <span role="status">Thank you. You answered “{answer}” for “{topic.title}”.</span>
      )}
    </aside>
  );
}

/**
 * The element selector of the module.
 *
 * @param {string} elementClass The `@class` value of an element, for example `- topic/pre pr-d/codeblock `.
 * @returns {Function|null} The element component, or null to keep the output of WebHelp.
 */
export function elements(elementClass) {
  return elementClass.includes(' pr-d/codeblock ') ? CopyCodeBlock : null;
}
