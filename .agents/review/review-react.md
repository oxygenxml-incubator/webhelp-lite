# Review guide: React components

Run this guide on a change to a React component or a hook.

1. **No data fetch.** An element component reads only its node and its
   children. It does not fetch a file, load a glossary, or ask for a key.
2. **Output that hydrates.** The server render and the page script render the
   same HTML. A component does not read `Date`, `Math.random`, `window`, or
   `document` during the render. A generated id comes from
   `useId`.
3. **Keys.** Each element of a list has a stable `key`. An index is a key only
   when the list does not change order.
4. **Safe for `renderToString`.** The component does not need an effect to show
   its content. An effect only adds behavior after hydration.
5. **URLs.** A link or an image URL goes through the link resolver port or the
   resource resolver port, and through the render security policy.
6. **`@class` selection.** The component does not select a child by its element
   name when a class token can select it.
7. **Test.** A test renders the component from a topic tree and checks the HTML.
