# 选课配置（advisor-app）

2025 级智能制造工程（新工科大师班）极简选课与培养方案规划单页应用，支持 60 学分专业方案配平、离线全校课库检索、偏好权重求解与附件 1/3/4 原生 `.docx` 导出。

## 功能
- **模块化选课配置**：统一管理项目制训练（非暑期学期）、课程模块（校内课、皇冠核心课标定与国外高水平新建课）与毕业设计学分。
- **实时学分与规则校验**：自动汇总专业学分、严格实践学分占比（≥ 25% / 37.5 cr）及与智能制造常规方案重合度（≥ 90 cr）。
- **离线全校课库检索**：内置 Gzip 压缩课表与来源索引（`src/data/*.gz.bin`），浏览器本地按需解压检索。
- **原生文档导出**：纯前端生成纯黑白可编辑 `附件1`、`附件3`（含附录 A）、`附件4` 的 `.docx` 文档、整包 `.zip` 及 JSON 备份。
- **可选实时同步**：通过 `/api/state` 与 `/api/ws` 接入 Cloudflare Workers + Durable Objects / KV 云端同步。

## 模块结构
- `src/features/workspace/`：主工作台、课程检索弹窗、项目任务书弹窗、导出弹窗与设置页。
- `src/services/solver/`：60 学分方案求值、自动配平与偏好重排求解器。
- `src/services/export/`：附件 1/3/4 原生 `.docx` 与 `.zip` 打包器。
- `src/services/cloud/` & `src/store/`：本地持久化、Reducer 状态与云端实时同步引擎。
- `worker/`：Cloudflare Workers API 与 Durable Objects 同步服务。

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
本项目内置课程数据与规则并非官方来源，规划及校验结果可能存在误差，仅供参考；使用时请一定自行核对。
