# 小红书双封面生成 Skill

从主题、文章或 Markdown 文档生成两版 1080×1440 小红书 PNG 封面。两版使用不同构图，并通过确定性脚本检查尺寸、文件完整性和版式差异。

## 安装到 Codex

```bash
npx skills add https://github.com/Stupides9169/create-xiaohongshu-covers-skill --skill create-xiaohongshu-covers -g -a codex -y
```

安装后重新打开 Codex 任务或重启 Codex，让它重新扫描用户级 Skill。

## 运行要求

- Node.js
- Google Chrome 或 Chromium
- 当前运行时可用的本地图像查看能力，用于最终目视检查

本仓库包含渲染脚本、验证脚本、固定视觉模板和 TranFu 品牌资源。没有可用图像生成或素材获取工具时，Skill 会降级为文字主导设计。

## 使用示例

```text
使用 $create-xiaohongshu-covers，根据这篇文章生成两版小红书封面，输出到 ./xhs-cover-output。
```

## 许可证

[MIT](LICENSE)
