package com.oxygenxml.webhelp.lite;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.apache.tools.ant.Project;

/** The test inputs, and a task that renders them. */
final class TestSites {

  /** The flowers input of plugins/webhelp/tests/inputs/. */
  static final Path FLOWERS = Path.of(System.getProperty("test.inputs", "../../tests/inputs"), "flowers-webhelp-lite");

  /** The example contribution plugins. */
  static final Path EXAMPLES = Path.of(System.getProperty("test.inputs", "../../tests/inputs"), "..", "..", "examples", "dita-ot-plugins");

  /** The example plugins, in catalog order. */
  static final List<String> EXAMPLE_PLUGINS = List.of(
      "com.example.webhelp-lite.announcement",
      "com.example.webhelp-lite.reference-topic");

  private static final Pattern URI_ENTRY = Pattern.compile("<uri [^>]*/>");

  private TestSites() {}

  /** The render bundle that {@code npm run build} writes. */
  static Path bundle() {
    Path bundle = Path.of(System.getProperty("render.bundle", "../../dist/lib/render-site.js"));
    if (!Files.isRegularFile(bundle)) {
      throw new IllegalStateException("Missing " + bundle + ". Run npm run build first.");
    }
    return bundle;
  }

  /** A task that renders the flowers input into a directory. */
  static RenderSiteTask task(Path output) {
    Project project = new Project();
    project.init();
    RenderSiteTask task = new RenderSiteTask();
    task.setProject(project);
    task.setInput(FLOWERS.resolve("resolved").toFile());
    task.setMap("flowers.ditamap");
    task.setPublicationData(FLOWERS.resolve("webhelp-lite-publication.json").toFile());
    task.setOutput(output.toFile());
    task.setBundle(bundle().toFile());
    return task;
  }

  /**
   * Write the catalog that {@code dita install} writes for the example plugins:
   * each entry with an {@code xml:base} to the plugin directory.
   */
  static Path writeExampleCatalog(Path pluginsDir) throws IOException {
    Path pluginDir = pluginsDir.resolve("com.oxygenxml.webhelp.lite");
    Files.createDirectories(pluginDir);
    StringBuilder entries = new StringBuilder();
    for (String plugin : EXAMPLE_PLUGINS) {
      Path descriptorDir = EXAMPLES.resolve(plugin).resolve("webhelp-lite").toAbsolutePath().normalize();
      String base = pluginDir.toAbsolutePath().relativize(descriptorDir).toString().replace('\\', '/') + "/";
      Matcher matcher = URI_ENTRY.matcher(Files.readString(descriptorDir.resolve("contribution.xml")));
      while (matcher.find()) entries.append(matcher.group().replace("<uri ", "<uri xml:base=\"" + base + "\" ")).append('\n');
    }
    Path catalog = pluginDir.resolve("contributions.xml");
    Files.writeString(catalog, "<catalog xmlns=\"urn:oasis:names:tc:entity:xmlns:xml:catalog\">\n" + entries + "</catalog>\n");
    return catalog;
  }

  /** The files of a directory, by path relative to it, with their bytes as text. */
  static TreeMap<String, String> files(Path dir) throws IOException {
    TreeMap<String, String> files = new TreeMap<>();
    try (Stream<Path> paths = Files.walk(dir)) {
      List<Path> list = new ArrayList<>(paths.filter(Files::isRegularFile).toList());
      for (Path file : list) {
        files.put(dir.relativize(file).toString().replace('\\', '/'), new String(Files.readAllBytes(file), StandardCharsets.ISO_8859_1));
      }
    }
    return files;
  }
}
