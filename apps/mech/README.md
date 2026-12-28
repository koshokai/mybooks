# 潮心防线 App

把 `worlds/mech` 打成一份离线、横屏的 iPhone / 安卓 App，只装机甲用得到的文件。网页版不受影响。

```bash
npm ci --ignore-scripts && npm rebuild esbuild
```
```bash
npm run sync
```

要 Node 24。推送后 GitHub 会在苹果和安卓的机器上各编译一遍（`.github/workflows/mech-app.yml`）；上传商店用 `.github/workflows/app-store.yml`，步骤见 `apps/上架步骤.md`。

| 文件 | 做什么 |
|---|---|
| `build.mjs` | 找出用到的脚本逐个压缩，去掉返回乐园、联网字体和离线缓存，检查缺没缺文件、有没有联网地址 |
| `src/native.js` | 存档另存两份到系统文件、震动、收起启动图、安卓返回键 |
| `resources/sky.py` | 自己生成的银河和环带行星。网页版那两张的授权（CC BY / BY-SA）不适合加密分发，不装进 App |
| `resources/place.py` | 图标、启动图按各平台要的尺寸放好 |
| `store/` | 商店文案、截图脚本 |
