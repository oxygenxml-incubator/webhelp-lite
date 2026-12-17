/**
 * The group of a related link, from its `@role` and `@type`, and the links of a
 * `linkpool` that a page shows.
 */

import { holdsOnlyFamilyNavigationLinks, relatedLinkGroupOf, shownPoolLinkAttrs } from '../src/components/related-link-groups.js';
import { t } from './element-cases.js';

describe('relatedLinkGroupOf', () => {
  it.each([
    [{ role: 'child' }, 'children'],
    [{ role: 'descendant' }, 'children'],
    [{ role: 'parent' }, 'parent'],
    [{ role: 'ancestor' }, 'parent'],
  ])('puts a link with %p in the %s group', (attrs, group) => {
    expect(relatedLinkGroupOf(attrs)).toBe(group);
  });

  it.each([
    ['concept', 'concepts'],
    ['task', 'tasks'],
    ['reference', 'reference'],
  ])('puts a %s target in the %s group', (type, group) => {
    expect(relatedLinkGroupOf({ role: 'friend', type })).toBe(group);
  });

  it('lets the role win over the target type', () => {
    expect(relatedLinkGroupOf({ role: 'parent', type: 'task' })).toBe('parent');
  });

  it('puts a link with no known role or type in the information group', () => {
    expect(relatedLinkGroupOf({ type: 'topic' })).toBe('information');
  });
});

describe('the links of a linkpool', () => {
  const pool = t('linkpool', null,
    t('link', { href: 'up.dita', role: 'parent' }),
    t('linkpool', null, t('link', { href: 'c.dita', type: 'concept' })),
    t('link', { href: 'n.dita', role: 'next' }));

  it('leaves out the family navigation links, and reads the nested pools', () => {
    expect(shownPoolLinkAttrs(pool).map((attrs) => attrs.href)).toEqual(['c.dita']);
  });

  it('tells a pool of family navigation links only from a pool with other links', () => {
    expect(holdsOnlyFamilyNavigationLinks(pool)).toBe(false);
    expect(holdsOnlyFamilyNavigationLinks(t('linkpool', null, t('link', { role: 'previous' })))).toBe(true);
  });
});
