package com.dailyframe.videorenderer

import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DailyframeVideoRendererModule : Module() {
  private var activeRenderer: Media3TimelineRenderer? = null

  override fun definition() = ModuleDefinition {
    Name("DailyframeVideoRenderer")

    Events("onRenderProgress")

    AsyncFunction("isSupported") {
      true
    }

    AsyncFunction("renderVideo") { manifestJson: String, outputPath: String, promise: Promise ->
      val context = appContext.reactContext ?: run {
        promise.reject("ERR_NO_CONTEXT", "React context is unavailable", null)
        return@AsyncFunction
      }

      val renderer = Media3TimelineRenderer(context)
      activeRenderer = renderer

      renderer.render(
        manifestJson = manifestJson,
        outputPath = outputPath,
        onProgress = { progress, currentIndex, totalSegments ->
          sendEvent(
            "onRenderProgress",
            mapOf(
              "progress" to progress,
              "currentSegmentIndex" to currentIndex,
              "totalSegments" to totalSegments
            )
          )
        },
        onComplete = { result ->
          activeRenderer = null
          promise.resolve(result)
        },
        onError = { error ->
          activeRenderer = null
          promise.reject("ERR_RENDER_FAILED", error.message ?: "Media3 render failed", error)
        }
      )
    }

    Function("cancelRender") {
      activeRenderer?.cancel()
      activeRenderer = null
    }
  }
}
