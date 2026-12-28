# Changelog

## 0.1.14

- Skip the flat center when calculating refraction maps and reuse cached maps when adjusting optical settings.
- Avoid redundant filter updates on unchanged panels.
- Release filters and resize observers when popups close and limit the cache to 24 maps.

### 中文

- 生成折射图时跳过平坦的中心区域，调整光学参数时复用已有折射图。
- 面板没有变化时跳过重复的滤镜更新。
- 弹窗关闭后释放滤镜和尺寸监听器，缓存最多保留 24 张折射图。
