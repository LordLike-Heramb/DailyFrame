package com.dailyframe.videorenderer

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.StatFs
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Presentation
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

@UnstableApi
class Media3TimelineRenderer(private val context: Context) {
  private var transformer: Transformer? = null
  private val mainHandler = Handler(Looper.getMainLooper())
  @Volatile private var cancelled = false

  fun render(
    manifestJson: String,
    outputPath: String,
    onProgress: (Double, Int, Int) -> Unit,
    onComplete: (Map<String, Any>) -> Unit,
    onError: (Throwable) -> Unit
  ) {
    cancelled = false
    val manifest = JSONObject(manifestJson)
    val projectId = manifest.optString("projectId", "default")
    val width = manifest.getInt("width")
    val height = manifest.getInt("height")
    val fps = manifest.optInt("fps", 30)
    val bgColorStr = manifest.optString("backgroundColor", "#000000")
    val bgColor = try { Color.parseColor(bgColorStr) } catch (_: Exception) { Color.BLACK }
    val totalDurationMs = manifest.getLong("totalDurationMs")
    val segments = manifest.getJSONArray("segments")

    val cleanOutputPath = outputPath.removePrefix("file://")
    val outputFile = File(cleanOutputPath)
    val stat = StatFs(outputFile.parentFile?.absolutePath ?: context.cacheDir.absolutePath)
    val availableBytes = stat.availableBytes
    if (availableBytes < 50L * 1024L * 1024L) {
      onError(IllegalStateException("Insufficient storage space for video export"))
      return
    }

    val tempDir = File(context.cacheDir, "video-render-temp/$projectId")
    tempDir.deleteRecursively()
    tempDir.mkdirs()

    val editedItems = mutableListOf<EditedMediaItem>()
    try {
      for (i in 0 until segments.length()) {
        if (cancelled) {
          throw IllegalStateException("Render cancelled")
        }
        val seg = segments.getJSONObject(i)
        val kind = seg.getString("kind")
        val durationMs = seg.getLong("durationMs")

        val proxyFile = File(tempDir, "seg_$i.jpg")
        if (kind == "titleCard") {
          val title = seg.optString("title", "")
          val subtitle = seg.optString("subtitle", "")
          renderTitleCardToFile(title, subtitle, width, height, bgColor, proxyFile)
        } else if (kind == "photo") {
          val sourceUri = seg.getString("sourceUri")
          val dateLabel = if (seg.isNull("dateLabel")) null else seg.optString("dateLabel", "")
          downsamplePhotoToFile(sourceUri, width, height, dateLabel, proxyFile)
        } else {
          continue
        }

        val mediaItem = MediaItem.Builder()
          .setUri(Uri.fromFile(proxyFile))
          .setImageDurationMs(durationMs)
          .build()

        val presentation = Presentation.createForWidthAndHeight(
          width,
          height,
          Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP
        )
        val editedItem = EditedMediaItem.Builder(mediaItem)
          .setFrameRate(fps)
          .setEffects(Effects(emptyList(), listOf(presentation)))
          .build()

        editedItems.add(editedItem)
      }
    } catch (e: Throwable) {
      tempDir.deleteRecursively()
      outputFile.delete()
      onError(e)
      return
    }

    if (editedItems.isEmpty()) {
      tempDir.deleteRecursively()
      onError(IllegalArgumentException("No segments to render"))
      return
    }

    val sequence = EditedMediaItemSequence.Builder(editedItems).build()
    val composition = Composition.Builder(listOf(sequence)).build()
    val progressHolder = ProgressHolder()

    mainHandler.post {
      if (cancelled) {
        tempDir.deleteRecursively()
        outputFile.delete()
        onError(IllegalStateException("Render cancelled"))
        return@post
      }

      val builtTransformer = Transformer.Builder(context)
        .addListener(object : Transformer.Listener {
          override fun onCompleted(composition: Composition, exportResult: ExportResult) {
            tempDir.deleteRecursively()
            if (!outputFile.exists() || outputFile.length() <= 0L) {
              onError(IllegalStateException("Rendered MP4 output file is missing or empty"))
              return
            }
            onComplete(
              mapOf(
                "outputUri" to outputPath,
                "durationMs" to totalDurationMs,
                "byteSize" to outputFile.length(),
                "width" to width,
                "height" to height
              )
            )
          }

          override fun onError(
            composition: Composition,
            exportResult: ExportResult,
            exportException: ExportException
          ) {
            tempDir.deleteRecursively()
            outputFile.delete()
            onError(exportException)
          }
        })
        .build()

      transformer = builtTransformer
      builtTransformer.start(composition, cleanOutputPath)

      val pollRunnable = object : Runnable {
        override fun run() {
          val active = transformer ?: return
          if (cancelled) return
          val state = active.getProgress(progressHolder)
          if (state == Transformer.PROGRESS_STATE_AVAILABLE) {
            onProgress(progressHolder.progress / 100.0, 0, editedItems.size)
          }
          if (state != Transformer.PROGRESS_STATE_NOT_STARTED) {
            mainHandler.postDelayed(this, 250)
          }
        }
      }
      mainHandler.postDelayed(pollRunnable, 250)
    }
  }

  private fun renderTitleCardToFile(
    title: String,
    subtitle: String,
    width: Int,
    height: Int,
    bgColor: Int,
    outFile: File
  ) {
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.drawColor(bgColor)

    val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = width * 0.06f
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText(title, width / 2f, height / 2f, titlePaint)

    if (subtitle.isNotEmpty()) {
      val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.LTGRAY
        textSize = width * 0.035f
        textAlign = Paint.Align.CENTER
      }
      canvas.drawText(subtitle, width / 2f, height / 2f + width * 0.07f, subPaint)
    }

    FileOutputStream(outFile).use { fos ->
      bitmap.compress(Bitmap.CompressFormat.JPEG, 92, fos)
    }
    bitmap.recycle()
  }

  private fun downsamplePhotoToFile(
    sourceUri: String,
    targetWidth: Int,
    targetHeight: Int,
    dateLabel: String?,
    outFile: File
  ) {
    val cleanPath = sourceUri.removePrefix("file://")
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(cleanPath, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      throw IllegalArgumentException("Corrupt or unreadable image: $sourceUri")
    }

    var sampleSize = 1
    while (bounds.outWidth / (sampleSize * 2) >= targetWidth &&
      bounds.outHeight / (sampleSize * 2) >= targetHeight
    ) {
      sampleSize *= 2
    }

    val decodeOpts = BitmapFactory.Options().apply {
      inSampleSize = sampleSize
      inMutable = true
    }
    val bitmap = BitmapFactory.decodeFile(cleanPath, decodeOpts)
      ?: throw IllegalArgumentException("Failed to decode image: $sourceUri")

    if (!dateLabel.isNullOrEmpty()) {
      val canvas = Canvas(bitmap)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.WHITE
        textSize = bitmap.width * 0.035f
        setShadowLayer(4f, 0f, 2f, Color.BLACK)
      }
      val textBounds = Rect()
      paint.getTextBounds(dateLabel, 0, dateLabel.length, textBounds)
      canvas.drawText(
        dateLabel,
        bitmap.width * 0.05f,
        bitmap.height - bitmap.height * 0.05f,
        paint
      )
    }

    FileOutputStream(outFile).use { fos ->
      bitmap.compress(Bitmap.CompressFormat.JPEG, 92, fos)
    }
    bitmap.recycle()
  }

  fun cancel() {
    cancelled = true
    mainHandler.post {
      transformer?.cancel()
      transformer = null
    }
  }
}
