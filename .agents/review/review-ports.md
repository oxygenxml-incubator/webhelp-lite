# Review guide: host ports

Run this guide on a change to the topic tree, a host port, or a hook.

1. **Documented.** The JSDoc typedef of the port tells what it takes, what it
   returns, and when the render asks it.
2. **Port test.** `tests/ports/` has a test that renders with a test host and
   with no host. With no host, the output is the output of the static site.
3. **Default.** The port has a default that gives the static site behavior.
4. **No planning concept.** No module names a slot or a planned node. A node of
   another `kind` goes to the node kind renderer port.
5. **Typed value.** The context value of the port has a JSDoc typedef.
6. **Every host.** The change works for the static site and for a host that
   gives its own port values. The change does not add a special case for one
   host.
7. **Port statement.** The response states the change to the port and the
   port test.
