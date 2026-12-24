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


# 第二批：剧情插图七张（2026-12-25）

按验收意见：第二幕去掉了小机甲和吊舱（原图局部修补，不是重新生成）；其余六张都不画机甲，留出位置由网页会话合成。每张 2560×1440 PNG 加 1920×1080 webp（45–133 KB）。七张总览见 `_candidates/story_all_selected.jpg`，各场景的全部候选见 `_candidates/story*_round*.jpg`。

| 场景 | 文件 | 选的是哪张 | 已知问题 |
|---|---|---|---|
| 2 熄灯的船 | `story/story2_dark_ship.*` | 第一批那张，修补后 | 缆绳原来压着星环边缘的位置放大后略不平整 |
| 1 碎环 | `story/story1_broken_ring.*` | 第一轮第 2 张 | 行星在正中偏右而不是右侧；弹射轨道上方留空给机甲 |
| 3 四十架 | `story/story3_forty.*` | 第二轮第 1 张 | 无人机约 25 架，不到四十；圆环只有内沿发青光，中间是黑的，不是整面发光；环顶一根细缆已抹掉；环前留空给红色重甲机 |
| 4 空巢 | `story/story4_empty_nest.*` | 第二轮第 4 张 | 战舰有裂口但没有明显断成两截，舰首仍带炮管；太阳画成了暗红圆环；没有楼房 |
| 5 回话 | `story/story5_answer.*` | 第二轮第 4 张 | 灯笼在画面正中而不是偏右，占画面高度约八成；顶部一根吊缆已抹掉；左下留空给机甲 |
| 6 好结局 | `story/story6_good_end.*` | 第二轮第 1 张 | 地球轮廓接近真实地图；舰体侧面有几处像字的小标记，放大可见，需要的话可以抹掉 |
| 7 坏结局 | `story/story7_bad_end.*` | 由第六张处理得到 | 不是单独生成：抹掉城市灯和舰上的灯、整体压暗、在甲板上加一盏灯，所以构图与第六张逐像素一致 |

共同的不足：原图都是 1920×1088 生成后放大到 2560×1440；「主体偏右、左侧三分之一留暗」只有第 2、3、6、7 张比较符合。第三幕的无人机保留在画面里（箭头状小飞行器，不是人形）。

没有采用的第一轮：第三幕的潮门被画成立在地面上；第四幕的战舰像现实中的海军战舰（清单不允许），太阳像红月亮；第五幕多出栈桥；第六幕的航母像飞机。第七幕第一轮用相同种子没能保持构图。

## 提示词（Z-Image-Turbo，9 步，guidance 0，1920×1088）

**1 碎环（种子 4101）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in deep space. In the lower right, the long flat flight deck of a huge grey space carrier seen from behind and slightly above, a straight catapult rail with rows of small guide lights running toward the bow, the rail empty, a faint blue launch glow at its end. Ahead of the bow, far away, an enormous ringed gas giant with pale bands, its wide flat rings crossing the frame, and a belt of broken rock and ice fragments drifting between the ship and the planet. A wide patch of open empty space above the deck. Cold teal and navy palette with small orange deck lights, sense of speed and departure. There are no robots, no humanoid machines, no astronauts and no people anywhere in the picture. The left third of the frame is almost empty dark space with a few faint stars. No text, no logo, no watermark.

**3 四十架（种子 4350）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in outer space, zero gravity, no ground, no floor, no horizon, no clouds. On the right side, a huge thin metal ring floats freely in black space, seen at a three-quarter angle so it appears as an ellipse, its inside filled with softly glowing pale cyan light like a still water surface. The ring has no stand, no supports and no base, only stars around it. Far away in the upper left and centre, a large swarm of forty tiny black triangular unmanned craft, each with one red light, flies toward the ring in a wide V formation made of many rows, a long line of red dots against the darkness. A clear empty area of space directly in front of the ring. Dark navy palette, cyan glow, red points of light, tense and lonely mood. There are no robots, no humanoid machines, no astronauts and no people anywhere in the picture. The left third of the frame is plain black starry space. No text, no logo, no watermark.

**4 空巢（种子 4453）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in outer space, zero gravity, no ground, no floor, no horizon, no clouds. Black space with sparse stars. In the upper right, a small dying star, a dull dark red disc with a smooth surface and a faint dim corona, giving weak red rim light. In the centre right, the remains of a shattered rocky planet: several huge curved slabs of broken crust drifting apart with gaps of black space between them, the broken faces showing layered rock strata and thin lines of glowing embers. In front of them drifts a wrecked futuristic space cruiser, a long smooth wedge-shaped hull with engine blocks, no masts, no gun turrets, no bridge tower, snapped into two separate halves with torn plating between them, completely dark. Scattered meteors. No buildings, no cities. Charcoal black and dark rust palette with dim red light, mostly dark, desolate and silent. There are no robots, no humanoid machines, no astronauts and no people anywhere in the picture. The left third of the frame is plain black starry space. No text, no logo, no watermark.

**5 回话（种子 4553）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in outer space, zero gravity, no ground, no floor, no horizon, no clouds. Black space with a faint dark red nebula glow. In the centre right, floating freely, a gigantic black alien mothership shaped like a tall oval paper lantern, made of enormous curved black ribs like a ribcage, open at the gaps, and inside between the ribs tens of thousands of tiny warm golden points of light like captured fireflies, densest near the core. It is far away and colossal, filling most of the height of the frame, seen straight on from a distance in open space. Nothing is attached to it, no bridge, no walkway, no platform, no cables. An open dark area of empty space in the lower left. Black and deep red palette with warm golden lights, awe and dread. There are no robots, no humanoid machines, no astronauts and no people anywhere in the picture. The left third of the frame is plain black starry space. No text, no logo, no watermark.

**6 好结局（种子 4650）**
> Japanese anime film background art, cel shading, clean line art, cinematic wide shot in outer space, zero gravity, no ground, no floor, no horizon, no clouds. The night side of planet Earth fills the lower right of the frame as a huge dark curve, painted in a simple stylised way, dark blue oceans and nearly black land, with many clusters of golden city lights along the coastlines of East Asia glowing brightly, and a thin blue line of atmosphere on the limb. High above the planet in the left centre, large and clearly visible, the solid black silhouette of a long flat futuristic space carrier seen from the side, a wide flat flight deck with a small command block, a few small deck lights, no wings, no tail fin. Deep blue and black palette with warm gold lights, calm and hopeful. There are no robots, no humanoid machines, no astronauts and no people anywhere in the picture. The left third of the frame is plain black starry space. No text, no logo, no watermark.

