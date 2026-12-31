import AVFoundation
import CoreGraphics
import CoreText
import Foundation
import ImageIO

final class AVFoundationTimelineRenderer {
  private var isCancelled = false

  func render(
    manifestJson: String,
    outputPath: String,
    onProgress: @escaping (Double, Int, Int) -> Void,
    onComplete: @escaping ([String: Any]) -> Void,
    onError: @escaping (Error) -> Void
  ) {
    isCancelled = false
    DispatchQueue.global(qos: .userInitiated).async {
      let cleanPath = outputPath.replacingOccurrences(of: "file://", with: "")
      let outputURL = URL(fileURLWithPath: cleanPath)

      do {
        guard let data = manifestJson.data(using: .utf8),
              let manifest = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let width = manifest["width"] as? Int,
              let height = manifest["height"] as? Int,
              let fps = manifest["fps"] as? Int,
              let totalDurationMs = manifest["totalDurationMs"] as? Int,
              let segments = manifest["segments"] as? [[String: Any]] else {
          throw NSError(domain: "DailyframeVideoRenderer", code: 1, userInfo: [
            NSLocalizedDescriptionKey: "Invalid timeline manifest JSON"
          ])
        }

        try? FileManager.default.removeItem(at: outputURL)

        let writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
        let videoSettings: [String: Any] = [
          AVVideoCodecKey: AVVideoCodecType.h264,
          AVVideoWidthKey: width,
          AVVideoHeightKey: height
        ]
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(
          assetWriterInput: input,
          sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32ARGB,
            kCVPixelBufferWidthKey as String: width,
            kCVPixelBufferHeightKey as String: height
          ]
        )

        writer.add(input)
        writer.startWriting()
        writer.startSession(atSourceTime: .zero)

        var frameIndex: Int64 = 0
        let totalSegments = max(1, segments.count)

        for (segIdx, seg) in segments.enumerated() {
          if self.isCancelled {
            writer.cancelWriting()
            try? FileManager.default.removeItem(at: outputURL)
            throw NSError(domain: "DailyframeVideoRenderer", code: 2, userInfo: [
              NSLocalizedDescriptionKey: "Render cancelled"
            ])
          }

          guard let kind = seg["kind"] as? String,
                let durationMs = seg["durationMs"] as? Int else { continue }

          let frameCount = max(1, (durationMs * fps) / 1000)

          autoreleasepool {
            var cgImage: CGImage?
            if kind == "titleCard" {
              let title = seg["title"] as? String ?? ""
              let subtitle = seg["subtitle"] as? String ?? ""
              cgImage = self.renderTitleCardImage(title: title, subtitle: subtitle, width: width, height: height)
            } else if kind == "photo", let sourceUri = seg["sourceUri"] as? String {
              let sourceURL = URL(string: sourceUri) ?? URL(fileURLWithPath: sourceUri)
              let maxDim = max(width, height)
              let options: [CFString: Any] = [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceThumbnailMaxPixelSize: maxDim,
                kCGImageSourceCreateThumbnailWithTransform: true
              ]
              if let source = CGImageSourceCreateWithURL(sourceURL as CFURL, nil) {
                cgImage = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
              }
            }

            guard let imageToDraw = cgImage else { return }

            for _ in 0..<frameCount {
              if self.isCancelled { break }
              while !input.isReadyForMoreMediaData {
                Thread.sleep(forTimeInterval: 0.01)
              }
              if let pool = adaptor.pixelBufferPool {
                var pixelBuffer: CVPixelBuffer?
                CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pixelBuffer)
                if let pb = pixelBuffer {
                  CVPixelBufferLockBaseAddress(pb, [])
                  if let ctx = CGContext(
                    data: CVPixelBufferGetBaseAddress(pb),
                    width: width,
                    height: height,
                    bitsPerComponent: 8,
                    bytesPerRow: CVPixelBufferGetBytesPerRow(pb),
                    space: CGColorSpaceCreateDeviceRGB(),
                    bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue
                  ) {
                    ctx.draw(imageToDraw, in: CGRect(x: 0, y: 0, width: width, height: height))
                  }
                  CVPixelBufferUnlockBaseAddress(pb, [])
                  let pts = CMTime(value: frameIndex, timescale: CMTimeScale(fps))
                  adaptor.append(pb, withPresentationTime: pts)
                  frameIndex += 1
                }
              }
            }
          }

          onProgress(Double(segIdx + 1) / Double(totalSegments), segIdx, totalSegments)
        }

        input.markAsFinished()
        let semaphore = DispatchSemaphore(value: 0)
        writer.finishWriting {
          semaphore.signal()
        }
        semaphore.wait()

        let attrs = try FileManager.default.attributesOfItem(atPath: cleanPath)
        let byteSize = (attrs[.size] as? NSNumber)?.intValue ?? 0
        if byteSize <= 0 {
          try? FileManager.default.removeItem(at: outputURL)
          throw NSError(domain: "DailyframeVideoRenderer", code: 3, userInfo: [
            NSLocalizedDescriptionKey: "Rendered MP4 output file is empty"
          ])
        }

        onComplete([
          "outputUri": outputPath,
          "durationMs": totalDurationMs,
          "byteSize": byteSize,
          "width": width,
          "height": height
        ])
      } catch {
        try? FileManager.default.removeItem(at: outputURL)
        onError(error)
      }
    }
  }

  private func renderTitleCardImage(title: String, subtitle: String, width: Int, height: Int) -> CGImage? {
    let colorSpace = CGColorSpaceCreateDeviceRGB()
    guard let ctx = CGContext(
      data: nil,
      width: width,
      height: height,
      bitsPerComponent: 8,
      bytesPerRow: width * 4,
      space: colorSpace,
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue
    ) else { return nil }

    ctx.setFillColor(red: 0, green: 0, blue: 0, alpha: 1)
    ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))

    let text = subtitle.isEmpty ? title : "\(title)\n\(subtitle)"
    let font = CTFontCreateWithName("HelveticaNeue-Bold" as CFString, CGFloat(width) * 0.05, nil)
    let attrs: [NSAttributedString.Key: Any] = [
      .font: font,
      .foregroundColor: CGColor(red: 1, green: 1, blue: 1, alpha: 1)
    ]
    let attrString = NSAttributedString(string: text, attributes: attrs)
    let framesetter = CTFramesetterCreateWithAttributedString(attrString)
    let path = CGMutablePath()
    path.addRect(CGRect(x: CGFloat(width) * 0.1, y: CGFloat(height) * 0.35, width: CGFloat(width) * 0.8, height: CGFloat(height) * 0.3))
    let frame = CTFramesetterCreateFrame(framesetter, CFRangeMake(0, attrString.length), path, nil)
    CTFrameDraw(frame, ctx)

    return ctx.makeImage()
  }

  func cancel() {
    isCancelled = true
  }
}
