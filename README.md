# 位置隐私卫士

一款中文 Chrome Manifest V3 扩展，用于控制网站通过浏览器 Geolocation API 获取的位置。你可以按网站返回模糊位置、固定位置、真实位置，或直接拒绝定位请求。

![设置界面](store/assets/screenshot-settings-1280x800.png)

## 主要功能

- **模糊位置**：在真实坐标周围生成随机位置，并可调节保护半径。
- **固定位置**：通过离线地图选点或手动输入经纬度，向网站返回指定坐标。
- **真实位置**：允许当前网站使用浏览器提供的真实定位结果。
- **拒绝定位**：直接向网页返回权限拒绝错误，不请求设备真实位置。
- **站点规则**：为不同网站保存独立模式、保护半径和固定坐标。
- **本地处理**：设置、站点规则和随机偏移只保存在浏览器本地。

## 地图选点

固定位置模式提供离线世界地图，可缩放、平移和点击选点。地图资源随扩展一起打包，不请求在线地图服务。

## 隐私边界

本扩展只控制网页 JavaScript Geolocation API，不会修改以下信息：

- 出口 IP 地址或 VPN 节点
- 时区和系统语言
- WebRTC 暴露的信息
- 账号、Cookie 或网站已经掌握的数据

因此，网站仍可能根据 IP 地址估算国家或城市。若需要同时改变 IP 所在地，应另行使用可信的 VPN 或代理服务，并让扩展中的固定位置与出口 IP 大致一致。

扩展不会查询 IP 定位服务或在线地图瓦片，也不会把浏览历史、真实坐标或配置发送到外部服务器。

## 本地安装

需要 Chrome 120 或更高版本，以及 Node.js 18 或更高版本。

```powershell
npm install
npm run build
```

然后在 Chrome 中完成以下操作：

1. 打开 `chrome://extensions/`。
2. 开启右上角的“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择项目生成的 `dist` 目录。

修改源码后重新运行 `npm run build`，再到扩展管理页刷新扩展。

## 开发与发布

```powershell
npm test          # 运行自动化测试
npm run build     # 生成 dist
npm run check     # 测试并构建
npm run release   # 完整验证并生成商店上传包
```

`npm run release` 会在 `releases/` 目录生成 Chrome Web Store 上传 ZIP。商店文案、审核说明、隐私政策、支持页和宣传素材位于 [store](store/README.md)。

## 权限说明

- `storage`：在浏览器本地保存设置和站点规则。
- `http://*/*`、`https://*/*`：在网页加载前接管 Geolocation API，使规则对页面及其子框架生效。

扩展不申请标签页、浏览历史、Cookie、下载或远程代码权限。

## 许可证

本项目采用 [MIT License](LICENSE)。第三方组件、相关研究与许可信息见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
