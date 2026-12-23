# 画廊 · 作品来源

- **内置馆藏（119 幅，`img/`）**：大都会艺术博物馆（The Metropolitan Museum of Art, New York）[开放获取](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access)作品图像，**CC0 1.0**。原图取自该馆的 [Google Cloud 公共数据集](https://console.cloud.google.com/marketplace/details/the-metropolitan-museum-of-art/the-met-public-domain-art-works)，文件名就是馆藏编号，对应原页 `https://www.metmuseum.org/art/collection/search/编号`。本项目只做了裁边与缩放（`tools/prepare.py`），没有改动画面颜色。其中 19 幅另有一份更清晰的图（文件名带 `_x`，长边不超过 2800 像素），只在“凑近看”和“寻微”里按需加载。
- **联网时加挂的作品**：芝加哥艺术博物馆（The Art Institute of Chicago）[开放接口](https://api.artic.edu/docs/)里标为公有领域的作品，直接从该馆加载，不存放在本仓库。
- **中文标题与作品解读**：本项目撰写。日期、材质依大都会艺术博物馆的著录；有争议的归属写作“传”。
- **尺寸**：展签上的画作尺寸依馆藏著录，并与图片长宽比核对过；著录图含装裱、只取一段，或尺寸没有把握的，展签上不写数字，只按画幅估计一个大小挂出（见 `js/dims.js` 的 ROUGH）。

## 展厅材质（`tex/`）

扫描材质来自 [Poly Haven](https://polyhaven.com)，**CC0 1.0**，由 `tools/scans.py` 缩小整理：

| 材质 | 作者 | 链接 |
|---|---|---|
| Herringbone Parquet | Jenelle van Heerden、Sergej Majboroda | https://polyhaven.com/a/herringbone_parquet |
| Wood Floor | Dimitrios Savva | https://polyhaven.com/a/wood_floor |
| Marble 01 | Rob Tuytel | https://polyhaven.com/a/marble_01 |
| Floor Tiles 06 | Rob Tuytel | https://polyhaven.com/a/floor_tiles_06 |
| Plastered Wall 04 | Rob Tuytel | https://polyhaven.com/a/plastered_wall_04 |
| Rough Linen | colormass、Rico Cilliers | https://polyhaven.com/a/rough_linen |
| Painted Plaster Wall | Amal Kumar | https://polyhaven.com/a/painted_plaster_wall |
| European Walnut Veneer 04 | Jenelle van Heerden | https://polyhaven.com/a/european_walnut_veneer_04 |
| Rosewood Veneer 02 | Jenelle van Heerden | https://polyhaven.com/a/rosewood_veneer_02 |
| Hinoki Planks | Charlotte Baglioni | https://polyhaven.com/a/hinoki_planks |
| Dark Wood | Dimitrios Savva、Dario Barresi、Rico Cilliers | https://polyhaven.com/a/dark_wood |
| Brown Leather | Rob Tuytel | https://polyhaven.com/a/brown_leather |
| Velour Velvet | colormass、Rico Cilliers | https://polyhaven.com/a/velour_velvet |

窗纸和灯笼的纸纹（`paper.webp`）取自大都会 CC0 藏品 [57054](https://www.metmuseum.org/art/collection/search/57054) 高清图里没有印色的一小块纸，由 `tools/paper.py` 处理。

金框雕花、锦缎花纹、白色大理石纹、立柱、家具与建筑由本项目制作（`tools/textures.py` 与 `js/gl/`），灯光在 Blender 里离线烘焙（`tools/bake.py`，结果在 `bake/`）。

## 字体（`fonts/`）

思源宋体 Noto Serif SC，© Adobe，[SIL Open Font License 1.1](fonts/OFL.txt)，已裁成只含本馆用字并改名为 Gallery Serif。

大都会艺术博物馆与芝加哥艺术博物馆均未参与或认可本项目。
