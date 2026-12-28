# 两个 App 的图标

- `dolphin.py`：海豚从开阔的海面跃起（海豚、海水、水花全是脚本建的），用 Blender 渲染，要 Python 3.11 和 bpy 4.5。参数是边长、采样数、存到哪（写绝对路径）。
- `mech.py`：机甲、双甲板航母和护航机队。原画是 `mech_src.webp`，脚本把画上的金属边框抹掉、补成连续的星空，再裁成方图。要 numpy 和 opencv。

在这个目录里：

```bash
python dolphin.py 1024 110 /tmp/D.png && python post.py /tmp/D.png ../aquarium/resources/icon.png .2 1.15
```
```bash
python mech.py ../mech/resources/icon.png
```

再各跑一次 `resources/place.py`，按 iPhone 和安卓要的尺寸放好。
