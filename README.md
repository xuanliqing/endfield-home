# 终末地 · 枢纽主页

一款以《明日方舟：终末地》为主题的非官方 Chrome 新标签页扩展。打开新标签页就能看时间、天气和动态壁纸，按 `Esc` 切到地图，查看收藏、待办、便签和稍后阅读。

![壁纸页，武陵山水背景下的时钟、天气和搜索框](docs/screenshots/wallpaper.jpg)

![地图页，上海外滩的立体建筑和两侧的常用工具与网站](docs/screenshots/map.jpg)

## 安装

1. [下载 v1.1.0 扩展包](https://github.com/xuanliqing/endfield-home/releases/download/v1.1.0/endfield-home-v1.1.0.zip)，解压到一个固定文件夹。
2. 打开 `chrome://extensions/`，开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择解压后包含 `manifest.json` 的文件夹。

从旧版升级时，把新版文件解压到原扩展目录，覆盖同名文件，再到 `chrome://extensions/` 点击扩展卡片上的「重新加载」。

想自己打包，可以[下载源码](https://github.com/xuanliqing/endfield-home/archive/refs/heads/main.zip)并解压。安装 [Node.js](https://nodejs.org/) 后，在源码根目录运行 `npm run build`，再加载 `build/extension` 文件夹。

## 使用

- 按 `←` / `→` 切换壁纸，按 `/` 搜索。点击搜索引擎名称可切换 Google 和 Bing。
- 右键编辑常用网站。在「工作区」把网站分组，一次打开整组。
- 地图下方显示当前待办，点击即可完成。点「开始专注」启动计时。
- 默认每次打开新标签页时定位一次。点击地图上的位置名称，可关闭自动定位或手动选城市。
