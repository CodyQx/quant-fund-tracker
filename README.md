# 量化基金助手 (Quant Fund Tracker)

个人基金持仓可视化、监测与预测系统。适用于支付宝蚂蚁财富购买的基金，手动录入持仓，自动获取天天基金实时净值数据。

## 功能特性

- 📊 **投资看板** — 总投资额、当前市值、盈亏统计一目了然
- 📋 **持仓管理** — 手动录入/编辑/删除基金持仓，自动计算份额和盈亏
- 🔍 **基金搜索** — 搜索基金代码或名称，查看实时净值和估值
- 📈 **历史净值图表** — 交互式净值走势图，支持SMA叠加
- 🔮 **趋势预测** — 三种模型：移动平均线、线性回归、蒙特卡洛模拟
- 📱 **响应式设计** — 桌面/平板/手机完美适配
- 💚 **美观界面** — 现代化UI设计，绿涨红跌配色

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React + Vite + TailwindCSS + Recharts |
| 后端 | Python FastAPI + SQLAlchemy |
| 数据库 | SQLite |
| 数据源 | 天天基金 (fundgz.1234567.com.cn / api.fund.eastmoney.com) |

## 快速启动

### 1. 启动后端

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

后端运行在 http://127.0.0.1:8000
API文档自动生成在 http://127.0.0.1:8000/docs

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

前端运行在 http://localhost:5173

### 3. 使用

1. 打开浏览器访问 http://localhost:5173
2. 点击「添加持仓」，搜索基金代码（如 110020 易方达沪深300ETF联接A）
3. 填入买入日期、买入净值、买入金额
4. 确认添加，即可在投资看板查看盈亏

## 项目结构

```
quant/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI 入口 + CORS
│   │   ├── config.py            # 环境配置
│   │   ├── database.py          # SQLAlchemy 引擎 & Session
│   │   ├── models/              # ORM 模型 (fund, holding, nav_history)
│   │   ├── schemas/             # Pydantic 请求/响应模型
│   │   ├── routers/             # API 路由 (portfolio, holdings, funds, predictions)
│   │   └── services/            # 业务逻辑 (eastmoney API, 盈亏计算, 预测模型)
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.jsx              # 路由配置
│       ├── api/client.js        # Axios 实例
│       ├── components/          # UI 组件
│       │   ├── layout/          # 布局 (侧边栏, 移动导航)
│       │   ├── dashboard/       # 看板 (统计卡片, 图表)
│       │   ├── holdings/        # 持仓 (表格, 编辑, 删除)
│       │   ├── fund/            # 基金 (头部, 搜索, 图表, 预测)
│       │   └── common/          # 通用 (骨架屏, 错误, 空状态)
│       ├── pages/               # 5个页面
│       ├── hooks/               # 自定义 hooks
│       └── utils/               # 工具函数
└── README.md
```

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/health | 健康检查 |
| GET | /api/portfolio | 投资组合概览 |
| GET | /api/holdings | 持仓列表 |
| POST | /api/holdings | 添加持仓 |
| PUT | /api/holdings/:id | 更新持仓 |
| DELETE | /api/holdings/:id | 删除持仓 |
| GET | /api/funds/search?keyword= | 基金搜索 |
| GET | /api/funds/:code | 基金详情（含实时估值） |
| GET | /api/funds/:code/history | 历史净值 |
| GET | /api/funds/:code/prediction | 预测数据 |

## 预测模型

- **SMA 移动平均线** — 计算 5/10/20/60 日简单移动平均
- **线性回归** — 基于历史数据拟合趋势线，含置信带和 R² 评估
- **蒙特卡洛模拟** — 基于历史波动率生成 1000 条随机路径，输出分位数分布

> ⚠️ 预测结果仅供参考，不构成投资建议

## 免责声明

本工具仅用于个人投资参考，所有预测模型基于历史数据统计分析，不保证未来收益。投资有风险，决策需谨慎。
