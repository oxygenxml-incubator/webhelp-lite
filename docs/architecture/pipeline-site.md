# Step 3: The site render draws each page

The site render takes the output of step 1 and returns the HTML of each page.
A [page template](../concepts/webhelp.md#page-template) draws the page. Inside
the page, the [topic frame](../concepts/rendering.md#topic-frame) draws the
topic ([step 4](pipeline-topic.md)).

For each page, the site render:

1. parses the topic file into a [topic tree](../concepts/rendering.md#topic-tree) with `saxes`;
2. computes the [hook](../concepts/webhelp.md#hook) values of the page from the publication data: the table of contents, the breadcrumb, the previous and the next topic;
3. renders the page template with `renderToString`;
4. renders again, to give the sections of the rendered topic to the outline;
5. writes the page file with the HTML and the [page state](../concepts/webhelp.md#page-state).

It also writes the [site data](../concepts/webhelp.md#site-data) once, and
compiles the contributed customization modules
([`customize-pages.md`](customize-pages.md)).

Every address in a page is relative, so the site works from any file server
and from disk.
