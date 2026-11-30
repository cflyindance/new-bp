# 员工商户生效权限与逐级返回验证

2026-11-30 · EMPLOYEE-MERCHANT-PREVIEW-20261130-01 · 功能分支 `codex/employee-merchant-preview-data-20261130`，基线 main@dc44a5c7。提交及合并状态以 Git 记录为准。

## 根因与修复范围

直接进入权限工作台时，默认品牌门店的菜单样例未初始化；相同初始化仅由商户管理页面触发。回归测试实际读到 `brandStoreDemoFresh=true`、门店能力记录 0、订单服务专员可见页面 0。修复在商户权限目录入口调用已有幂等初始化，不改默认工厂、保存快照、角色权限计算或菜单上限。

外部 Chrome 随后发现菜单树已可见但详情标为不可见。原因是通用编辑器读取内部 page-mode 控制，而菜单上限中不包含该编辑器控制键。员工生效预览详情改为直接展示已计算的菜单可见值，限定 `effectiveOnly && staff`，其他角色/商家编辑器模式不变。

生效页只保留标题左侧返回，回同一员工管理授权；配置页左侧返回员工列表。模式切换仍由原工作台管理，保留两维草稿、当前维度与保存基线；直接打开预览也可确定性返回，不调用浏览器历史。

## 实施与回退计划

1. 实际复现，确认数据初始化缺口，先记录 RED 回归。
2. 在权限目录准备默认数据，保持已有空菜单、角色绑定和额外范围；不重置浏览器存储。
3. 收敛预览页返回到左侧入口，并修正本页的菜单可见状态展示。
4. 验证正常菜单、独立门店上限、额外范围无角色、停用、草稿保留和逐级返回。
5. 同步三份 V1.28 文档及本记录。回退仅需回退本任务源文件，不回滚任何用户授权记录。

## 测试证据

- RED：真实默认快照在直接读取下，门店能力 0，visible pages 0；断言“direct employee preview must initialize the same default merchant menus as merchant management”失败。
- GREEN：`node scripts/verify-employee-merchant-preview.mjs`，门店能力 10，订单服务专员在上海店可见页面 4。另覆盖额外范围无角色、停用、未分配、初始化幂等、已有品牌和门店空菜单不恢复，以及预览页已生效可见状态。
- 类型检查：`node node_modules/typescript/bin/tsc --noEmit`。
- 域回归：verify-employee-access、verify-provider-merchant-scopes、verify-provider-access（16项）、verify-m-platform-permissions；共享展示回归 verify-permission-staff-effective、verify-brand-menu-access。
- 未修改依赖、打包入口、动态加载和嵌入子项目，未运行全量构建。

## 外部 Chrome 验收

实际服务来自本功能 worktree `/admin-web`，端口 5591，Vite 进程 46744。旧功能 5589用于修复前复现，未将其冒充主线。当前目录是独立功能分支，远端 main 已成功获取但与本地主线分叉，未自动整合其他任务。

| 场景 | 结果 |
| --- | --- |
| 直达 ent003/roles/preview?surface=merchant | 上海店展示订单列表、折扣、附加费与服务费、设置；详情标可见 |
| 广州天河店 | 独立菜单上限只展示订单列表 |
| 额外茶语一家 | 无适用角色，显示当前对象暂无角色功能授权 |
| ent001 管理员 | 显示品牌门店候选及菜单树 |
| 停用账号 | 显示账号已停用，商户访问权限不生效 |
| 生效页左侧返回 | 回同一员工的管理授权，商户访问维度保持 |
| 管理授权左侧返回 | 回员工列表；有草稿时统一离开确认 |
| 商户草稿往返 | 临时移除额外对象但不保存；生效页仍读取已保存对象；返回后草稿仍在。最后放弃并离开，已保存配置未变 |
| 直接预览链接及平台管理维度 | 返回目标正确，右上角没有重复返回管理授权按钮 |

![商户生效权限](images/employee-merchant-preview-20261130/merchant-effective.jpg)
![返回管理授权](images/employee-merchant-preview-20261130/config-return.jpg)
![往返保留草稿](images/employee-merchant-preview-20261130/config-draft-retained.jpg)
![额外商户无角色](images/employee-merchant-preview-20261130/extra-only.jpg)
![停用账号](images/employee-merchant-preview-20261130/disabled.jpg)

## 验证边界

这是本地默认业务数据与浏览器交互验证，不是生产权限或真实后端验收。本任务未保存权限变更；未重跑已有角色保存并发、网络失败、所有历史菜单和全部深色/窄屏场景。菜单映射和真实商户访问运行时保持原逻辑。
