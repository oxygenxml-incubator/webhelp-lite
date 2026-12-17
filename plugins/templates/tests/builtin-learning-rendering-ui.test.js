import { BUILTIN_LEARNING_TEMPLATES } from '../src/index.js';
import { renderTemplates } from './util/element-rendering-harness.js';

/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').ElementNode} TopicElementNode */
/** @typedef {import('@oxygenxml/webhelp-lite-core/topic-tree').TopicNode} TopicNode */

/**
 * Rendering `ScriptoriumDev/LearningDITA` without a template produced one
 * paragraph holding an `lcSingleSelect` question, every answer option, and the
 * incorrect-answer feedback, so the page gave away the answer. `lcObjectives`
 * came out as bare text with no container and no spacing.
 *
 * The built-in descriptor ships with the application, so a publication that
 * declares no descriptor still renders this vocabulary as structured content.
 */
describe('Built-in learning and training rendering', () => {
  /**
   * @param {string} tag Element name.
   * @param {string} classToken DITA `@class` value.
   * @param {TopicNode[]} [children] Child nodes.
   * @returns {TopicElementNode} Element node.
   */
  const el = (tag, classToken, children = []) => ({
    kind: 'element', tag, attrs: { class: classToken }, children,
  });

  /**
   * @param {string} value Text.
   * @returns {TopicNode} Text node.
   */
  const txt = (value) => ({ kind: 'text', value });

  it('separates the question, the options and the feedback', () => {
    const question = el('lcSingleSelect', '+ topic/div learningInteractionBase-d/lcInteractionBase learning-d/lcSingleSelect ', [
      el('lcQuestion', '+ topic/p learningInteractionBase-d/lcQuestionBase learning-d/lcQuestion ', [
        txt('DITA is an open standard, which means (choose one):'),
      ]),
      el('lcAnswerOptionGroup', '+ topic/div learning-d/lcAnswerOptionGroup ', [
        el('lcAnswerOption', '+ topic/div learning-d/lcAnswerOption ', [
          el('lcAnswerContent', '+ topic/div learning-d/lcAnswerContent ', [txt('Anyone can use it without paying for it.')]),
        ]),
        el('lcAnswerOption', '+ topic/div learning-d/lcAnswerOption ', [
          el('lcAnswerContent', '+ topic/div learning-d/lcAnswerContent ', [txt('You must upgrade and pay.')]),
        ]),
      ]),
      el('lcFeedbackIncorrect', '+ topic/div learning-d/lcFeedbackIncorrect ', [txt('DITA is controlled by OASIS.')]),
    ]);

    const container = renderTemplates(BUILTIN_LEARNING_TEMPLATES, [question]);

    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('details')).toBeTruthy();
    expect(container.querySelector('details').textContent).toContain('OASIS');
  });

  it('renders objectives inside a list rather than as bare text', () => {
    const objectives = el('lcObjectives', '+ topic/section learningBase/lcObjectives ', [
      el('lcObjectivesGroup', '+ topic/div learningBase/lcObjectivesGroup ', [
        el('lcObjective', '+ topic/p learningBase/lcObjective ', [txt('Distinguish simpletables and tables.')]),
        el('lcObjective', '+ topic/p learningBase/lcObjective ', [txt('Describe the elements in a table.')]),
      ]),
    ]);

    const container = renderTemplates(BUILTIN_LEARNING_TEMPLATES, [objectives]);

    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(container.querySelector('section')).toBeTruthy();
  });
});
