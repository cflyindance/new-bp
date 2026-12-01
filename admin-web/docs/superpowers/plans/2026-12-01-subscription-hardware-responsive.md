# 服务与订阅及硬件资产中心自适应实施计划

**基线** 已核验的 origin/main a7b2821e。适用范围为 M 平台的四个可筛选列表及硬件总览、告警、设备详情。

- [ ] 实现 `renderFilterCapsule(name, label, options, value, attributes?)` 和 `bindFilterCapsules(form)`。复用原生下拉、现有 FormData 字段名及变更事件。服务列表提交前标记待查询，设备列表即时应用，单项清除派发原生 change。
- [ ] 在 `subscription-list-filters.ts` 接入胶囊并接收页级新增操作。更新 `subscription-service-ui.ts` 两个列表，移除内容最大宽度及表格像素最小宽度，将横向滚动限制在表格区域。
- [ ] 在 `enterprise-hardware-ui.ts` 的资产中心列表接入胶囊。保留设备筛选和导出数据来源，按可用宽度切换侧栏和类型选择。总览卡片自动排列，告警突出级别与对象，设备详情按信息用途分区。
- [ ] 同步两模块现有三份文档。通过 TypeScript 与已有查询、权限回归，外部浏览器核验四个宽度、胶囊选择与清除、查询与即时应用、导出、类型切换和链接可达。
