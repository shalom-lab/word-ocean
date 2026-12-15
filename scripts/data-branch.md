# 词海学习数据

本分支由词海在浏览器中通过 GitHub Contents API 更新。此仓库公开，提交历史中的笔记、复习和 AI 内容也会公开。请勿记录密码、密钥或其他隐私信息。

- 应用代码和 Pages 工作流在 master。此分支不触发网站部署。
- learning/0.json 到 learning/f.json 按需创建。词条以去首尾空白、小写后的英文为索引，同一单词跨词库共用。
- 文件格式为 word-ocean/1。每行记录有 word、mean、source、kind、at、uid、value。时间使用 Unix 毫秒，source 按应用内词库顺序从 0 开始。
- star、note 和每个 book（name）取较新的版本。取消收藏、退出分组、清空笔记也会保存，防止旧设备恢复已移除的内容。
- ai 和 review 按 uid 保留每次记录。review.due 表示下次复习时间。
- 请使用应用中的 JSON 导入导出功能备份。直接删除分片后，仍保有本地副本的设备可能再次上传。
