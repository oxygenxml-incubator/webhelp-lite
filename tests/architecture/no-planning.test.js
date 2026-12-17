import path from 'node:path';

import { removeTempRepository, writeTempRepository } from '../util/temp-repository.js';
import { findPlanningNames } from './no-planning.js';

const REPO_ROOT = path.resolve(__dirname, '..', '..');

describe('no planning concept', () => {
  it('finds no slot, planned node, key resolver, glossary loader, or reference attribute', () => {
    expect(findPlanningNames(REPO_ROOT)).toEqual([]);
  });

  describe('on a repository with planning names', () => {
    let root;
    beforeAll(() => {
      root = writeTempRepository({
        'plugins/core/src/bad.js': [
          '// A slot in a comment is allowed.',
          'export function renderSlot(node) { return node; }',
          "export const href = (node) => node.attrs.keyref ?? node.attrs['conref'];",
          'export const PlannedTopicFrame = null;',
          'export const useKeyResolver = () => null;',
          'export const loadGlossaryEntry = () => null;',
          'export const LazyTopic = null;',
          '',
        ].join('\n'),
        'plugins/core/src/good.js': "export const keyword = (node) => node.attrs.class;\nexport const loading = 'lazy';\n",
      });
    });
    afterAll(() => removeTempRepository(root));

    it('reports each forbidden name', () => {
      expect(findPlanningNames(root)).toEqual([
        "plugins/core/src/bad.js:2 'renderSlot': names 'slot'",
        "plugins/core/src/bad.js:3 'keyref': reads a reference attribute",
        "plugins/core/src/bad.js:3 'conref': reads a reference attribute",
        "plugins/core/src/bad.js:4 'PlannedTopicFrame': names 'planned'",
        "plugins/core/src/bad.js:5 'useKeyResolver': names 'key resolver'",
        "plugins/core/src/bad.js:6 'loadGlossaryEntry': names 'load glossary'",
        "plugins/core/src/bad.js:7 'LazyTopic': names 'lazy'",
      ]);
    });
  });
});
