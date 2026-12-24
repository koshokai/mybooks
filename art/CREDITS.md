# art/ 素材来源与许可

本目录的图片和模型由本机（PC-48G）用开源生成模型制作，属于 AI 生成内容，不是手绘。提示词里没有写任何现有作品、机体或画师的名字。后处理（裁切、缩放、无缝化、抠图、减面）用的是自写脚本和 Pillow / NumPy / SciPy / trimesh。

| 文件 | 生成模型 | 版本（Hugging Face 提交号） | 许可 | 链接 |
|---|---|---|---|---|
| `story/story2_dark_ship.*` | Z-Image-Turbo | f332072 | Apache-2.0 | https://huggingface.co/Tongyi-MAI/Z-Image-Turbo |
| `sky/sky_cyan*.webp` | Z-Image-Turbo | f332072 | Apache-2.0 | 同上 |
| `mesh/mech_white_ref.png` | Z-Image-Turbo | f332072 | Apache-2.0 | 同上 |
| `cast/zhi_b.webp` | Animagine XL 4.0 | 2b7c1b3 | CreativeML Open RAIL++-M | https://huggingface.co/cagliostrolab/animagine-xl-4.0 |
| `mesh/mech_white_test.glb` | TripoSG（代码 a2fce33） | 2c1c516 | MIT（自带图像编码器 DINOv2 为 Apache-2.0） | https://huggingface.co/VAST-AI/TripoSG ，https://github.com/VAST-AI-Research/TripoSG |

许可信息取自各模型页面 2026-12-24 的标注。Open RAIL++-M 允许商用，但附带使用限制条款（不得用于违法、伤害他人等用途），再分发模型时须带上同样的条款；生成的图片不受再分发条款约束。

## TripoSG 的用法说明
- 没有使用它演示脚本里的抠图模型 `briaai/RMBG-1.4`（非商用许可），输入的是自己抠好的透明底图。
- 没有启用可选的 FlashVDM 解码器（腾讯社区许可，有地区限制）及其依赖 `diso`（CC BY-NC）。

## 评估后跳过、没有下载的模型
| 模型 | 跳过原因 |
|---|---|
| TRELLIS、TRELLIS.2（微软） | 权重为 MIT，但运行依赖 nvdiffrast，其许可是 Nvidia Source Code License，不是通用的商用许可；TRELLIS 另依赖源自非商用许可项目的渲染器 |
| Hunyuan3D-2 / 2.1（腾讯） | Tencent Hunyuan Community License，有地区限制 |
| Stable Fast 3D（Stability AI） | Stability AI Community License，有营收门槛，且需登录申请 |
| FLUX.1-dev | 非商用许可 |
| RMBG-1.4 / 2.0（BRIA） | 非商用许可 |

## 提示词
见 `README.md`。
