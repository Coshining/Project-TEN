# ten-dev 云端请求优化方案

**状态**：讨论方案，尚未进入实现。

**范围**：只针对 `ten-dev` 的云函数代码、客户端调用链和测试环境配置。生产函数 `ten` 暂不处理，待 `ten-dev` 验证通过后再决定是否部署。

**边界**：本文不是上线验收记录。优化后的行为需通过本地类型检查、云函数构建、CLI 实调和微信开发者工具真机联调后再更新正式规格。

## 1. 背景与实测

### 1.1 当前配置

| 项目 | 当前值 |
| --- | --- |
| 函数 | `ten-dev` |
| 运行环境 | Nodejs20.19 |
| 内存 | 256MB |
| CPU | 0.2 |
| 超时 | 3 秒 |
| 依赖安装 | 云端安装 |
| 预置并发 | 无 |
| 代码包 | 约 4.73MB |

冷启动实测约 424ms，其中 `InitFunction` 约 414ms。

### 1.2 代表性接口耗时

以下耗时是云函数返回的 `Duration`，不是 CLI 总耗时。测试使用临时 `ten-bench` 函数复用当前代码，并以固定 `OPENID` 模拟微信身份。

| 接口 | 实测耗时 |
| --- | --- |
| `daily` | 429-584ms |
| `ranking` | 502-515ms |
| `load` | 388-456ms |
| `history` | 346-418ms |
| `profile` | 359-386ms |
| `lookup` | 396-411ms |
| `decorate` | 412-449ms |
| `victoryBoard` | 600-854ms |
| `reward` base | 726ms |
| `profile` 带 `runId` | 593ms |
| `create` arena | 694ms |
| `save` 通关局 | 1153ms |

### 1.3 延迟结论

当前 2 秒左右的玩家体感主要来自三层叠加：

1. `ten-dev` 冷启动约 400ms；
2. 每个请求先执行限流事务和过期扫描，业务本身再开事务，多个事务串行；
3. 客户端把多个强相关动作拆成连续 `callFunction`，例如 `load -> save`、`save -> reward -> profile`、`save -> create`。

因此优先优化事务数量和客户端连续调用，而不是先拆函数或改数据库模型。

## 2. 当前调用链

### 2.1 云函数入口

`main` 当前流程为：

1. 校验请求结构；
2. 读取微信 `OPENID`；
3. 执行 `atomic(owner, limitUsage)`；
4. 执行 `sweepExpired()`；
5. 按 action 进入 `handleRewards` 或 `perform`。

对应代码见 [cloud/index.ts](../cloud/index.ts) 和 [cloud/core/store.ts](../cloud/core/store.ts)。

### 2.2 事务热点

- `atomic()` 每次都会创建新的数据库事务和 `Store`。
- `limitUsage()` 每次请求读写一次 quota 文档。
- `sweepExpired()` 在冷启动后的第一个请求中会查询 `purgeAt`，并可能再跑一个清理事务。
- `load`、`history`、`lookup`、`profile` 等只读或轻读接口也经过事务包装。

对应代码：

- [cloud/index.ts:59](../cloud/index.ts:59)
- [cloud/core/store.ts:124](../cloud/core/store.ts:124)
- [cloud/core/store.ts:148](../cloud/core/store.ts:148)
- [cloud/core/store.ts:153](../cloud/core/store.ts:153)

### 2.3 客户端连续调用

以下链路会放大单次操作延迟：

| 场景 | 当前调用链 |
| --- | --- |
| 首次云存档 | `load` 后 `save` |
| 普通结算 | `save`、`reward`、`profile` 串行 |
| 好友约战创建 | `sync.push` 后 `create` |
| 公开擂台补发或挑战 | 先 `save`，再 `victoryPublish` 或 `victoryFight` |
| 进入狂欢 | `profile` 后再次 `profile` |

对应代码：

- [src/online/platform/sync.ts:14](../src/online/platform/sync.ts:14)
- [src/village/index.ts:82](../src/village/index.ts:82)
- [src/online/screens/lobby.ts:185](../src/online/screens/lobby.ts:185)
- [src/online/victory/screen.ts:51](../src/online/victory/screen.ts:51)
- [src/ads/index.ts:99](../src/ads/index.ts:99)

## 3. 优化原则

1. 不牺牲现有一致性约束，不把竞技结算或奖励拆成弱一致流程。
2. 优先减少事务和 `callFunction` 次数，再考虑缓存和配置调优。
3. 只改 `ten-dev` 可达代码，不在未验证前调整生产函数。
4. 每个改动单独小步提交，并保留现有冲突、幂等和错误语义。

## 4. 全局优化项

### 4.1 合并限流与业务事务

**目标**：让每个请求少一次事务和一次 quota 读写。

**方案**：增加一个统一事务入口，在同一个事务内先执行 `limitUsage`，再执行 action 对应的 `dispatch`。对奖励、每日提交和擂台写操作同样适用。

**要求**：

- 限流失败时仍返回 `LIMIT`，不执行业务写入；
- 只读接口避免为了限流专门开事务；
- 保留当前 80 次/分钟、1500 次/天的阈值。

### 4.2 将过期清理移出请求热路径

**目标**：避免冷启动后的首个请求承担清理扫描。

**方案**：

- 从 `main` 中移除 `sweepExpired()`；
- 使用独立定时云函数或后台任务清理过期文档；
- 短期可保留“低流量时请求触发”，但必须设置更长间隔并避免每次请求都进入判断。

### 4.3 只读接口直接读取

**目标**：减少无写入场景下的事务开销。

**适用接口**：`load`、`history`、`lookup`、`profile` 无 `runId`、`victoryBoard` 的部分读取。

**要求**：

- 读到的数据仍按现有 `Store.read` 的文档 ID 规则解析；
- 若读取后需写入，再进入事务；
- 对 `lookup` 的短码二次读取可以保持顺序，但要避免整体套事务。

### 4.4 减少客户端连续调用

**目标**：把多个强相关动作合并为一个云函数请求。

**候选接口**：

- 新增或扩展 `save`，允许服务端在同一请求内解析 revision，避免客户端先 `load`；
- 新增结算接口，在服务端完成 `save + reward + profile`；
- `create` 服务端直接保存并校验普通结算，再创建挑战；
- `victoryPublish`、`victoryFight` 服务端接受本局 `game` 后直接完成保存校验；
- `profile` 的 `enterParty` 一次返回资格检查和 `partyEntry`。

### 4.5 每日配置确定性生成

**目标**：减少 `config` 文档读写。

**方案**：`daily` 的 seed 已由 `version + date` 确定性生成，可在 `daily`、`enroll`、`ranking` 中直接计算，不依赖 `config` 文档。仍保留日期和版本校验。

对应代码：

- [cloud/daily.ts:17](../cloud/daily.ts:17)
- [cloud/daily.ts:129](../cloud/daily.ts:129)

## 5. 接口级优化点

| 接口 | 当前问题 | 优化建议 | 优先级 |
| --- | --- | --- | --- |
| `save` | 客户端常先 `load` 再 `save`；服务端通关局还会触发榜单发布 | 合并 revision 解析；考虑合并普通结算入口 | P0 |
| `load` | 只读操作仍套事务 | 改直接读 | P0 |
| `daily` | 确定性配置仍读写 `config` 文档 | 直接计算配置 | P0 |
| `enroll` | 依赖 `daily` 的配置文档读写 | 直接计算配置，合并限流事务 | P0 |
| `ranking` | 读配置走事务，后续还有榜单查询和旧阵容回补 | 配置直接计算，读取路径去事务 | P1 |
| `create` | 客户端先保存再创建 | 服务端一次保存校验并创建 | P0 |
| `lookup` | 短码需顺序读 `code`、`challenge` | 去事务，必要时缓存短码映射 | P1 |
| `start` | 整体逻辑简单 | 合并限流事务 | P0 |
| `submitDuel` | 单事务内读写较多 | 保持一致性，暂不拆散；监控耗时 | P1 |
| `history` | 只读操作仍套事务 | 改直接读 | P0 |
| `replay` | 普通回放失败后再读 victory replay | 去事务，必要时并行读取 | P1 |
| `reward` | `loadOrdinary` 和奖励事务分离 | 合并为一次奖励事务 | P0 |
| `profile` | 带 `runId` 时先校验普通存档再读奖励数据 | 合并为一次事务 | P0 |
| `decorate` | 限流与村庄写入分两次事务 | 合并事务 | P0 |
| `victoryBoard` | 读取 profile、own 和榜单时多次事务 | 合并读取事务，榜单查询保持并行 | P1 |
| `victoryPublish` | 客户端先保存；服务端 mutation 与 board 读取分离 | 合并保存校验、mutation 和读取 | P0 |
| `victoryFriend` | mutation 后重新读完整 board | 合并事务 | P0 |
| `victoryName` | 同 `victoryFriend` | 合并事务 | P0 |
| `victoryBonus` | mutation 和 board 读取分离 | 合并事务 | P1 |
| `victoryFight` | 客户端先保存；服务端单事务本身较重 | 服务端合并保存校验；保留单事务一致性 | P0 |
| `victoryWechat` | 外部 `getOpenData` 是主要外部延迟 | 当前已分批，暂不做结构改动 | P2 |
| `submitDaily` | 提交事务后再执行整套 `ranking` | 减少重复榜单重算，或让客户端异步刷新榜单 | P0 |

## 6. 实施顺序

### P0

1. 增加统一事务入口，合并限流和业务事务。
2. 将 `sweepExpired` 移出 `main` 请求路径。
3. `load`、`history`、`lookup` 等只读接口改直接读。
4. 合并客户端高频连续调用，优先处理普通结算和首次云存档。
5. 合并奖励相关事务。

### P1

6. 每日配置改为确定性生成。
7. 合并擂台 mutation 和 board 读取。
8. 为 `submitDuel`、`submitDaily`、`victoryFight` 增加耗时日志。
9. 调整 `ten-dev` 函数配置，验证内存、CPU 和超时对尾部耗时的影响。

### P2

10. 观察 `victoryWechat` 的 `getOpenData` 和好友批量查询。
11. 若单函数包体积继续增大，再评估按 `daily`、`victory`、`rewards` 等域拆函数。

## 7. 验证标准

1. `.\scripts\cloud.ps1 check` 通过。
2. `.\scripts\cloud.ps1 dev` 构建通过。
3. 用临时身份函数或微信开发者工具重新采样，目标如下：
   - `load`、`history`、`lookup` 常见情况低于 250ms；
   - `daily`、`ranking`、`profile` 低于 400ms；
   - `save` 通关局低于 800ms；
   - 冷启动后首个请求低于 1 秒。
4. 现有错误码、冲突检查、幂等语义不回归。
5. 在微信开发者工具中完成普通结算、每日提交、好友约战、公开擂台和奖励到账的实调。

## 8. 不在本轮范围

- 不处理生产函数 `ten` 的部署或配置。
- 不拆分微信同玩好友能力或改变开放数据授权逻辑。
- 不改变竞技结算和奖励的一致性边界。
- 不把本地模拟结果当作真机验收证据。
