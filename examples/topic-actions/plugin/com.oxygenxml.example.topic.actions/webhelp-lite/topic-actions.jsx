/**
 * Page actions for documentation that lives in a Git repository: a toolbar
 * above each topic (edit, report an issue, copy the link, print), and below it
 * a feedback box, the previous and next cards, and the `[` and `]` shortcuts.
 *
 * Every class that starts with `qta-` has its rule in `topic-actions.css`.
 */

import { useEffect, useId, useState } from 'react';
import { Pager, StaticDefault, useNavigate, usePublication, useReadingOrder, useTopic } from '@oxygenxml/webhelp-lite/skin';

// `useTopic().sourcePath` is relative to the directory of the root map, which is `content/`.
const EDIT_BASE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/edit/main/examples/topic-actions/content/';
const NEW_ISSUE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/issues/new';
const SOURCE_URL = 'https://github.com/oxygenxml-incubator/webhelp-lite/tree/main/examples/topic-actions';

const NO_REASONS = [
  'The steps did not work',
  'Something is missing',
  'The text is hard to understand',
  'The page has an error',
];

/**
 * The topic page: the toolbar above the topic, the feedback box under it, the
 * pager with the shortcut hint, and a short footer.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function TopicTemplate() {
  return (
    <StaticDefault.TopicTemplate
      beforeTopic={<ActionBar />}
      afterTopic={<Feedback />}
      pager={<KeyboardPager />}
      footer={<GuideFooter />}
    />
  );
}

/**
 * The landing page, with the same footer as the topic pages.
 *
 * @returns {import('react').ReactElement} The page.
 */
export function LandingTemplate() {
  return <StaticDefault.LandingTemplate footer={<GuideFooter />} />;
}

/**
 * The address of a new GitHub issue about one page.
 *
 * @param {string} title The topic title.
 * @param {string} sourcePath The source file, relative to the root map directory.
 * @param {string} address The page address, or '' before the page script runs.
 * @returns {string} The address of the issue form.
 */
function issueUrl(title, sourcePath, address) {
  const body = [
    `Page: ${title}`,
    address ? `Address: ${address}` : null,
    `Source: examples/topic-actions/content/${sourcePath}`,
    '',
    'What is wrong:',
    '',
  ].filter((line) => line !== null).join('\n');
  return `${NEW_ISSUE_URL}?${new URLSearchParams({ title: `Docs: ${title}`, body })}`;
}

/**
 * The toolbar above the topic title.
 *
 * @returns {import('react').ReactElement} The toolbar.
 */
function ActionBar() {
  const topic = useTopic();
  // The build has no page address, so the issue link gets it after the hydration.
  const [address, setAddress] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  useEffect(() => setAddress(window.location.href), []);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopyStatus('Link copied to the clipboard.');
    } catch {
      setCopyStatus('The browser did not allow the copy. Copy the address from the address bar.');
    }
  };

  return (
    <div className="qta-actions wh-print-hidden" role="toolbar" aria-label="Page actions">
      <a className="qta-action" href={`${EDIT_BASE_URL}${topic.sourcePath}`}>
        <Icon d="M4 16.5V20h3.5L18 9.5 14.5 6 4 16.5zM16 4.5 19.5 8" />
        Edit this page
      </a>
      <a className="qta-action" href={issueUrl(topic.title, topic.sourcePath, address)}>
        <Icon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.5v5.5M12 16.5v.01" />
        Report an issue
      </a>
      <button type="button" className="qta-action" onClick={copyLink}>
        <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        Copy link
      </button>
      <button type="button" className="qta-action" onClick={() => window.print()}>
        <Icon d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17M7 14h10v6.5H7z" />
        Print
      </button>
      <span className="qta-status" role="status">{copyStatus}</span>
    </div>
  );
}

/**
 * A 24 by 24 line icon.
 *
 * @param {{d: string}} props The path data.
 * @returns {import('react').ReactElement} The icon.
 */
function Icon({ d }) {
  return (
    <svg className="qta-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * "Was this page helpful?". After No, the reader can give reasons and a
 * comment. The answer stays in the page: the box sends nothing.
 *
 * @returns {import('react').ReactElement} The feedback box.
 */
function Feedback() {
  const topic = useTopic();
  const id = useId();
  const [answer, setAnswer] = useState(null);
  const [reasons, setReasons] = useState([]);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);

  const toggleReason = (reason) =>
    setReasons((current) => (current.includes(reason) ? current.filter((item) => item !== reason) : [...current, reason]));

  let thanks = '';
  if (answer === 'yes') thanks = `Thank you. We are glad that “${topic.title}” helped you.`;
  if (sent) thanks = 'Thank you. Your answer helps us improve this page.';

  return (
    <section className="qta-feedback wh-print-hidden" aria-labelledby={`${id}-question`}>
      <h2 id={`${id}-question`} className="qta-feedback__question">Was this page helpful?</h2>
      {answer === null ? (
        <div className="qta-feedback__answers">
          <button type="button" className="qta-button" onClick={() => setAnswer('yes')}>Yes</button>
          <button type="button" className="qta-button" onClick={() => setAnswer('no')}>No</button>
        </div>
      ) : null}
      {answer === 'no' && !sent ? (
        <form className="qta-feedback__form" onSubmit={(event) => { event.preventDefault(); setSent(true); }}>
          <fieldset>
            <legend>What was the problem? Select all that apply.</legend>
            {NO_REASONS.map((reason) => (
              <label key={reason} className="qta-feedback__reason">
                <input type="checkbox" checked={reasons.includes(reason)} onChange={() => toggleReason(reason)} />
                {reason}
              </label>
            ))}
          </fieldset>
          <label className="qta-feedback__comment" htmlFor={`${id}-comment`}>Tell us more (optional)</label>
          <textarea id={`${id}-comment`} rows={3} value={comment} onChange={(event) => setComment(event.target.value)} />
          <button type="submit" className="qta-button qta-button--solid">Send</button>
        </form>
      ) : null}
      <p className="qta-feedback__thanks" role="status">{thanks}</p>
    </section>
  );
}

/**
 * Whether a key press goes to a field where the reader types text.
 *
 * @param {EventTarget|null} target The target of the key event.
 * @returns {boolean} True for a text field.
 */
function isTextField(target) {
  if (!(target instanceof Element)) return false;
  if (target.closest('textarea, select, [contenteditable=""], [contenteditable="true"]')) return true;
  return target instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(target.type);
}

/**
 * The previous and next cards, and the `[` and `]` shortcuts that follow them.
 *
 * @returns {import('react').ReactElement|null} The pager, or null for a site with one topic.
 */
function KeyboardPager() {
  const { previous, next } = useReadingOrder();
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || isTextField(event.target)) return;
      const target = { '[': previous, ']': next }[event.key];
      if (target) {
        event.preventDefault();
        navigate(target.href);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previous, next, navigate]);

  if (!previous && !next) return null;
  return (
    <div className="qta-pager">
      <Pager.Root />
      <p className="qta-pager__hint wh-print-hidden">
        {previous ? <><kbd>[</kbd> previous page</> : null}
        {previous && next ? <span aria-hidden="true"> · </span> : null}
        {next ? <><kbd>]</kbd> next page</> : null}
      </p>
    </div>
  );
}

/**
 * A short footer with the source of the guide.
 *
 * @returns {import('react').ReactElement} The footer.
 */
function GuideFooter() {
  const publication = usePublication();
  return (
    <StaticDefault.Footer
      start={
        <p className="qta-footer">
          <span>{publication.mapTitle}. Quill is an invented project for a WebHelp Lite example.</span>
          <a href={SOURCE_URL}>Source of this guide</a>
        </p>
      }
    />
  );
}
