# 潮心防线（机甲机库）· 素材来源

## 原创
以下内容全部为本项目原创，生成脚本在 `../src/`：

- 机甲「澜」「燧」「霆」，敌人哨母、锈蟹、刺胆、剪鳐、盾鲎、缚潮塔，首领掘海者、潜蛟、归墟：造型、模型、磨损遮罩、贴花
- 七章剧情、台词（中文 / 日文）、角色设定
- 第七机库与水上旧城：模型、立面、招牌、光照烘焙
- 天空、水面波纹、藤叶贴图
- 全部音乐与音效：`audio.py` 用数学波形合成，没有采样任何录音
- 星际样板关的六首配乐（`s_*.mp3`）：`audio_space.py` 用数学波形合成，旋律为原创，没有采样任何录音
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

## 代码与字体
- [three.js](https://threejs.org/) r160（MIT）
- 界面字体 Chakra Petch、Noto Sans SC、Noto Sans JP（SIL OFL 1.1），由 Google Fonts 提供
- 标题字体「Tide Serif」「Tide Serif JP」：Noto Serif SC 900 与 Noto Serif JP 900 的字形子集（SIL OFL 1.1，见 `font/LICENSE.txt`）

- 启动大门与灯塔徽章（assets/gate）：本站自制，`src/gate.py`（Blender）渲染。
