# 星海 · 贴图与数据来源

行星、卫星、银河和星表由 `../src/prepare.py` 缩放、转成 WebP（或二进制），并按下面的说明做了改动。

| 文件 | 来源 | 许可 |
|---|---|---|
| `mercury` `mars` `jupiter` `saturn` `uranus` `neptune` | [Solar System Scope](https://www.solarsystemscope.com/textures/)，基于 NASA 影像与高程数据；火星降低了饱和度 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| `venus` | USGS Astrogeology / NASA 麦哲伦号雷达拼图（C3-MDIR，伪彩色）。从太空看到的是云层，这里展示的是云下的地表 | 公有领域 |
| `earth` | NASA Blue Marble Next Generation（7 月），提亮海洋 | 公有领域 |
| `earth_night` | NASA Black Marble（经 [three-globe](https://github.com/vasturiano/three-globe) 示例图） | 公有领域 |
| `clouds` | [Natural Earth III「Fair weather clouds」](https://www.shadedrelief.com/natural3/pages/clouds.html)，Tom Patterson（经 three-globe 示例图），转成灰度 | 公有领域 |
| `moon` | NASA / GSFC / Arizona State University，LROC 广角相机拼图 | 公有领域 |
| `io` `europa` `ganymede` `callisto` | USGS Astrogeology；NASA/JPL 伽利略号与旅行者号。未拍到的区域用周围颜色补上 | 公有领域 |
| `triton` | NASA/JPL，旅行者 2 号。未拍到的北半球用平均色补上 | NASA/JPL 图像使用政策（需署名） |
| `milky` | [Milky Way 360 equirectangular rendering](https://commons.wikimedia.org/wiki/File:Milky_Way_360_equirectangular_rendering_with_foreground_stars_removed.png)，Kevinmloch（bsrender），数据 ESA/Gaia/DPAC | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（本文件夹里的缩小版同此许可） |
| `stars.bin` | [HYG database v4.2](https://www.astronexus.com/projects/hyg)，astronexus：6.5 等以上的 8920 颗恒星，换算成黄道坐标并压缩 | CC BY-SA 4.0（同上） |
| `constellations.json` | IAU 星座连线（Sky & Telescope 绘制，[Stellarium](https://github.com/Stellarium/stellarium) 整理），换算坐标、加上中文名 | CC BY-SA 4.0（同上） |

| `ground` | [Rogland Clear Night](https://polyhaven.com/a/rogland_clear_night)，Greg Zaal，Poly Haven。只留地面和山，天空改成透明 | CC0 |
| `rocks.bin` `rocks` `rocks_n` | [Moon Rock 03](https://polyhaven.com/a/moon_rock_03)、[06](https://polyhaven.com/a/moon_rock_06)、[07](https://polyhaven.com/a/moon_rock_07)，Greg Zaal、Rico Cilliers、Jenelle van Heerden，Poly Haven。减面、合并贴图、降低饱和度 | CC0 |
| `metal_r` | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) 的粗糙度图，Rob Tuytel，Poly Haven | CC0 |
| `foil_n` | 隔热膜的褶皱法线，本项目用程序生成 | 原创 |
| `xinghai-serif.woff` | [思源宋体 / Noto Serif SC](https://github.com/notofonts/noto-cjk)，只保留用到的字 | [SIL OFL 1.1](xinghai-serif.LICENSE.txt) |

整理自 npm 包 `astraeus`、`astraeus-data`、`astraeus-data-constellations`、`three-globe`（代码均为 MIT，本项目只用了其中的数据文件）。

太阳、土星环、矮行星和小天体的地貌、深空天体、飞船与探测器模型、更暗的背景星由程序生成，依据公开资料，仅作示意。金星远看时的云顶也是程序画的。行星大小与距离经过压缩，相对顺序正确。
