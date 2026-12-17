import React, { createContext, useContext } from 'react';
import { leadingLabel, useGeneratedText, wordFor } from '@oxygenxml/webhelp-lite-core';

import { PartSection } from './sections.jsx';

/**
 * True in the list of a `steps` or a `steps-unordered` element. The `html5`
 * transtype writes the importance label of a step only there: its
 * `add-step-importance-flag` runs in the `steps` mode of
 * `org.dita.html5/xsl/task.xsl`. A step that a conref push moved into another
 * list renders as a list item.
 */
const StepListContext = createContext(false);

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, className?: string }} props
 *   `className` is the `html5` class of a specialization, `ul` by default.
 * @returns {React.ReactElement}
 */
export function RUl({ children, id, dataLoc, className = 'ul' }) {
  return <ul id={id} className={className} data-loc={dataLoc}><StepListContext.Provider value={false}>{children}</StepListContext.Provider></ul>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, className?: string }} props
 *   `className` is the `html5` class of a specialization, `ol` by default.
 * @returns {React.ReactElement}
 */
export function ROl({ children, id, dataLoc, className = 'ol' }) {
  return <ol id={id} className={className} data-loc={dataLoc}><StepListContext.Provider value={false}>{children}</StepListContext.Provider></ol>;
}

/**
 * A list item.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, className?: string }} props
 *   `className` is the `html5` class of a specialization, `li` by default.
 * @returns {React.ReactElement}
 */
export function RLi({ children, id, dataLoc, className = 'li' }) {
  return <li id={id} className={className} data-loc={dataLoc}>{children}</li>;
}

/**
 * A definition list. `@compact` "Specifies whether the vertical spacing between
 * list items is tightened"
 * ([`@compact`](https://dita-lang.org/2.0/dita/langRef/attributes/commonAttributes)). DITA-OT marks such a list with the class `compact`.
 *
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string, compact?: string }} props
 * @returns {React.ReactElement}
 */
export function RDl({ children, id, dataLoc, compact }) {
  return <dl id={id} className={compact === 'yes' ? 'dl compact' : 'dl'} data-loc={dataLoc}>{children}</dl>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDlentry({ children, id, dataLoc }) {
  return <div id={id} className="dlentry" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDt({ children, id, dataLoc }) {
  return <dt id={id} className="dt dlterm" data-loc={dataLoc}>{children}</dt>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDd({ children, id, dataLoc }) {
  return <dd id={id} className="dd" data-loc={dataLoc}>{children}</dd>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDlhead({ children, dataLoc }) {
  return <div className="dlhead" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDthd({ children, dataLoc }) {
  return <dt className="dt dthd" data-loc={dataLoc}>{children}</dt>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RDdhd({ children, dataLoc }) {
  return <dd className="dd ddhd" data-loc={dataLoc}>{children}</dd>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSteps({ children, id, dataLoc }) {
  return (
    <PartSection className="steps-container">
      <ol id={id} className="ol steps" data-loc={dataLoc}><StepListContext.Provider value>{children}</StepListContext.Provider></ol>
    </PartSection>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStepsUnordered({ children, id, dataLoc }) {
  return (
    <PartSection className="steps-container">
      <ul id={id} className="ul steps-unordered" data-loc={dataLoc}><StepListContext.Provider value>{children}</StepListContext.Provider></ul>
    </PartSection>
  );
}

/**
 * @param {{ children?: React.ReactNode, importance?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStep({ children, importance, id, dataLoc }) {
  const inStepList = useContext(StepListContext);
  return (
    <li id={id} className="li step" data-loc={dataLoc}>
      {inStepList ? <StepImportanceLabel importance={importance} /> : null}
      {children}
    </li>
  );
}

/**
 * The importance label of a step or a substep, as DITA-OT prints it
 * (`add-step-importance-flag` in `org.dita.html5/xsl/task.xsl`).
 *
 * [`@importance`](https://dita-lang.org/2.0/dita/langRef/attributes/universalAttributes): "in
 * steps of a task topic, the value of the `@importance` attribute indicates
 * whether a step is optional or required."
 *
 * @param {{ importance?: string }} props Authored `@importance`.
 * @returns {React.ReactElement|null}
 */
function StepImportanceLabel({ importance }) {
  const text = useGeneratedText();
  const word = wordFor(text.stepImportance, importance);
  return word ? <strong className="ph b">{leadingLabel(text, word)}</strong> : null;
}

/**
 * The command of a step. DITA-OT renders it as plain text (`span.ph.cmd`): the
 * step number marks the start of each step, so a bold command on every step
 * only makes the procedure harder to read.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RCmd({ children, dataLoc }) {
  return <span className="ph cmd" data-loc={dataLoc}>{children}</span>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStepresult({ children, dataLoc }) {
  return <div className="wh-step-detail" data-loc={dataLoc}>{children}</div>;
}

/**
 * An example of a step. DITA-OT writes it as a block, as it writes `<stepresult>`.
 *
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStepxmp({ children, dataLoc }) {
  return <div className="wh-step-detail" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RInfo({ children, dataLoc }) {
  return <div className="wh-step-detail" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSubsteps({ children, id, dataLoc }) {
  return <ol id={id} className="ol substeps" data-loc={dataLoc}>{children}</ol>;
}

/**
 * @param {{ children?: React.ReactNode, importance?: string, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RSubstep({ children, importance, id, dataLoc }) {
  return (
    <li id={id} className="li substep" data-loc={dataLoc}>
      <StepImportanceLabel importance={importance} />
      {children}
    </li>
  );
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStepsInformal({ children, id, dataLoc }) {
  return <PartSection className="steps-informal" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RStepsection({ children, id, dataLoc }) {
  return <div id={id} className="mb-1 font-medium" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChoices({ children, id, dataLoc }) {
  return <ul id={id} className="ul choices" data-loc={dataLoc}>{children}</ul>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RChoice({ children, id, dataLoc }) {
  return <li id={id} className="li choice" data-loc={dataLoc}>{children}</li>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RParml({ children, id, dataLoc }) {
  return <dl id={id} className="my-3" data-loc={dataLoc}>{children}</dl>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPlentry({ children, id, dataLoc }) {
  return <div id={id} className="dlentry" data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPd({ children, id, dataLoc }) {
  return <dd id={id} className="dd" data-loc={dataLoc}>{children}</dd>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPt({ children, id, dataLoc }) {
  return <dt id={id} className="dt dlterm" data-loc={dataLoc}>{children}</dt>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function REnumerationdef({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RAttributedef({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RHasInstance({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

/**
 * @param {{ children?: React.ReactNode, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTopicsubject({ children, dataLoc }) {
  return <div data-loc={dataLoc}>{children}</div>;
}

// ── Task sections ─────────────────────────────────────────────────────────────

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RContext({ children, id, dataLoc }) {
  return <PartSection className="context" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPrereq({ children, id, dataLoc }) {
  return <PartSection className="prereq" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RResult({ children, id, dataLoc }) {
  return <PartSection className="result" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RTasktroubleshooting({ children, id, dataLoc }) {
  return <PartSection className="tasktroubleshooting" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}

/**
 * @param {{ children?: React.ReactNode, id?: string, dataLoc?: string }} props
 * @returns {React.ReactElement}
 */
export function RPostreq({ children, id, dataLoc }) {
  return <PartSection className="postreq" id={id} dataLoc={dataLoc}>{children}</PartSection>;
}
