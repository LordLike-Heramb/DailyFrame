import ExpoModulesCore

public class DailyframeVideoRendererModule: Module {
  private var activeRenderer: AVFoundationTimelineRenderer?

  public func definition() -> ModuleDefinition {
    Name("DailyframeVideoRenderer")

    Events("onRenderProgress")

    AsyncFunction("isSupported") { () -> Bool in
      return true
    }

    AsyncFunction("renderVideo") { (manifestJson: String, outputPath: String, promise: Promise) in
      let renderer = AVFoundationTimelineRenderer()
      self.activeRenderer = renderer

      renderer.render(
        manifestJson: manifestJson,
        outputPath: outputPath,
        onProgress: { progress, currentIndex, totalSegments in
          self.sendEvent("onRenderProgress", [
            "progress": progress,
            "currentSegmentIndex": currentIndex,
            "totalSegments": totalSegments
          ])
        },
        onComplete: { result in
          self.activeRenderer = nil
          promise.resolve(result)
        },
        onError: { error in
          self.activeRenderer = nil
          promise.reject("ERR_RENDER_FAILED", error.localizedDescription)
        }
      )
    }

    Function("cancelRender") {
      self.activeRenderer?.cancel()
      self.activeRenderer = nil
    }
  }
}
