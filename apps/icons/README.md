# 两个 App 的图标

- `dolphin.py`：海底的海豚。原图是用户给的 `dolphin_src.webp`，只提亮一点。要 Pillow。
- `mech.py`：只留机甲。从原画 `mech_src.webp` 里抠出来放大，头上的尖角去掉，换成干净的星空和行星（`mech_clean.py` 是第一步，抹掉画上的金属边框）。要 numpy 和 opencv。

在这个目录里：

```bash
python3 dolphin.py ../aquarium/resources/icon.png
```
```bash
python3 mech.py ../mech/resources/icon.png
```

再各跑一次 `resources/place.py`，按 iPhone 和安卓要的尺寸放好。
