# 第一批样品（2026-12-25，PC-48G）

对应 `docs/美术清单.md` 第 0 节的四样。每样只放了选中的一张；全部候选的缩略对比图在 `_candidates/`，原图留在本机，没有删。**这些是样品，等用户看过再决定是否采用。**

| 样品 | 文件 | 规格 | 选的是哪张 |
|---|---|---|---|
| 第二幕插图「熄灯的船」 | `story/story2_dark_ship.png`、`.webp` | 2560×1440 PNG；1920×1080 webp，99 KB | 第二轮第 2 张（`_candidates/story2_round2.jpg` 右上） |
| 太空背景（青蓝） | `sky/sky_cyan.webp`、`sky_cyan_s.webp` | 4096×2048，470 KB；2048×1024，115 KB；等距柱状，左右无缝 | 第 3 张 |
| 知潮半身像 | `cast/zhi_b.webp` | 800×960 透明底，88 KB | 第 1 张（`_candidates/zhi_b.jpg` 左上） |
| 白色机甲图生 3D | `mesh/mech_white_test.glb`、输入图 `mech_white_ref.png` | 60,000 三角面，1.1 MB，无贴图 | 设定图第 4 张 |

## 已知问题（请验收时重点看）

**插图**
- 小机甲画得偏圆、像宇航员，不像战斗机体；旁边多了一个吊舱状物体。
- 原图是 1920×1088 生成后放大到 2560×1440，不是原生分辨率。
- 第一轮四张没有画出行星本体，且两张的机甲带 V 字天线，未采用。

**太空背景**
- 无缝是用左右交叠实现的，有一团蓝色星云在画面里出现了两次。
- 接缝检查：首末两列平均差 2.1（0–255），相邻两列平均差 0.6。
- 两极（纬度 62° 以上）渐变为该纬度的平均色，以免贴到球面上出现放射状拉花；未在游戏里实测。
- 4096 是由 2048 放大的。

**知潮半身像**
- 驾驶服款式与游戏现有立绘不同（现有为黑色竖条、TD-01 编号），见 `_candidates/zhi_new_vs_current.jpg`。
- 白橙配色的驾驶服是这类动画里常见的样式，观感上可能让人联想到某些知名作品。提示词里没有写任何作品名，但请按清单要求判断是否过于相似。
- 角色为未成年人：六张候选里只选了衣着完整、姿态平常的一张；胸部画得突出的几张没有采用。
- 表情条（2240×320 七格）和眼部条没有做，等半身像定下来再用同一张底图局部重绘。

**图生 3D**
- 只有形状，没有贴图、没有 UV；清单要的 2048 贴图这次做不到。
- 是一个整体网格，头、躯干、四肢、背包没有分成独立部件。
- 输入的设定图头部带角状天线（描述里写了不要，模型仍然画了），网格上也有；机翼没有画出来。
- 原始网格约 100 万面，有 408 个碎片；这里保留最大的一块并减到 6 万面，表面有些凹凸不平。
- 四视图预览见 `_candidates/mesh_preview.jpg`。

## 提示词

**插图（Z-Image-Turbo，9 步，guidance 0，1920×1088，种子 3101）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in deep space. In the right half of the frame, an enormous derelict colony ship four hundred meters long, pitch black and silent, seen in three-quarter view, drifting among the flat icy rings of a huge ringed gas giant whose pale banded curve fills the upper right corner. Along the dark hull, rows of small square portholes are switching on one after another with warm amber light, the lit windows spreading from the bow toward the stern, the stern still completely dark. A very small white humanoid robot with orange trim and a smooth round helmet head with a single cyan visor, no horns, no antennas, floats beside the hull, tiny compared with the ship. Scattered ice chunks and fine ring dust glint in the light. The left third of the frame is almost empty dark space with a few faint stars. Cold teal and deep navy palette with warm amber accents, sense of huge scale, quiet and melancholic. No text, no logo, no watermark.

**太空背景（Z-Image-Turbo，2048×1024，种子 3202）**
> Deep space background, equirectangular 360 degree panorama, seamless. Very dark navy black sky filled with fine distant stars of varying brightness and soft wispy nebula clouds in cold cyan, teal and blue, with faint interstellar dust lanes. The nebula is diffuse and spread evenly across the whole width, slightly denser along the horizontal middle band, fading to plain dark starry sky toward the top and bottom edges. Overall very dark and low contrast, subtle, painterly anime background style. No planets, no sun, no moon, no spaceships, no bright foreground objects, no text.

**知潮（Animagine XL 4.0，28 步，guidance 5，832×1024，种子 2000）**
> 1girl, solo, upper body, facing viewer, looking at viewer, short hair, chin-length bob, dark blue hair, aqua eyes, calm expression, closed mouth, white pilot suit, orange trim, high collar, fully clothed, small headset, simple background, green background, anime screencap, clean lineart, cel shading, masterpiece, high score, great score, absurdres

负面提示词含 nsfw、revealing clothes 等。

**机甲设定图（Z-Image-Turbo，1024×1536，种子 3303）**
> Character design sheet of one original white humanoid combat robot, full body, front three-quarter view, standing upright in a relaxed A-pose with arms held slightly away from the body and legs apart so that arms, legs and torso do not touch each other. Clean hard-surface mechanical design, white armor panels with orange accent lines and dark grey joints, smooth rounded helmet head with one amber visor band, no horns, no head antennas, no chest emblem. A compact thruster backpack with two engine nozzles on the back, and a pair of folded wings stowed flat behind the shoulders. Slender athletic proportions. Flat even studio lighting, no cast shadows, plain uniform light grey background, anime mechanical illustration with clean line art and simple cel shading. Single robot only, entire body visible from head to feet, centered. No text, no logo, no watermark.

**图生 3D（TripoSG，50 步，guidance 7，种子 42）**：输入为上面的设定图抠成透明底。
