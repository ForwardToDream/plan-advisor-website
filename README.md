# 选课配置（advisor-app）

极简选课与学分规划单页应用，支持 60 学分专业方案配平、离线全校课库检索、偏好权重求解与方案导出。

## 功能
- **模块化选课配置**：管理专业核心课、科研项目制、国外新建课、校内课与毕业设计学分。
- **实时学分与规则校验**：自动汇总总学分、核心课上限、个性化上限、实践学分比例及培养方案重合度。
- **离线全校课库检索**：内置 Gzip 压缩课表与来源索引（`src/data/*.gz.bin`），浏览器本地按需解压，无需后端即可检索。
- **偏好求解与导出**：支持按方向偏好重算方案与导出完整 JSON 配置。
- **可选实时同步**：通过 `/api/state` 与 `/api/ws` 接入 Cloudflare Workers + Durable Objects / KV 云端同步。

## 快速开始
```bash
npm install
npm run dev    # 启动本地开发服务器
npm test       # 运行单元测试与集成测试
npm run build  # TypeScript 检查与 Vite 生产构建
```

## 部署说明（可选）
- **纯静态部署**：构建产物 `dist/` 可直接部署至 GitHub Pages、Cloudflare Pages、Vercel 等静态托管平台。
- **启用云端同步（Cloudflare Workers）**：在项目根目录自行创建 `wrangler.jsonc` 配置 KV 命名空间、Durable Object 绑定及自定义路由后运行 `npm run deploy`。

## 免责声明
本项目内置课程数据与规则并非官方来源，规划及校验结果可能存在误差，仅供参考；选择使用即视为自行承担相应后果。
