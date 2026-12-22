# 画廊 · 作品来源

- **内置馆藏（119 幅，`img/`）**：大都会艺术博物馆（The Metropolitan Museum of Art, New York）[开放获取](https://www.metmuseum.org/about-the-met/policies-and-documents/open-access)作品图像，**CC0 1.0**。原图取自该馆的 [Google Cloud 公共数据集](https://console.cloud.google.com/marketplace/details/the-metropolitan-museum-of-art/the-met-public-domain-art-works)，文件名就是馆藏编号，对应原页 `https://www.metmuseum.org/art/collection/search/编号`。本项目只做了裁边与缩放（`tools/prepare.py`），没有改动画面颜色。
- **联网时加挂的作品**：芝加哥艺术博物馆（The Art Institute of Chicago）[开放接口](https://api.artic.edu/docs/)里标为公有领域的作品，直接从该馆加载，不存放在本仓库。
- **中文标题与作品解读**：本项目撰写。日期、材质依大都会艺术博物馆的著录；有争议的归属写作“传”。

大都会艺术博物馆与芝加哥艺术博物馆均未参与或认可本项目。
