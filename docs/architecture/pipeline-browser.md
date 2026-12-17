# Step 5: The browser makes the page interactive

The browser shows the HTML of step 3 at once. Then the
[page script](../concepts/webhelp.md#page-script), `webhelp-lite/static-site.js`,
reads the [site data](../concepts/webhelp.md#site-data) and the
[page state](../concepts/webhelp.md#page-state), and calls `hydrateRoot`
with the same React tree as step 3. React attaches to the HTML that is there,
and the table of contents, the drawer, and the outline start to work.

The site data is a script, `webhelp-lite/site-data.js`, and not a JSON file, so
a page opened from disk can read it.

The page script holds no XML parser and does no DITA processing
([`docs/CONSTITUTION.md`](../CONSTITUTION.md), rule 7). A difference between
the tree of step 3 and the tree in the browser is a hydration bug
([`.agents/guides/fix-render-bug.md`](../../.agents/guides/fix-render-bug.md)).
