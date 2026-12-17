package com.oxygenxml.webhelp.lite;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** {@link SiteFiles} writes inside the site root only. */
class SiteFilesTest {

  @Test
  void writesAFileInASubdirectory(@TempDir Path out) throws IOException {
    new SiteFiles(out).writeText("topics/a.html", "page");

    assertEquals("page", Files.readString(out.resolve("topics/a.html")));
  }

  @Test
  void refusesAPathOutsideTheSiteRoot(@TempDir Path out) {
    assertThrows(IOException.class, () -> new SiteFiles(out.resolve("site")).writeText("../escape.html", "page"));
  }
}
