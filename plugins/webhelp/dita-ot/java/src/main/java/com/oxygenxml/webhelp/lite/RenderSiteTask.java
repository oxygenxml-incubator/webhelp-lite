package com.oxygenxml.webhelp.lite;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.tools.ant.BuildException;
import org.apache.tools.ant.Project;
import org.apache.tools.ant.Task;
import org.graalvm.polyglot.PolyglotException;

/**
 * The Ant task of the target {@code webhelp-lite.render}: it renders the
 * static site from the resolved DITA, in GraalJS, in the DITA-OT JVM.
 *
 * <p>The task:
 *
 * <ol>
 *   <li>reads the publication data, the resolved topics, the contribution
 *       catalog, and the contributed files;
 *   <li>starts one GraalJS context and loads the render bundle;
 *   <li>calls {@code renderSite} with the topics of one batch at a time;
 *   <li>writes the files that {@code renderSite} returns, and copies the site
 *       assets and the images.
 * </ol>
 *
 * <p>All file access is here. The render bundle reads and writes no file
 * (docs/architecture/graaljs.md).
 */
public final class RenderSiteTask extends Task {

  /**
   * The number of pages of one {@code renderSite} call. One call for a large
   * map makes a large JSON text, so the task renders the pages in batches.
   */
  static final int BATCH = 200;

  private File input;
  private String map;
  private File publicationData;
  private File output;
  private File bundle;
  private File assets;
  private File contributions;
  private int batch = BATCH;

  /** @param input the directory that holds the resolved DITA */
  public void setInput(File input) {
    this.input = input;
  }

  /** @param map the root map path, relative to the resolved DITA directory */
  public void setMap(String map) {
    this.map = map;
  }

  /** @param publicationData the publication data that the core targets wrote */
  public void setPublicationData(File publicationData) {
    this.publicationData = publicationData;
  }

  /** @param output the site root */
  public void setOutput(File output) {
    this.output = output;
  }

  /** @param bundle the render bundle, {@code lib/render-site.js} */
  public void setBundle(File bundle) {
    this.bundle = bundle;
  }

  /** @param assets the directory of the site assets: the page script and the style sheet */
  public void setAssets(File assets) {
    this.assets = assets;
  }

  /** @param contributions the contribution catalog, {@code contributions.xml} */
  public void setContributions(File contributions) {
    this.contributions = contributions;
  }

  /**
   * Set another batch size. Only the tests call it: it is not an attribute of
   * the Ant task.
   *
   * @param batch the number of pages of one {@code renderSite} call
   */
  void setBatch(int batch) {
    if (batch < 1) throw new BuildException("The batch size must be 1 or more.");
    this.batch = batch;
  }

  @Override
  public void execute() {
    require(input, "input");
    require(map, "map");
    require(publicationData, "publicationData");
    require(output, "output");
    require(bundle, "bundle");
    try {
      render();
    } catch (IOException e) {
      throw new BuildException(e.getMessage(), e, getLocation());
    } catch (PolyglotException e) {
      throw new BuildException("The render failed: " + e.getMessage(), e, getLocation());
    }
  }

  private void render() throws IOException {
    Path inputDir = input.toPath().toAbsolutePath().normalize();
    Map<String, Object> publication = new LinkedHashMap<>();
    publication.put("publicationData", Files.readString(publicationData.toPath(), StandardCharsets.UTF_8));
    publication.put("rootMapPath", map);
    Map<String, Object> contributed = contributions == null
        ? Map.of()
        : ContributionCatalog.input(ContributionCatalog.read(contributions.toPath()));
    SiteFiles files = new SiteFiles(output.toPath());
    long start = System.nanoTime();
    int pages = 0;
    try (SiteRenderer renderer = new SiteRenderer(bundle.toPath())) {
      log("Loaded the render bundle in " + millis(start) + " ms.", Project.MSG_VERBOSE);
      List<String> topicPaths = renderer.listTopicPaths(Json.write(publication));
      List<List<String>> batches = batches(topicPaths);
      for (int index = 0; index < batches.size(); index++) {
        long batchStart = System.nanoTime();
        Map<String, Object> batchInput = new LinkedHashMap<>(publication);
        batchInput.put("topics", topics(inputDir, batches.get(index)));
        batchInput.put("landing", index == 0);
        batchInput.put("contributions", contributed);
        SiteRenderer.RenderResult result = renderer.render(Json.write(batchInput));
        for (SiteRenderer.RenderedFile file : result.files()) {
          files.writeText(file.path(), file.text());
          if (file.path().endsWith(".html")) pages++;
        }
        for (String message : result.messages()) log(message, message.startsWith("Warning") ? Project.MSG_WARN : Project.MSG_VERBOSE);
        log("Rendered batch " + (index + 1) + " of " + batches.size() + " in " + millis(batchStart) + " ms.");
      }
    }
    if (assets != null) files.copyDirectory(assets.toPath());
    files.copyResources(inputDir);
    log("Wrote " + pages + " page(s) to " + output + " in " + millis(start) + " ms.");
  }

  /** The topic paths in batches. One batch, with no topic, renders the landing page of an empty map. */
  private List<List<String>> batches(List<String> topicPaths) {
    List<List<String>> batches = new ArrayList<>();
    for (int from = 0; from < topicPaths.size(); from += batch) {
      batches.add(topicPaths.subList(from, Math.min(from + batch, topicPaths.size())));
    }
    if (batches.isEmpty()) batches.add(List.of());
    return batches;
  }

  /**
   * The resolved text of each topic of one batch. DITA-OT writes no resolved
   * file for a topic that is not valid DITA, or that the filters remove
   * completely. The value is then {@code null}, and the render writes no page.
   */
  private static Map<String, Object> topics(Path inputDir, List<String> topicPaths) throws IOException {
    Map<String, Object> topics = new LinkedHashMap<>();
    for (String topicPath : topicPaths) {
      Path file = inputDir.resolve(topicPath).normalize();
      if (!file.startsWith(inputDir)) throw new IOException("The topic " + topicPath + " is outside the resolved DITA directory.");
      try {
        topics.put(topicPath, Files.readString(file, StandardCharsets.UTF_8));
      } catch (NoSuchFileException e) {
        topics.put(topicPath, null);
      }
    }
    return topics;
  }

  private void require(Object value, String name) {
    if (value == null) throw new BuildException("The attribute " + name + " is required.", getLocation());
  }

  private static long millis(long since) {
    return (System.nanoTime() - since) / 1_000_000;
  }
}
