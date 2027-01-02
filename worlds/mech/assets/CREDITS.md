# 潮心防线（机甲机库）· 素材来源

## 原创
以下内容全部为本项目原创，生成脚本在 `../src/`：

- 机甲「澜」「燧」「霆」，敌人与首领（飞鳞、锈蟹、剪鳐、缚潮塔、掘星者、蚀影、壁、远星、空炉等）：造型、模型、磨损遮罩、贴花
- 敌军机群与六种小型机的实体模型和拼板、铆钉、锈蚀贴图（`x*.bin / x*_a/n/m.webp`）：`fleet.py`、`exporter_k.py`、`pack_k.py`（Blender）生成，没有使用外部模型或照片
- 十二章、三段航路，一共五十四关的剧情、台词（中文 / 日文）、角色设定
- 「长明号」机库甲板（`js/deck.js`）、七颗星球的地貌与残骸（`js/planet.js`、`js/far.js`）：全部由代码生成，光照逐顶点烘焙
- 天空、水面波纹、藤叶贴图
- 全部音乐与音效：`audio.py` 用数学波形合成，没有采样任何录音
- 战斗、首领、终局三首金属乐（`battle / boss / final.mp3`，`audio_metal.py`）和金属撞击、低频声音层（`hit.mp3`，`sfx_metal.py`）：同样是数学波形合成，乐句为原创，没有采样任何录音
- 太空战场的六首配乐（`s_*.mp3`）：`audio_space.py` 用数学波形合成，旋律为原创，没有采样任何录音
- 机库、待命、航行四首（`hangar / calm / s_deck / s_cruise.mp3`，`audio_deck.py`）：同样是数学波形合成，乐句为原创，没有采样任何录音
- 所有特效、动画、界面

## 角色立绘
五位角色的立绘是渲染图，仓库里不含 3D 模型文件。做法：以下面几个开放授权的 VRoid 示例模型为底，重做发色与瞳色，驾驶服、耳麦、帽子、眼镜、胡须为本项目自行建模，再用自写的赛璐璐着色渲染（脚本在 `../src/cast/`）。授权内容以模型文件内嵌的许可信息为准：

| 角色 | 底模 | 内嵌许可 |
|---|---|---|
| 沈知潮 | AvatarSample_A（VRoid Project） | 所有人可用；允许商用、修改、再分发；无需署名 |
| 白霁 | AvatarSample_C（VRoid Project） | 同上 |
| 岳燃、老灯 | VRoid Hub 示例模型（文件未注明标题与作者） | 同上 |
| 阿汐 | VRM1_Constraint_Twist_Sample，© 2022 pixiv Inc. | VRM Public License 1.0：允许企业商用、修改与再分发；无需署名 |

「蚀」为原创矢量图形。

## 剧情插图（AI 生成 + 游戏内渲染）
`story/` 里的七张插图：场景由开源模型 [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo)（Apache-2.0）在本机生成，提示词见仓库 `art/pc48g` 分支的 `art/README.md`；画中的机甲是本项目自己的模型在游戏里渲染后合成的（脚本在 `../src/story/`）。

## 第三方（CC0，无需署名，此处致谢）
[Poly Haven](https://polyhaven.com/license) 的表面材质。`tex/` 里的 5 张法线贴图是原文件，`level/` 里的 conc / floor / panel / corr / cont / asph 是由其颜色贴图去色、归一化后得到的灰度细节：

- [Concrete Wall 008](https://polyhaven.com/a/concrete_wall_008)
- [Corrugated Iron](https://polyhaven.com/a/corrugated_iron)
- [Container Side](https://polyhaven.com/a/container_side)
- [Damaged Concrete Floor](https://polyhaven.com/a/damaged_concrete_floor)
- [Metal Plate 02](https://polyhaven.com/a/metal_plate_02)
- [Asphalt 02](https://polyhaven.com/a/asphalt_02)
- [Cliff Side](https://polyhaven.com/a/cliff_side)（`space/cliff*.webp`，星球碎片断面）
- [Rock Face 03](https://polyhaven.com/a/rock_face_03)（`space/crust*.webp`，星球碎片地表）

`planet/` 里的 6 种岩石与地表（每种两档大小）由下列材质的颜色贴图和法线贴图合成：红、绿通道是法线，蓝通道是去掉大面积明暗后的灰度细节：

- [Cliff Side](https://polyhaven.com/a/cliff_side)（`planet/strata*.webp`）
- [Dark Rock 02](https://polyhaven.com/a/dark_rock_02)（`planet/basalt*.webp`）
- [Marble Cliff 03](https://polyhaven.com/a/marble_cliff_03)（`planet/block*.webp`）
- [Aerial Sand](https://polyhaven.com/a/aerial_sand)（`planet/sand*.webp`）
- [Mud Cracked Dry 03](https://polyhaven.com/a/mud_cracked_dry_03)（`planet/crack*.webp`）
- [Gravelly Sand](https://polyhaven.com/a/gravelly_sand)（`planet/grit*.webp`）

## 代码与字体
- [three.js](https://threejs.org/) r160（MIT）
- 界面字体 Chakra Petch、Noto Sans SC、Noto Sans JP（SIL OFL 1.1），由 Google Fonts 提供

- 启动大门与灯塔徽章（assets/gate）：本站自制，`src/gate.py`（Blender）渲染。

## 主页封面画
`home/bg.webp`、`home/lan.webp`、`door3.webp`、`poster.jpg`：以本游戏主页的截图为底，由作者用 AI 修图工具增强成一张画，再由本项目分层、补全背景、缩放。放大用 [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN)（BSD-3-Clause）。三台机体的颜色贴图（`lan/xluan2_a`、`xsui2_a`、`xye_a`）是本项目自己的贴图，也用它放大过。没有使用任何第三方作品的图片。
