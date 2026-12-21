# GitHub 跟踪器

本项目使用 GitHub Issues 管理需求、缺陷和开发票据。仓库为 `Coshining/Project-TEN`，所有票据操作使用 `gh` CLI，并在创建、编辑或关闭前核对目标仓库。

## 约定

- 创建票据：`gh issue create --repo Coshining/Project-TEN --title "..." --body "..."`
- 查阅票据：`gh issue view <编号> --repo Coshining/Project-TEN --json number,title,body,labels,comments`
- 查重：创建前同时检查开放和已关闭 Issues 的标题与正文，不因相似词不同而重复发布。
- 标签：使用项目实际存在的 triage 标签；新标签只补缺，不覆盖或替换已有标签。
- 依赖：每张票据都明确写出阻塞关系。本轮五张票据均为 `None (can start immediately)`，不设置相互依赖。
- 交付：已完整描述、可由代理接手的票据添加 `ready-for-agent`。
- 状态：票据发布后保持开放。只有完成验收并由维护者确认后才关闭。

## 票据正文

每张票据使用以下结构，并用中文书写：

```markdown
## What to build

从玩家或维护者角度描述可验证的完整行为。

## Acceptance criteria

- [ ] 可勾选的验收条件
- [ ] 可勾选的验收条件

## Blocked by

None (can start immediately)
```

票据必须注明真机与网络相关内容属于范围外或待验收边界，不能把未完成的真机、弱网或断网验证写成已通过。不要在票据中承诺尚未核实的微信平台能力、云端状态或审核结果。

## 请求面

外部 Pull Request 不作为 triage 请求面。GitHub Issues 是本项目唯一的开发票据入口。
