// 截图里有没有一整屏都是一个颜色（黑屏）。太空关本来就暗，所以看“有没有东西”，不看亮不亮
import AppKit
let files = Array(CommandLine.arguments.dropFirst())
if files.isEmpty { print("失败：没有截图"); exit(1) }
let n = 96
var bad = false
for f in files {
  guard let img = NSImage(contentsOfFile: f), let c = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("失败：读不了", f); bad = true; continue }
  let info: UInt32 = CGImageAlphaInfo.premultipliedLast.rawValue
  guard let g = CGContext(data: nil, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: info) else { print("失败：画不了", f); bad = true; continue }
  g.draw(c, in: CGRect(x: 0, y: 0, width: n, height: n))
  g.flush()
  guard let raw = g.data else { print("失败：读不了像素", f); bad = true; continue }
  let px = raw.bindMemory(to: UInt8.self, capacity: n * n * 4)
  var sum: Double = 0
  var sq: Double = 0
  var lit: Int = 0
  for i in 0..<(n * n) {
    let r = Double(px[i * 4])
    let e = Double(px[i * 4 + 1])
    let b = Double(px[i * 4 + 2])
    var v: Double = r * 0.3
    v += e * 0.6
    v += b * 0.1
    sum += v
    sq += v * v
    if v > 24 { lit += 1 }
  }
  let cnt = Double(n * n)
  let mean: Double = sum / cnt
  let dev: Double = max(0, sq / cnt - mean * mean).squareRoot()
  let part: Double = Double(lit) / cnt
  let ok: Bool = dev > 6 && part > 0.05
  let name = String(f.split(separator: "/").last ?? "")
  print(ok ? "有画面" : "失败：黑屏", name, "亮度", Int(mean), "起伏", Int(dev), "有内容", Int(part * 100), "%")
  if !ok {
    bad = true // 黑的那张画成字符图，日志里就能看出黑的是哪一块
    let ramp = Array(" .:-=+*#%@")
    for y in stride(from: 0, to: n, by: 4) {
      var row = ""
      for x in stride(from: 0, to: n, by: 3) {
        var m: Double = 0
        for dy in 0..<4 { for dx in 0..<3 { let i = ((y + dy) * n + x + dx) * 4; m += Double(px[i]) * 0.3; m += Double(px[i + 1]) * 0.6; m += Double(px[i + 2]) * 0.1 } }
        row.append(ramp[min(9, Int(m / 12 / 25.6))])
      }
      print("  |" + row + "|")
    }
    let c = ((n / 2) * n + n / 2) * 4
    print("  正中的颜色", px[c], px[c + 1], px[c + 2])
  }
}
exit(bad ? 1 : 0)
