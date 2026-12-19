# Agent-OS

把飞书变成 AI 编程 CLI 的指挥台
一个话题 = 一个任务；bot 之间可互相 @ 协作；cron 定时巡检。

## 运行

pnpm dev (tsx watch) / pnpm start / pnpm build

## 质量检查

pnpm check / pnpm check:fix / pnpm typecheck
pre-commit 会通过 lint-staged 对暂存文件执行 biome check --write

## 约定

- ESM only, Node 22+, pnpm
- 凭证只放 .env（已.gitignore），绝不硬编码、绝不提交

## 错题本

- commit 代码时，遇到拼写错误时可以直接修改跟随 commit，遇到代码有缺陷可以先跟用户确认，由用户决定是否修改以后再 commit
- 纯格式化交给 Biome/lint-staged，不要手工改：不通过大模型调整缩进、引号、分号、换行、尾随逗号，不为局部好看重排无关代码。只改逻辑必需的最小范围；需要格式化时运行项目工具，并避免把格式 diff 混进逻辑改动。
