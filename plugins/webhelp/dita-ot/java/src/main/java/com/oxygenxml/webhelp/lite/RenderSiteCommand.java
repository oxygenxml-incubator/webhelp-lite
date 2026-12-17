package com.oxygenxml.webhelp.lite;

import java.io.File;
import org.apache.tools.ant.BuildException;
import org.apache.tools.ant.DefaultLogger;
import org.apache.tools.ant.Project;

/**
 * Runs {@link RenderSiteTask} from the command line, with no DITA-OT.
 * {@code npm run test:graal} uses it to compare the GraalJS render with the
 * Node render on the same input.
 *
 * <pre>
 * java -cp 'lib/*:ant.jar' com.oxygenxml.webhelp.lite.RenderSiteCommand \
 *   --input &lt;dir&gt; --map &lt;file&gt; --publication-data &lt;file&gt; --output &lt;dir&gt; \
 *   --bundle &lt;render-site.js&gt; [--assets &lt;dir&gt;] [--contributions &lt;catalog&gt;] \
 *   [--batch &lt;n&gt;]
 * </pre>
 */
public final class RenderSiteCommand {

  private RenderSiteCommand() {}

  /**
   * Run the task.
   *
   * @param args the options
   */
  public static void main(String[] args) {
    Project project = new Project();
    DefaultLogger logger = new DefaultLogger();
    logger.setOutputPrintStream(System.out);
    logger.setErrorPrintStream(System.err);
    logger.setMessageOutputLevel(Project.MSG_INFO);
    project.addBuildListener(logger);
    project.init();
    RenderSiteTask task = new RenderSiteTask();
    task.setProject(project);
    task.setTaskName("webhelp-lite-render");
    try {
      for (int i = 0; i < args.length; i += 2) {
        if (i + 1 >= args.length) throw new BuildException("The option " + args[i] + " has no value.");
        set(task, args[i], args[i + 1]);
      }
      task.execute();
    } catch (BuildException e) {
      System.err.println(e.getMessage());
      System.exit(1);
    }
  }

  private static void set(RenderSiteTask task, String option, String value) {
    switch (option) {
      case "--input" -> task.setInput(new File(value));
      case "--map" -> task.setMap(value);
      case "--publication-data" -> task.setPublicationData(new File(value));
      case "--output" -> task.setOutput(new File(value));
      case "--bundle" -> task.setBundle(new File(value));
      case "--assets" -> task.setAssets(new File(value));
      case "--contributions" -> task.setContributions(new File(value));
      case "--batch" -> task.setBatch(Integer.parseInt(value));
      default -> throw new BuildException("Unknown option " + option + ".");
    }
  }
}
