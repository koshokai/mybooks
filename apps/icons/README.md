# 两个 App 的图标

都是用 Blender 渲染的：`dolphin.py` 海豚跃出舷窗（海豚、舷窗、水花全是脚本建的），`mech.py` 霆在肩炮齐射（用游戏自己的模型 `worlds/mech/assets/lan/xye.*`）。

要 Python 3.11 和 bpy 4.5。在这个目录里，参数是边长、采样数、存到哪（写绝对路径）：

```bash
python dolphin.py 1024 110 /tmp/D.png && python post.py /tmp/D.png ../aquarium/resources/icon.png .2 1.12
```
```bash
python mech.py 1024 110 /tmp/M.png && python post.py /tmp/M.png ../mech/resources/icon.png .7 1.3
```

再各跑一次 `resources/place.py`，按 iPhone 和安卓要的尺寸放好。
