# 分类管理 M/B UI 实施计划

基线：GitHub main d550b8f7f78a30f971d7a430bee4db5e3a032dc3；用户指定远端 main，不整合分叉的本地 main。
分支：codex/classification-mb-ui-20261130。
规范：mb-admin-ui-guidelines、mb-product-picker-ui、mb-change-confirm-ui。

- [x] 读取规范并实际检查干净 main 分类列表，关闭基线服务后建立独立功能分支。
- [x] 复用 mb-standard-list 及公共商品选择器；列表工具栏、筛选、表格、设置使用统一语义 Token。
- [x] 基本资料与菜单浮层统一左上关闭、右上确认；商品搜索及切换保值；设置入口与数据模型不变。
- [x] 增加本次浮层编辑关闭保护、焦点约束、底层隔离与触发点恢复；保留图片选择公共组件。
- [x] 同步唯一三份文档 V1.1 / CLASSIFICATION-20261130-01，逐操作截图与缺口清单。
- [x] 类型检查、原有分类草稿回归、浮层/计数专项回归、生产构建及宽窄屏实际浏览器检查。
- [x] 交付已核验功能预览和 Git 状态；不提交、不合并、不推送。
