package com.oxygenxml.webhelp.lite;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.apache.tools.ant.BuildException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** {@link RenderSiteTask} renders the flowers input in GraalJS. */
class RenderSiteTaskTest {

  @Test
  void writesOnePageForEachTopicTheLandingPageTheSiteDataAndTheImages(@TempDir Path out) throws Exception {
    RenderSiteTask task = TestSites.task(out);
    task.execute();

    Map<String, String> files = TestSites.files(out);
    assertEquals(26, files.keySet().stream().filter((path) -> path.endsWith(".html")).count());
    assertTrue(files.containsKey("webhelp-lite/site-data.js"));
    assertTrue(files.containsKey("images/gardenia.jpg"));
    assertFalse(files.keySet().stream().anyMatch((path) -> path.endsWith(".dita") || path.endsWith(".ditamap")));
    String page = Files.readString(out.resolve("topics/flowers/gardenia.html"));
    assertTrue(page.contains("<title>Gardenia – Growing Flowers</title>"), page);
    assertTrue(page.contains("src=\"../../images/gardenia.jpg\""));
  }

  @Test
  void writesTheSameFilesInSmallBatches(@TempDir Path one, @TempDir Path many) throws Exception {
    TestSites.task(one).execute();
    RenderSiteTask batched = TestSites.task(many);
    batched.setBatch(4);
    batched.execute();

    assertEquals(TestSites.files(one), TestSites.files(many));
  }

  @Test
  void copiesTheSiteAssets(@TempDir Path out, @TempDir Path assets) throws Exception {
    Files.createDirectories(assets.resolve("webhelp-lite"));
    Files.writeString(assets.resolve("webhelp-lite/static-site.js"), "// page script");
    RenderSiteTask task = TestSites.task(out);
    task.setAssets(assets.toFile());
    task.execute();

    assertEquals("// page script", Files.readString(out.resolve("webhelp-lite/static-site.js")));
  }

  @Test
  void rendersWithTheExampleContributions(@TempDir Path out, @TempDir Path plugins) throws Exception {
    RenderSiteTask task = TestSites.task(out);
    task.setContributions(TestSites.writeExampleCatalog(plugins).toFile());
    task.execute();

    assertTrue(Files.readString(out.resolve("index.html")).contains("class=\"example-announcement\""));
    assertTrue(Files.readString(out.resolve("topics/care.html")).replace("<!-- -->", "").contains("Was “Care and Preparation” helpful?"));
    assertTrue(Files.readString(out.resolve("webhelp-lite/contributions.js")).startsWith("window.WebHelpLiteContributions = {\nmodules: ["));
    assertTrue(Files.readString(out.resolve("webhelp-lite/contributions/2-reference-topic.css")).contains(".example-feedback"));
  }

  @Test
  void writesNoPageForATopicThatDitaOtWroteNoFileFor(@TempDir Path out, @TempDir Path input) throws Exception {
    String data = Files.readString(TestSites.FLOWERS.resolve("webhelp-lite-publication.json"));
    String withMissing = data.replaceFirst("\"pages\"\\s*:\\s*\\[",
        "\"pages\":[{\"path\":\"topics/invalid.dita\",\"route\":\"topics/invalid.html\",\"title\":\"Invalid\"},");
    Path dataFile = input.resolve("webhelp-lite-publication.json");
    Files.writeString(dataFile, withMissing);
    RenderSiteTask task = TestSites.task(out);
    task.setPublicationData(dataFile.toFile());
    task.execute();

    assertFalse(Files.exists(out.resolve("topics/invalid.html")));
    assertTrue(Files.exists(out.resolve("topics/care.html")));
  }

  @Test
  void failsWithNoBundle(@TempDir Path out) {
    RenderSiteTask task = TestSites.task(out);
    task.setBundle(out.resolve("missing.js").toFile());

    assertThrows(BuildException.class, task::execute);
  }
}
