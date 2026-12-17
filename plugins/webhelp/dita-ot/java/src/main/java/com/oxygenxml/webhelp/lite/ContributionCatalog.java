package com.oxygenxml.webhelp.lite;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.xml.XMLConstants;
import javax.xml.parsers.ParserConfigurationException;
import javax.xml.parsers.SAXParserFactory;
import org.xml.sax.Attributes;
import org.xml.sax.SAXException;
import org.xml.sax.helpers.DefaultHandler;

/**
 * Reads the contribution catalog that {@code dita install} writes, and the
 * files that it names.
 *
 * <p>A plugin that contributes names an OASIS catalog with
 * {@code webhelp-lite:customization}, {@code webhelp-lite:style}, and
 * {@code webhelp-lite:library} entries.
 * {@code dita install} inserts the
 * entries into {@code contributions.xml} of WebHelp Lite, with an
 * {@code xml:base} that locates the files of the contributing plugin
 * (skills/webhelp-lite-plugin/references/dita-ot-plugin.md).
 */
public final class ContributionCatalog {

  /** The catalog entry name of a customization module. */
  public static final String CUSTOMIZATION_ENTRY = "webhelp-lite:customization";

  /** The catalog entry name of a contributed style sheet. */
  public static final String STYLE_ENTRY = "webhelp-lite:style";

  /** The catalog entry name of a library: a script that a customization module of the plugin imports. */
  public static final String LIBRARY_ENTRY = "webhelp-lite:library";

  private static final String CATALOG_NAMESPACE = "urn:oasis:names:tc:entity:xmlns:xml:catalog";

  /**
   * One contributed file.
   *
   * @param id the directory name of the plugin and the path of the file in it,
   *     for example {@code com.example.feedback/webhelp-lite/feedback.jsx}
   * @param file the file
   */
  public record ContributedFile(String id, Path file) {}

  /**
   * The files that the installed plugins contribute, in catalog order.
   *
   * @param customizations the customization modules
   * @param styles the style sheets
   * @param libraries the libraries
   */
  public record ContributionFiles(
      List<ContributedFile> customizations, List<ContributedFile> styles, List<ContributedFile> libraries) {}

  private ContributionCatalog() {}

  /**
   * Read a catalog file.
   *
   * @param catalog the catalog, {@code contributions.xml}
   * @return the contributed files; none when the catalog does not exist
   * @throws IOException when the catalog cannot be read, is not well-formed,
   *     or names an entry that WebHelp Lite does not know
   */
  public static ContributionFiles read(Path catalog) throws IOException {
    ContributionFiles files = new ContributionFiles(new ArrayList<>(), new ArrayList<>(), new ArrayList<>());
    if (!Files.isRegularFile(catalog)) return files;
    try {
      SAXParserFactory factory = SAXParserFactory.newInstance();
      factory.setNamespaceAware(true);
      factory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
      factory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
      factory.newSAXParser().parse(catalog.toFile(), new Handler(catalog, files));
    } catch (ParserConfigurationException | SAXException e) {
      throw new IOException("The contribution catalog " + catalog + " cannot be read: " + e.getMessage(), e);
    }
    return files;
  }

  /**
   * The input of {@code renderSite} for the contributions: the text of each
   * contributed file, by kind.
   *
   * @param files the contributed files
   * @return the {@code contributions} member of the input
   * @throws IOException when a file cannot be read
   */
  public static Map<String, Object> input(ContributionFiles files) throws IOException {
    Map<String, Object> input = new LinkedHashMap<>();
    input.put("customizations", texts(files.customizations()));
    input.put("styles", texts(files.styles()));
    input.put("libraries", texts(files.libraries()));
    return input;
  }

  private static List<Map<String, Object>> texts(List<ContributedFile> files) throws IOException {
    List<Map<String, Object>> texts = new ArrayList<>();
    for (ContributedFile file : files) {
      Map<String, Object> entry = new LinkedHashMap<>();
      entry.put("id", file.id());
      entry.put("text", Files.readString(file.file(), StandardCharsets.UTF_8));
      texts.add(entry);
    }
    return texts;
  }

  /**
   * The id of a contributed file: the directory name of its plugin, which is
   * the nearest directory above it that holds a {@code plugin.xml}, and the
   * path of the file in that directory.
   */
  static String idOf(Path file) {
    Path dir = file.getParent();
    while (dir != null && !Files.isRegularFile(dir.resolve("plugin.xml"))) dir = dir.getParent();
    Path pluginDir = dir == null ? file.getParent() : dir;
    return pluginDir.getFileName() + "/" + pluginDir.relativize(file).toString().replace('\\', '/');
  }

  /** Collects the entries, with the {@code xml:base} of each element. */
  private static final class Handler extends DefaultHandler {
    private final Path catalog;
    private final ContributionFiles files;
    private final Deque<Path> bases = new ArrayDeque<>();

    Handler(Path catalog, ContributionFiles files) {
      this.catalog = catalog;
      this.files = files;
      bases.push(catalog.toAbsolutePath().getParent());
    }

    @Override
    public void startElement(String uri, String localName, String qName, Attributes attributes) throws SAXException {
      String base = attributes.getValue(XMLConstants.XML_NS_URI, "base");
      Path dir = base == null ? bases.peek() : bases.peek().resolve(base).normalize();
      bases.push(dir);
      if (!CATALOG_NAMESPACE.equals(uri) || !"uri".equals(localName)) return;
      String name = attributes.getValue("name");
      Path file = dir.resolve(attributes.getValue("uri")).normalize();
      ContributedFile entry = new ContributedFile(idOf(file), file);
      switch (name == null ? "" : name) {
        case CUSTOMIZATION_ENTRY -> files.customizations().add(entry);
        case STYLE_ENTRY -> files.styles().add(entry);
        case LIBRARY_ENTRY -> files.libraries().add(entry);
        default -> throw new SAXException("The contribution catalog " + catalog + " names '" + name
            + "'. Known entries: " + CUSTOMIZATION_ENTRY + ", " + STYLE_ENTRY + ", " + LIBRARY_ENTRY + ".");
      }
    }

    @Override
    public void endElement(String uri, String localName, String qName) {
      bases.pop();
    }
  }
}
