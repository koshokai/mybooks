// 看一张截图：平均亮度、是不是一片黑、上面写了什么字。swift ci/look.swift 图...
import AppKit
import Vision
for f in CommandLine.arguments.dropFirst() {
  guard let d = NSImage(contentsOfFile: f), let c = d.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print(f, "读不了"); continue }
  let n = 48; var px = [UInt8](repeating: 0, count: n * n * 4)
  let g = CGContext(data: &px, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  g.draw(c, in: CGRect(x: 0, y: 0, width: n, height: n))
  var L: [Double] = []; for i in 0..<(n * n) { L.append(0.3 * Double(px[i * 4]) + 0.6 * Double(px[i * 4 + 1]) + 0.1 * Double(px[i * 4 + 2])) }
  let m = L.reduce(0, +) / Double(L.count), s = (L.map { ($0 - m) * ($0 - m) }.reduce(0, +) / Double(L.count)).squareRoot()
  let r = VNRecognizeTextRequest(); r.recognitionLanguages = ["en-US", "zh-Hans", "ja-JP"]; r.recognitionLevel = .accurate
  var words: [String] = []; for o in [CGImagePropertyOrientation.up, .left, .right] { try? VNImageRequestHandler(cgImage: c, orientation: o).perform([r]); let w = (r.results ?? []).compactMap { $0.topCandidates(1).first?.string }; if w.joined().count > words.joined().count { words = w } }
  print("看图 \(f) \(c.width)x\(c.height) 亮度 \(Int(m)) 起伏 \(Int(s)) 文字：\(words.joined(separator: " | "))")
}
