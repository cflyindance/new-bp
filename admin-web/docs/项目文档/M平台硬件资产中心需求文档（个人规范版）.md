# M平台硬件资产中心需求文档（个人规范版）

版本：V1.2，日期：2026-12-01，变更编号：MB-LIST-RESPONSIVE-20261201-01。

配套：[产品权威 V1.2](M平台-企业级硬件资产中心设计方案.md) · [研发交付 V1.2](M平台硬件资产中心业务规格说明书（研发交付版）.md) · [个人规范 V1.2](M平台硬件资产中心需求文档（个人规范版）.md)。

共同业务基线：M 平台资产查询、设备归属和告警数据口径。列表、总览、告警和详情采用自适应布局。其他草案条目保留原状态。

## 全量设备与设备类型

![全量设备](../verification/subscription-hardware-responsive-20261201/devices.png)

![设备筛选已选](../verification/subscription-hardware-responsive-20261201/devices-active.png)

![按设备类型浏览](../verification/subscription-hardware-responsive-20261201/types.png)

![768px 窗口设备类型选择](../verification/subscription-hardware-responsive-20261201/types-narrow.png)

图注：M 平台功能预览，端口 61501。[验收记录](../verification/subscription-hardware-responsive-20261201/README.md)

在全量设备，选择设备类型、入驻品牌（门店归属）、门店品牌、区域、门店和连接状态中的任一胶囊，即时更新列表。点击 × 清除单项。重置恢复全部条件；按类型视图保留当前类型。导出 CSV 取当前筛选结果。

按类型浏览时，列表空间不足会在顶部显示设备类型下拉，切换进入对应类型地址。查询区随宽度换行，表格独立横向滚动。

## 总览、告警和设备详情

![硬件总览](../verification/subscription-hardware-responsive-20261201/overview.png)

![告警列表](../verification/subscription-hardware-responsive-20261201/alerts.png)

![设备详情](../verification/subscription-hardware-responsive-20261201/detail.png)

总览卡片随内容宽度换行。告警突出级别、对象、门店和时间，点击「查看设备」进入对应设备详情。详情将设备识别信息、归属与状态、版本与许可证分别展示。

## 全量设备默认筛选修复

![全量设备默认全部门店](images/m-platform-hardware/default-all-devices.png)

图注：功能分支 codex/hardware-default-devices-20261022，基线 main@5b99d69e，5193 实际页面。

入口：硬件资产中心 → 全量设备；设备类型视图复用同一筛选栏。

| 字段或操作 | 逻辑说明 |
| --- | --- |
| 门店筛选 | 首项为“全部门店”，值为空字符串；默认不限制门店，转为 filter.storeId=undefined。具体门店仍使用原门店 ID；不改变授权范围 |
| 切换门店 | change 后重新查询和展示对应设备；无匹配记录仍显示“暂无匹配设备” |
| 返回全部门店 | 清除门店条件，保留其他筛选条件；设备类型视图保留当前设备类型 |
| 数据与异常 | 不清空、重置或重建已有存储。仅修复此前缺少空选项而隐式选中第一家门店的问题；不新增设备或权限 |

验证记录：修复前默认 M00000003、缺少全部选项，列表为空（RED）；修复后默认空值（GREEN），19 台设备，M00000001 为 8 台，恢复全部为 19 台。行数不含表头。构建跳过：未涉及构建边界；CI 未验证。按用户授权提交、合并 main 并推送；实际提交号与远端状态以 Git 交付核验为准。
