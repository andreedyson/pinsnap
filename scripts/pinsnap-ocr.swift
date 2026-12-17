import Foundation
import Vision
import AppKit

struct OcrBlock: Encodable {
    let text: String
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

guard CommandLine.arguments.count > 1 else {
    fputs("Usage: pinsnap-ocr <image-path>\n", stderr)
    exit(1)
}

let imagePath = CommandLine.arguments[1]
let imageURL = URL(fileURLWithPath: imagePath)

guard let imageSource = CGImageSourceCreateWithURL(imageURL as CFURL, nil),
      let cgImage = CGImageSourceCreateImageAtIndex(imageSource, 0, nil) else {
    fputs("Could not load image\n", stderr)
    exit(1)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true

let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
do {
    try handler.perform([request])
    let observations = request.results ?? []
    var blocks: [OcrBlock] = []
    blocks.reserveCapacity(observations.count)

    for obs in observations {
        guard let candidate = obs.topCandidates(1).first else { continue }
        let trimmed = candidate.string.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { continue }
        let box = obs.boundingBox
        // Convert Vision bottom-left origin to top-down 0..1 coordinates
        let topY = max(0.0, min(1.0, 1.0 - box.origin.y - box.size.height))
        blocks.append(OcrBlock(
            text: trimmed,
            x: Double(box.origin.x),
            y: Double(topY),
            w: Double(box.size.width),
            h: Double(box.size.height)
        ))
    }

    let encoder = JSONEncoder()
    let data = try encoder.encode(blocks)
    if let json = String(data: data, encoding: .utf8) {
        print(json)
    }
} catch {
    fputs("\(error.localizedDescription)\n", stderr)
    exit(1)
}
