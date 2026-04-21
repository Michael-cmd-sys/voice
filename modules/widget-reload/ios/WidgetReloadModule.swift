import ExpoModulesCore
import WidgetKit

public class WidgetReloadModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WidgetReload")

    // Synchronous — WidgetCenter calls are cheap
    Function("reloadAll") {
      WidgetCenter.shared.reloadAllTimelines()
    }
  }
}
