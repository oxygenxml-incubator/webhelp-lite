package com.oxygenxml.webhelp.lite;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Locale;
import java.util.stream.Stream;

/**
 * Writes the files of one static site into the output directory.
 *
 * <p>The render writes the pages and the site data. This class writes them,
 * copies the site assets of the plugin (the page script and the style sheet),
 * and copies the files of the resolved DITA directory that are not DITA files,
 * for example the images, with their paths.
 */
public final class SiteFiles {

  private final Path outputDir;

  /**
   * @param outputDir the site root
   */
  public SiteFiles(Path outputDir) {
    this.outputDir = outputDir.toAbsolutePath().normalize();
  }

  /**
   * Write one text file.
   *
   * @param sitePath the path relative to the site root
   * @param text the file text
   * @throws IOException when the file cannot be written, or the path leaves the site root
   */
  public void writeText(String sitePath, String text) throws IOException {
    Path target = target(sitePath);
    Files.createDirectories(target.getParent());
    Files.writeString(target, text, StandardCharsets.UTF_8);
  }

  /**
   * Copy a directory into the site root, with the paths of its files.
   *
   * @param directory the directory
   * @throws IOException when a file cannot be copied
   */
  public void copyDirectory(Path directory) throws IOException {
    copy(directory, false);
  }

  /**
   * Copy the files of the resolved DITA directory that are not DITA files.
   *
   * @param directory the resolved DITA directory
   * @throws IOException when a file cannot be copied
   */
  public void copyResources(Path directory) throws IOException {
    copy(directory, true);
  }

  private void copy(Path directory, boolean skipDita) throws IOException {
    if (!Files.isDirectory(directory)) return;
    try (Stream<Path> paths = Files.walk(directory)) {
      for (Path source : (Iterable<Path>) paths.filter(Files::isRegularFile)::iterator) {
        if (skipDita && isDitaFile(source)) continue;
        Path target = target(directory.relativize(source).toString().replace('\\', '/'));
        Files.createDirectories(target.getParent());
        Files.copy(source, target, StandardCopyOption.REPLACE_EXISTING);
      }
    }
  }

  private static boolean isDitaFile(Path file) {
    String name = file.getFileName().toString().toLowerCase(Locale.ROOT);
    return name.endsWith(".dita") || name.endsWith(".ditamap") || name.endsWith(".ditaval");
  }

  private Path target(String sitePath) throws IOException {
    Path target = outputDir.resolve(sitePath).normalize();
    if (!target.startsWith(outputDir) || target.equals(outputDir)) {
      throw new IOException("The site file " + sitePath + " is outside the output directory.");
    }
    return target;
  }
}
