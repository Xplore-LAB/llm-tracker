# 科研会议与期刊数据维护

`conferences.json` 为现有科研会议时间轴的可读数据源，包含会议系列、节点、待公布条目、期刊投稿信息及分级口径。

修改后执行 `python3 tools/build_research_data.py`，生成根目录编码数据，并更新 `research/index.html` 内的期刊补充。期刊通过科研页面中与“会议时间轴”并列的“期刊投稿”按钮展示（`?view=journal`），不新增独立页面。

2026-10-10 核对 CVPR、IJCAI、ICSE、AAAI、ICLR 与 KDD 第一轮节点；其余保留原核验日期。期刊 `checkedAt: null` 表示官方入口已收录、细则待复核。CCF 分级和领域高水平定位分开表达。

期刊视图支持卡片 / 列表切换，共用关键词、领域、CCF、IF 年份、数值区间及指标状态筛选。IF 升降序均将待核验条目置后，数值区间不纳入待核验条目。

`impactFactor` 保存两年 JIF 的 `value`、统计年 `year`、官方来源 `source` 和核验日 `checkedAt`；未核实用 `null`，不得填 0 或将 CiteScore / 五年 IF 混入。2026-10-10 核验 IJCV、Nature Machine Intelligence 的 2025 指标，以及 ACM 2025 年公告中 TOIS、TOSEM 的 2024 指标。其他条目待核验。生成器为脚本和样式加入内容版本，避免客户端复用旧缓存。

会议视图支持时间轴 / 节点列表切换，复用原领域、准备阶段、关键词筛选，并增加会议等级、节点类型、日期区间和时间状态。区间按节点起止日期重叠匹配，状态使用原页面 `dleft` 日期口径；列表按日期、等级或名称排序，时间轴保持日期顺序。未公布日期的观望区保留原展示口径，不参与已公布节点列表排序。

2026-10-11 按 Agent、LLM、工业控制优先扩充：新增 WWW、ICDE、IEEE S&P、OSDI、SIGIR、NAACL、COLING；新增工业期刊 TII、TIE（CCF 与最新 IF 未核定）。`priorityTopics` 为方向筛选标签，`submissionFit` 为编辑匹配建议，不等同于官方范围或等级。会议列表支持“研究方向优先”排序（Agent、LLM、工业控制按 4、2、1 加权，日期打破并列），时间轴保持日期顺序。

SIGIR 官方日期标为 PROPOSED，只进入观望区。NAACL / COLING 共享 ARR 评审入口，承诺节点使用 `commit` 类型，不能当作全文投稿或终稿。依据 ECC 官方 CFP 将 Workshop 提案从 2026-10-31 更正为 2027-01-31，工业摘要注明不进入论文集。不同截止时区逐条保留；不将主会等级自动赋给 Workshop。

2026-10-11 第二轮覆盖审计：从截止日清单扩展为研究社区视野，新增 20 个社区入口（包含 CCC / IFAC 已有观望条目的系列记录）和 5 本相关期刊。现有 46 个会议 / 评审社区、22 本期刊，全部纳入六个研究分支。研究社区不等同于 CCF-A，不把尚未核定的等级写成 A 类。

新核验的可投节点包括 MLSys 2027（2026-10-30 20:00 UTC）、RSS 2027 第一阶段扩展摘要（2026-12-04 AoE，最多 6 页）、FAccT 2027（2026-10-27 摘要 / 11-03 论文 AoE）。RSS 第二阶段 2027-04-16 使用 `revision` 类型，只供第一阶段受邀作者提交；AAMAS、AISTATS、SaTML 已核验的本轮历史截止日期用于“已截稿”状态，不误示为当前可投。其他未核验日期保留在观望区 / 目录，不进行月份外推。

`frontierDomains` 提供研究问题框架及会议 / 期刊映射，`frontierSources` 提供六个官方研究与行业入口，`coverageAudit` 声明范围及日期口径。目录筛选独立于投稿时间轴，支持研究分支、关键词与初次论文截止状态。列表覆盖包含已截稿的社区；正式论文 `sub` 之外的提案、修订、终稿、承诺不用于判定“截止未到”。官方研究入口不自动同步文章，不意味着机构自报结果已独立复现。

2026-10-12 从选刊推荐软文导入 9 本期刊：KBS、EAAI、Applied Soft Computing、Machine Learning (Springer)、Applied Intelligence、Complex & Intelligent Systems、The Visual Computer、BDMA、CAAI TRIT。CCF 分级逐条按 CCF 官网人工智能目录核对：KBS / EAAI / Applied Intelligence 为 C 类，Machine Learning 为 B 类，Applied Soft Computing / Complex & Intelligent Systems / The Visual Computer / BDMA / CAAI TRIT 未收录，按“未核定”展示。CCF 等级筛选补入 C 类选项，排序改为 A→B→C→未核定，未核定条目不再与字母序混排。

导入条目的影响因子、录用率、审稿周期数据全部未采信，`impactFactor` 保持 `null`。软文中的两处出版方信息经核验有误并已更正：CAAI TRIT 为 Wiley / IET 出版（非 Emerald），BDMA 由清华大学出版社与 IEEE 合作、在 IEEE Xplore 收录（非 Taylor & Francis）。中科院分区另存 `casTier`，`provenance` 为 `secondary-unverified`，页面上以警示色标注“二手来源待核验”，不写入 `ccf` 字段，也不与 CCF 分级混用；`provenance` 记录条目来源与原始链接。逐条核验后应改写 `provenance` 并补 `checkedAt`。

2026-12-15 同步 CCFDDL/官网最新（与 PA 监控的固定名录对齐）：ICML 2027（摘要 01-14、全文 01-22、第一阶段拒稿 02-23、最终通知 05-03、会期 07-31 至 08-06）、KDD 2027 Cycle 2（摘要 01-18、全文 01-25、通知 05-03、终稿 05-17）、SIGIR 2027（摘要 01-14、全文 01-21、通知 04-05、终稿 04-30、会期 07-19 至 07-24，已从观望区移除）、ACL 2027（commit 03-15、通知 05-07、终稿 05-21）和 ARR 2027 年 1 月周期（01-04）；修正 CVPR 会期至 06-24、ICCV 会期至 10-03 至 10-07、WWW/AAAI 备注。每周一由 PA 监控 CCFDDL 与本文件变化。
