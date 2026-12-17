package com.oxygenxml.webhelp.lite;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import org.graalvm.polyglot.Context;
import org.graalvm.polyglot.HostAccess;
import org.graalvm.polyglot.PolyglotAccess;
import org.graalvm.polyglot.Source;
import org.graalvm.polyglot.Value;
import org.graalvm.polyglot.io.IOAccess;

/**
 * Runs the render bundle ({@code lib/render-site.js}) in one GraalJS context.
 *
 * <p>The context has no file access, no host access, no polyglot access, and no
 * thread creation (docs/architecture/graaljs.md). The bundle sets two
 * functions on the global object. Both take and return JSON text, so this class
 * owns no render logic: it gives text in and reads text out.
 */
public final class SiteRenderer implements AutoCloseable {

  /** One rendered file: a path relative to the site root, and its text. */
  public record RenderedFile(String path, String text) {}

  /** The result of one {@code renderSite} call. */
  public record RenderResult(List<RenderedFile> files, List<String> messages) {}

  private final Context context;
  private final Value renderSite;
  private final Value listTopicPaths;
  private final Value parseJson;

  /**
   * Load the render bundle into a new context.
   *
   * @param bundle the render bundle file
   * @throws IOException when the bundle cannot be read
   */
  public SiteRenderer(Path bundle) throws IOException {
    context = Context.newBuilder("js")
        .allowIO(IOAccess.NONE)
        .allowHostAccess(HostAccess.NONE)
        .allowPolyglotAccess(PolyglotAccess.NONE)
        .allowCreateThread(false)
        .allowNativeAccess(false)
        .option("engine.WarnInterpreterOnly", "false")
        .build();
    try {
      context.eval(Source.newBuilder("js", bundle.toFile()).build());
      Value bindings = context.getBindings("js");
      renderSite = bindings.getMember("renderSite");
      listTopicPaths = bindings.getMember("listTopicPaths");
      parseJson = context.eval("js", "(text) => JSON.parse(text)");
      if (renderSite == null || listTopicPaths == null) {
        throw new IllegalStateException(bundle + " is not the render bundle: it sets no renderSite function.");
      }
    } catch (RuntimeException e) {
      context.close();
      throw e;
    }
  }

  /**
   * The topic paths that the pages of a publication read.
   *
   * @param inputJson the publication data and the root map, as JSON text
   * @return the topic paths, relative to the resolved DITA directory
   */
  public List<String> listTopicPaths(String inputJson) {
    Value paths = parseJson.execute(listTopicPaths.execute(inputJson).asString());
    List<String> result = new ArrayList<>();
    for (long i = 0; i < paths.getArraySize(); i++) {
      result.add(paths.getArrayElement(i).asString());
    }
    return result;
  }

  /**
   * Render the pages of one batch.
   *
   * @param inputJson the input of {@code renderSite}, as JSON text
   * @return the rendered files and the messages
   */
  public RenderResult render(String inputJson) {
    Value output = parseJson.execute(renderSite.execute(inputJson).asString());
    Value files = output.getMember("files");
    List<RenderedFile> rendered = new ArrayList<>();
    for (long i = 0; i < files.getArraySize(); i++) {
      Value file = files.getArrayElement(i);
      rendered.add(new RenderedFile(file.getMember("path").asString(), file.getMember("text").asString()));
    }
    Value messages = output.getMember("messages");
    List<String> lines = new ArrayList<>();
    for (long i = 0; i < messages.getArraySize(); i++) {
      lines.add(messages.getArrayElement(i).asString());
    }
    return new RenderResult(rendered, lines);
  }

  @Override
  public void close() {
    context.close();
  }
}
