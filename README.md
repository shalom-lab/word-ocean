<div align="center">

![Word Ocean Logo](public/logo.svg)

# 🌊 词海 (Word Ocean)

**基于语义相似度的智能单词学习工具**

[![GitHub](https://img.shields.io/github/license/shalom-lab/word-ocean)](LICENSE)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live-brightgreen)](https://shalom-lab.github.io/word-ocean/)

通过 AI 语义分析和多种关联算法，帮助学习者更高效地记忆和联想单词。

[在线体验](https://shalom-lab.github.io/word-ocean/) • [功能特性](#功能特性) • [技术栈](#技术栈)

</div>

---

## ✨ 功能特性

### 🔗 三种智能关联

- **🔵 词根关联**：自动识别词根，将同源单词连接
- **🟡 语义相似**：基于阿里通义千问 (Qwen) 向量模型计算语义相似度，发现意义相近的单词
- **🟢 拼写相似**：通过编辑距离算法发现拼写相似的单词

### 📚 丰富的词库

支持 7 个不同级别的单词表：
- 初中词汇
- 高中词汇
- CET-4 词汇
- CET-6 词汇
- 考研词汇
- 托福词汇
- SAT 词汇

### 🔊 智能语音朗读

- 🎵 **自动播放**：选择单词时自动播放美音发音
- 🇬🇧 **英音美音**：支持英式英语和美式英语两种发音
- 📝 **短语朗读**：支持常用短语的语音播放
- 🎯 **一键切换**：点击小喇叭图标即可切换不同发音

### 🚀 现代化体验

- ⚡ **PWA 支持**：可安装到桌面，离线使用
- 💾 **智能缓存**：Service Worker 自动缓存，加载速度快
- 📱 **响应式设计**：完美支持桌面和移动设备
- 🎨 **优雅界面**：现代化的 UI 设计，操作流畅

## 🤖 语义分析技术

本项目的语义相似度计算使用了**阿里云通义千问 (Qwen) 向量模型**：

### 模型信息
- **模型名称**：通义千问 (Qwen) `text-embedding-v4`
- **向量维度**：1024 维
- **数据规模**：基于约 15,000 个单词的向量化数据
- **相似度算法**：余弦相似度 (Cosine Similarity)

### 预计算优化
- 每个单词预计算了 **TOP 50** 个最相似的单词
- 相似度结果存储在 `word_top_similar.json` 中（约 48MB）
- 构建时拆为 128 份，按当前单词读取对应分片。语义数据不可用时仍可查词、复习和使用其他关联。

### 关于限量使用
本项目使用了阿里云通义千问的**免费额度**进行向量化：
- 免费额度：1,000,000 tokens
- 实际使用：约 1,400,000 tokens（14,135 个单词）
- 成本：约 0.7 元人民币

语义关联使用预计算数据，浏览时无需 AI 密钥。仅主动生成助记、辨析、例句或练习会调用自选 AI 服务。

## 🛠️ 技术栈

- **前端框架**：React 18 + TypeScript
- **构建工具**：Vite
- **样式方案**：Tailwind CSS
- **AI 模型**：阿里通义千问 (Qwen) 向量模型
- **离线支持**：Service Worker + IndexedDB
- **部署**：GitHub Pages + GitHub Actions

## 📦 快速开始

### 前置要求

- Node.js 22
- npm

### 安装步骤

```bash
# 1. 克隆仓库
git clone https://github.com/shalom-lab/word-ocean.git
cd word-ocean

# 2. 安装锁定版本
npm ci

# 3. 生成语义分片并启动
npm run dev
```

访问 http://localhost:3000/word-ocean/ 查看应用。

## 学习与备份

- 探索页支持中英文搜索、随机选词、美音英音和短语朗读。切换词库后恢复上次打开的单词。
- 桌面端在右栏查看关联词，手机端在「关联词」标签查看。短语和词库中的整句表达都在「短语」中完整列出，点击即可朗读。
- 不需要登录或 AI 密钥。点星收藏，或在词条下方点「加入单词本」新建、勾选或取消分组。一个词可加入多个分组，跨词库共享。笔记自动保存。
- 配置 AI 或当前单词已有生成记录时才显示「AI」标签。顶部分享按钮只分享应用首页，配置仓库后还可从顶栏打开数据仓库。
- 首次收藏、加入分组、写笔记或生成 AI 内容的词会进入复习。标记陌生、模糊、认识、掌握后分别于 10 分钟、1 天、3 天、7 天后再练。连续掌握逐步延长至 30 天。复习页先回忆，显示释义后评分。
- 本机通过 IndexedDB 保存学习记录。生产版的 Service Worker 缓存应用、已打开的词库和已请求的语义分片。首次访问需要联网。浏览器清理站点数据会丢失未同步记录，建议在「我的」定期导出 JSON。导入按记录合并。
- 在支持安装的浏览器中，打开「我的」查看安装操作。复习到期会更新应用内待复习数量，回到前台会重新计算。应用不申请通知权限，不提供锁屏推送。关闭网页后不会继续运行后台队列。

## 可选配置

可在「我的」Settings 填写，也可事先写入 localStorage，启动会自动读。密钥仅保存在当前浏览器，使用明文存储，同源脚本可读取。仅在信任的设备和站点配置。不要把密钥放入笔记、仓库、前端环境变量或 Actions。

| 键 | 用途 |
| --- | --- |
| gh-ocean-repo | 一整个 owner/name，默认表单填入 shalom-lab/word-ocean |
| gh-ocean-token | 仅授权目标仓库的细粒度 GitHub Token，需要 Contents 读写权限 |
| openai-ocean-url | 支持浏览器跨域的 HTTPS OpenAI 兼容地址，含版本路径，例如 https://example.com/v1 |
| openai-ocean-model | 自选模型名 |
| openai-ocean-key | 该服务的 API Key |

### GitHub 同步

**本项目为公开仓库。启用后，笔记、收藏、分组、复习时间和 AI 内容都会进入公开的 Git 历史。** 断开或取消收藏不会删除旧提交。预先注入 repo 和 token 也会直接启动同步。请勿将隐私写入公开仓库。其他使用者请指定自己拥有写权限的已初始化仓库。更换仓库会合并本机已有数据。

1. 在 [GitHub 设置](https://github.com/settings/personal-access-tokens/new) 创建仅授权目标仓库的令牌。每台设备单独配置。无需向任何人发送令牌。
2. 在「我的 → GitHub 同步」保存并确认。应用通过 [GitHub Contents API](https://docs.github.com/en/rest/repos/contents) 读写 word-ocean-data 分支，缺少此分支时会尝试从默认分支创建。数据结构见 [分支说明](scripts/data-branch.md)。
3. 本地写入后以 3 秒为窗口合并操作。Worker 串行处理远端读写，只更新有变化的分片。使用文件 SHA 检查冲突，遇到并发写入后重新拉取合并。相同字段按设备时间和唯一标识取最新版本，设备时钟需准确。复习和 AI 历史逐条保留。
4. 断网或关闭时以本地记录为准。恢复联网、重新打开、页面回到前台及前台每 2 分钟自动对账。临时失败退避重试，权限异常暂停，请更新令牌并立即同步。右上角显示状态。这里仅同步学习数据，设备配置和上次浏览位置保留在本机。

### AI 助手

保存三个 AI 配置项后，在详情页点击生成。只将当前词、释义和相关词发送到指定服务的 /chat/completions，可产生费用。生成结果保存到原词并参加同步。清除配置后仍可查看历史。导出文件不含配置。

## CI 与发布

拉取请求和 master 推送会运行 ESLint、单元测试、TypeScript 检查、生产构建和 Chromium 交互测试。仅 master 通过后部署 GitHub Pages。数据分支推送不会触发此工作流。测试中的 GitHub 和模型接口均为模拟，无需真实令牌。

```bash
npm run lint
npm test
npm run build
npx playwright install chromium
node tests/browser.cjs
npm run preview
```

## 🙏 致谢

- **单词数据**：来自 [KyleBing/english-vocabulary](https://github.com/KyleBing/english-vocabulary) 仓库
- **AI 模型**：阿里云通义千问 (Qwen) 向量模型

## 📄 许可证

MIT License

---

<div align="center">

Made with ❤️ by [shalom-lab](https://github.com/shalom-lab)

[⭐ Star this repo](https://github.com/shalom-lab/word-ocean) if you find it helpful!

</div>
