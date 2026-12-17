/**
 * The learning interactions and the objectives of the learning domains, with
 * the markup and the classes of the `html5` transtype.
 *
 * The `html5` transtype has no template of its own for these elements: each
 * one renders as its base element, with the type names of its `@class` tokens
 * as its classes, for example `fig lcInteractionBase lcTrueFalse`. The classes
 * let `styles/dita-learning.css` show an interaction as one framed block: the
 * question, a lettered list of options, and the feedback set apart from the
 * answers. The `html5` transtype writes no label, so these components write
 * none.
 *
 * The DITA 1.3 interactions are `topic/fig` and their parts are `topic/p`,
 * `topic/ul`, and `topic/li`. The interactions of the `learning2` domain and
 * their parts are `topic/div`
 * ([learning domains](https://docs.oasis-open.org/dita/dita/v1.3/os/part3-all-inclusive/langRef/containers/learning-domain-elements.html)).
 */

import React from 'react';

import { RP } from './body-blocks.jsx';
import { RLi, ROl, RUl } from './lists-and-task.jsx';
import { RFig } from './media.jsx';

/**
 * @typedef {{ children?: React.ReactNode, id?: string, dataLoc?: string,
 *   numberingNode?: import('@oxygenxml/webhelp-lite-core/types').ElementNode }} LearningProps
 */

/**
 * @typedef {(props: LearningProps) => React.ReactElement} LearningComponent
 */

export const RLcTrueFalse = interaction('lcTrueFalse');
export const RLcSingleSelect = interaction('lcSingleSelect');
export const RLcMultipleSelect = interaction('lcMultipleSelect');
export const RLcSequencing = interaction('lcSequencing');
export const RLcMatching = interaction('lcMatching');
export const RLcHotspot = interaction('lcHotspot');
export const RLcOpenQuestion = interaction('lcOpenQuestion');

export const RLcTrueFalse2 = division('div lcInteractionBase2 lcTrueFalse2');
export const RLcSingleSelect2 = division('div lcInteractionBase2 lcSingleSelect2');
export const RLcMultipleSelect2 = division('div lcInteractionBase2 lcMultipleSelect2');
export const RLcSequencing2 = division('div lcInteractionBase2 lcSequencing2');
export const RLcMatching2 = division('div lcInteractionBase2 lcMatching2');
export const RLcHotspot2 = division('div lcInteractionBase2 lcHotspot2');
export const RLcOpenQuestion2 = division('div lcInteractionBase2 lcOpenQuestion2');

export const RLcQuestion = paragraph('p lcQuestionBase lcQuestion');
export const RLcQuestion2 = division('div lcQuestionBase2 lcQuestion2');

export const RLcAnswerOptionGroup = list(RUl, 'ul lcAnswerOptionGroup');
export const RLcAnswerOptionGroup2 = list(RUl, 'ul lcAnswerOptionGroup2');
export const RLcSequenceOptionGroup = list(ROl, 'ol lcSequenceOptionGroup');
export const RLcSequenceOptionGroup2 = list(ROl, 'ol lcSequenceOptionGroup2');

export const RLcAnswerOption = list(RLi, 'li lcAnswerOption');
export const RLcAnswerOption2 = list(RLi, 'li lcAnswerOption2');
export const RLcSequenceOption = list(RLi, 'li lcSequenceOption');
export const RLcSequenceOption2 = list(RLi, 'li lcSequenceOption2');

export const RLcAnswerContent = paragraph('p lcAnswerContent');
export const RLcAnswerContent2 = division('div lcAnswerContent2');

export const RLcFeedback = paragraph('p lcFeedback');
export const RLcFeedback2 = division('div lcFeedback2');
export const RLcFeedbackCorrect = paragraph('p lcFeedbackCorrect');
export const RLcFeedbackCorrect2 = division('div lcFeedbackCorrect2');
export const RLcFeedbackIncorrect = paragraph('p lcFeedbackIncorrect');
export const RLcFeedbackIncorrect2 = division('div lcFeedbackIncorrect2');
export const RLcOpenAnswer = paragraph('p lcOpenAnswer');
export const RLcOpenAnswer2 = division('div lcOpenAnswer2');

export const RLcObjectivesGroup = list(RUl, 'ul lcObjectivesGroup');
export const RLcObjective = list(RLi, 'li lcObjective');

/**
 * The lead-in sentence of a list of objectives (`topic/ph`). The style sheet
 * puts it on its own line above the list.
 *
 * @param {LearningProps} props
 * @returns {React.ReactElement}
 */
export function RLcObjectivesStem({ children, id, dataLoc }) {
  return <span id={id} className="ph lcObjectivesStem" data-loc={dataLoc}>{children}</span>;
}

/**
 * A DITA 1.3 interaction: a `topic/fig`, which the `html5` transtype numbers
 * and captions as a figure.
 *
 * @param {string} kind DITA element name.
 * @returns {LearningComponent}
 */
function interaction(kind) {
  const className = `fig lcInteractionBase ${kind}`;
  return function Interaction(props) {
    return <RFig {...props} className={className} />;
  };
}

/**
 * A part that is a `topic/p`.
 *
 * @param {string} className The `html5` classes.
 * @returns {LearningComponent}
 */
function paragraph(className) {
  return function LearningParagraph(props) {
    return <RP {...props} className={className} />;
  };
}

/**
 * A part that is a `topic/ul`, a `topic/ol`, or a `topic/li`.
 *
 * @param {typeof RUl} Base The base component.
 * @param {string} className The `html5` classes.
 * @returns {LearningComponent}
 */
function list(Base, className) {
  return function LearningListPart(props) {
    return <Base {...props} className={className} />;
  };
}

/**
 * A part that is a `topic/div`.
 *
 * @param {string} className The `html5` classes.
 * @returns {LearningComponent}
 */
function division(className) {
  return function LearningDivision({ children, id, dataLoc }) {
    return <div id={id} className={className} data-loc={dataLoc}>{children}</div>;
  };
}
