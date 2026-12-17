import AppKit
import Foundation
import Vision

struct OcrWord: Encodable {
    /// UTF-16 offsets into the block text, so JavaScript can index with them directly
    let s: Int
    let e: Int
    let x: Double
    let y: Double
    let w: Double
    let h: Double
}

struct OcrBlock: Encodable {
    let text: String
    let x: Double
    let y: Double
    let w: Double
    let h: Double
    let words: [OcrWord]?
}

func fail(_ message: String) -> Never {
    fputs("\(message)\n", stderr)
    exit(1)
}

// The image arrives on stdin so an unredacted copy is never written to disk for OCR.
// --words adds per-word boxes and turns off language correction, which would "fix" API keys.
let wantsWords = CommandLine.arguments.contains("--words")
let imageData = FileHandle.standardInput.readDataToEndOfFile()

guard let imageSource = CGImageSourceCreateWithData(imageData as CFData, nil),
      let cgImage = CGImageSourceCreateImageAtIndex(imageSource, 0, nil) else {
    fail("Could not load image")
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = !wantsWords
request.minimumTextHeight = 0

/// Vision uses a bottom-left origin; the app uses top-left.
func topY(_ box: CGRect) -> Double {
    Double(max(0.0, min(1.0, 1.0 - box.origin.y - box.size.height)))
}

func wordBoxes(_ candidate: VNRecognizedText) -> [OcrWord] {
    let text = candidate.string
    return text.split(whereSeparator: { $0.isWhitespace }).compactMap { word in
        let range = word.startIndex..<word.endIndex
        guard let observation = try? candidate.boundingBox(for: range) else { return nil }
        let box = observation.boundingBox
        return OcrWord(
            s: range.lowerBound.utf16Offset(in: text),
            e: range.upperBound.utf16Offset(in: text),
            x: Double(box.origin.x),
            y: topY(box),
            w: Double(box.size.width),
            h: Double(box.size.height)
        )
    }
}

do {
    try VNImageRequestHandler(cgImage: cgImage, options: [:]).perform([request])
    let blocks: [OcrBlock] = (request.results ?? []).compactMap { obs in
        guard let candidate = obs.topCandidates(1).first,
              !candidate.string.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        else { return nil }
        let box = obs.boundingBox
        return OcrBlock(
            text: candidate.string,
            x: Double(box.origin.x),
            y: topY(box),
            w: Double(box.size.width),
            h: Double(box.size.height),
            words: wantsWords ? wordBoxes(candidate) : nil
        )
    }
    print(String(decoding: try JSONEncoder().encode(blocks), as: UTF8.self))
} catch {
    fail(error.localizedDescription)
}
