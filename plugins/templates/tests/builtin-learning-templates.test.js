import { loadElementRenderingConfiguration } from '../src/lib/template-loader.js';
import { BUILTIN_LEARNING_TEMPLATES } from '../src/lib/builtin-learning-templates.js';

/**
 * The built-in configuration file ships with this package, so a publication
 * that uses the learning and training vocabulary renders it without a
 * configuration file of its own.
 */
describe('Built-in learning and training templates', () => {
  it('compiles as a valid descriptor set', () => {
    expect(() => loadElementRenderingConfiguration([BUILTIN_LEARNING_TEMPLATES])).not.toThrow();
  });

  it('matches on DITA class tokens rather than element names', () => {
    const matches = BUILTIN_LEARNING_TEMPLATES.templates.map((entry) => entry.match);

    expect(matches.every((match) => match.startsWith("class('") || match.includes("class('"))).toBe(true);
  });

  it('covers the vocabulary the flattened rendering exposed', () => {
    const matches = BUILTIN_LEARNING_TEMPLATES.templates.map((entry) => entry.match).join('\n');

    for (const token of [
      'learningBase/lcObjectives',
      'learningBase/lcObjectivesGroup',
      'learningBase/lcObjective',
      'learning-d/lcSingleSelect',
      'learningInteractionBase-d/lcQuestionBase',
      'learning-d/lcAnswerOptionGroup',
      'learning-d/lcAnswerOption',
      'learning-d/lcFeedbackIncorrect',
    ]) {
      expect(matches).toContain(token);
    }
  });

  it('resolves colours through design tokens so both themes work', () => {
    const descriptor = JSON.stringify(BUILTIN_LEARNING_TEMPLATES);

    expect(descriptor).not.toMatch(/\b(?:bg|text|border)-(?:zinc|slate|gray|green|amber|white|black)[a-z0-9-]*/);
  });

  it('carries no pinned colours inside embedded images', () => {
    expect(JSON.stringify(BUILTIN_LEARNING_TEMPLATES)).not.toContain('data:image');
  });

  it('keeps answer feedback out of the question prose', () => {
    const feedback = BUILTIN_LEARNING_TEMPLATES.templates
      .filter((entry) => entry.match.includes('lcFeedbackIncorrect') || entry.match.includes('lcFeedbackCorrect'));

    expect(feedback).toHaveLength(2);
    expect(feedback.every((entry) => entry.template.component === 'Foldable')).toBe(true);
  });

  it('does not mark the correct answer in the rendered page', () => {
    const correct = BUILTIN_LEARNING_TEMPLATES.templates
      .find((entry) => entry.match === "class('learning-d/lcCorrectResponse')");

    expect(correct.template.component).toBe('Fragment');
  });
});
