import XCTest

/// 打开 App，像人一样一下一下点进去；中途进程没了就是闪退
final class TapTests: XCTestCase {
    func testTapIn() throws {
        continueAfterFailure = false
        let id = ProcessInfo.processInfo.environment["APP_ID"].flatMap { $0.isEmpty ? nil : $0 } ?? "io.github.koshokai.mech"
        let app = XCUIApplication(bundleIdentifier: id)
        app.launch()
        shot("0")
        // 等到读条走完，再点屏幕中间几次（点击启动 → 大门打开 → 机库）
        sleep(25)
        shot("1")
        for i in 0..<4 {
            tap(app, 0.5, 0.5); sleep(6)
            XCTAssertEqual(app.state, .runningForeground, "第 \(i + 1) 次点屏幕之后闪退了"); shot("2-\(i)")
        }
        // 右下角：机甲是「出击」，水族馆是工具按钮
        for i in 0..<3 {
            tap(app, 0.88, 0.9); sleep(12)
            XCTAssertEqual(app.state, .runningForeground, "点右下角第 \(i + 1) 次之后闪退了"); shot("3-\(i)")
        }
    }
    private func tap(_ app: XCUIApplication, _ x: CGFloat, _ y: CGFloat) { app.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap() }
    private func shot(_ n: String) { let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = n; a.lifetime = .keepAlways; add(a) }
}
