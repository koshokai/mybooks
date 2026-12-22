# 星海 · 贴图与数据来源

所有文件都由 `../src/prepare.py` 缩放、转成 WebP（或二进制），并按下面的说明做了改动。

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

整理自 npm 包 `astraeus`、`astraeus-data`、`astraeus-data-constellations`、`three-globe`（代码均为 MIT，本项目只用了其中的数据文件）。

太阳、土星环、小行星带、深空天体和更暗的背景星由程序生成，仅作示意。行星大小与距离经过压缩，相对顺序正确。
