// 截图里有没有一整屏都是一个颜色（黑屏）。太空关本来就暗，所以看“有没有东西”，不看亮不亮
import AppKit
var bad = false; let files = CommandLine.arguments.dropFirst(); if files.isEmpty { print("没有截图"); exit(1) }
for f in files {
  guard let c = NSImage(contentsOfFile: f)?.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("失败：读不了", f); bad = true; continue }
  let n = 96; var px = [UInt8](repeating: 0, count: n * n * 4)
  CGContext(data: &px, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!.draw(c, in: CGRect(x: 0, y: 0, width: n, height: n))
  let L = (0..<(n * n)).map { 0.3 * Double(px[$0 * 4]) + 0.6 * Double(px[$0 * 4 + 1]) + 0.1 * Double(px[$0 * 4 + 2]) }, m = L.reduce(0, +) / Double(L.count), s = (L.map { ($0 - m) * ($0 - m) }.reduce(0, +) / Double(L.count)).squareRoot(), lit = Double(L.filter { $0 > 24 }.count) / Double(L.count)
  let ok = s > 6 && lit > 0.05; print(ok ? "有画面" : "失败：黑屏", f.split(separator: "/").last!, "亮度 \(Int(m)) 起伏 \(Int(s)) 有内容 \(Int(lit * 100))%"); if !ok { bad = true }
}
exit(bad ? 1 : 0)
