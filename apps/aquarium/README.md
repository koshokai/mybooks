# 海角水族馆 App

把 `worlds/aquarium` 打成一份离线的 iPhone / 安卓 App。网页版的文件不受影响。

```bash
npm ci --ignore-scripts && npm rebuild esbuild
```
```bash
npm run sync
```
```bash
npm run ios
```

要 Node 24。`npm run ios` 要在装了 Xcode 26 的 Mac 上跑。每次推送，GitHub 会在苹果和安卓的机器上各编译一遍（`.github/workflows/aquarium-app.yml`）。

| 文件 | 做什么 |
|---|---|
| `build.mjs` | 打包：合并代码，去掉乐园入口和离线缓存，照片只留 CC0，检查有没有指到包外面的地址 |
| `src/native.js` | 存档另存两份到系统文件、震动、分享照片、收起启动图、安卓返回键 |
| `font.py` | 把两种开源字体裁成只含用到的字；加过文案以后重跑 |
| `resources/` | 图标、启动图，`place.py` 按各平台要的尺寸放好 |
| `store/` | 商店文案、截图脚本（步骤在 `apps/上架步骤.md`） |
