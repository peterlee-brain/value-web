# Value Web

独立的交易研究前端，使用 React、TypeScript、Vite 和 Tailwind CSS 4。交易导航改编自 Tremor 的 Overview，个股页采用 Tremor Blocks 的 Page Shell 和 Card。证券搜索、弹窗、输入框、按钮来自原 KeepMark 项目的 shadcn/ui。研究曲线使用 Recharts，专业 K 线使用 KLineCharts。

组件来源及许可证见 [Tremor Page Shell](https://github.com/tremorlabs/tremor-blocks/blob/b319e8d3d3678a4f60f4802f7e85bc1abc52d598/src/content/components/page-shells/page-shell-01.tsx)、[Tremor Overview 导航](https://github.com/tremorlabs/template-overview/blob/ee80d622c3d92f25b5b714a91319fd930dbeae7e/src/components/ui/Navigation.tsx) 和 [licenses/](licenses/)。

## 本地运行

需要 Node.js 22.12 或更新版本及已启动的 svc_value 服务。

```sh
npm ci
npm run dev
```

默认地址为 http://127.0.0.1:3021/trade/a-share 。Vite 将 `/api/value` 转发至 `http://127.0.0.1:8042`。可以通过环境变量 `VALUE_API_BASE` 指向其他 svc_value 实例。

`npm run build` 执行 TypeScript 检查与生产构建。`npm run preview` 在 4021 端口预览构建产物，使用同一 API 代理。部署静态产物时，为 `/api/value` 配置等价的反向代理，并把前端路由回退到 `index.html`。

## 页面

| 路径 | 内容 |
| --- | --- |
| `/trade/a-share` | A 股个股研究。默认贵州茅台，通过 `?symbol=600519.XSHG` 指定证券 |
| `/trade/a-share/directory` | 沪深京股票目录与筛选 |
| `/trade/macro` | 宏观研究 |
| `/trade/crypto` | 加密资产研究 |
| `/trade/hk`、`/trade/us` | 原交易模块预留的港股和美股入口 |
# value-web
