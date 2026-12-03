# 数据说明

下载日期：2026-12-03。数据是历史快照，不是截至下载日期的实时完整目录。

## 字段

`meteorites.js` 包含 `window.METEORITES = {meta, records}`。每条数组依次为：

| 字段 | 含义 |
| --- | --- |
| id | 原始 Meteoritical Bulletin 编号，字符串 |
| name | 原始名称 |
| class | 原始 recclass 分类 |
| mass_g | 档案质量，单位克；缺失、非正数为 null |
| observed_fall | 1 为 Fell（目击坠落），0 为 Found（事后发现） |
| year | 对应类型的记录年份；Found 不是实际坠落年 |
| latitude / longitude | WGS 84 十进制度 |
| group | 检索用大类，原始 class 始终保留 |

质量为档案登记质量，不等同于入大气层前的天体质量。位置精度受原始数据限制，屏幕显示小数位不代表测量精度。一条记录也不保证对应独立撞击事件。

## 逐级清洗

原始 45,716 条。每条记录只归入第一个触发的排除类别：

1. 排除 `nametype != Valid`：75 条。
2. 排除缺失、非有限或超出纬度 ±90° / 经度 ±180°的坐标：7,311 条。
3. 保守排除疑似占位的 `(0, 0)` 坐标：6,214 条。并不宣称所有这类记录都不可能是真实位置。
4. 排除空、非整数、早于 1 年或晚于下载年份 2026 年的年份：149 条。
5. 检查记录类型与 ID 唯一性：均无额外排除。

保留 **31,967 条**：Fell 1,096 条、Found 30,871 条。质量缺测或无效的 59 条保留为 null。有效年份为 860—2013，末端年份不是完整年度保证。

原 CSV SHA-256：`5b4c6a3596f177b3fe8b722e8a7e5f98f05628fe2167ec3bd007acdeb77036b5`。

## 投影与绘制

陆地源文件来自 Natural Earth 1:110m land，只含陆地轮廓。处理脚本按 D3 球面约定调整外环方向，避免海陆反转；球体裁切背面，点使用同一个投影。平铺使用 Equal Earth；不将海岸线当作政治边界。

符号半径为五级质量编码，而非面积与质量成正比的比例符号。分级区间：`(0,100)`、`[100,1000)`、`[1000,10000)`、`[10000,1000000)`、`[1000000,+∞)` 克。空心点表示缺测。重叠点未在视觉上计数，精确数量请使用面板统计或导出数据。

降落动画仅用于 Fell 记录，目标点使用原始坐标。入射方向、路径、速度、时间、粒子和扩散光圈均为艺术设计，不是新的数据字段，也不写入 GeoJSON。Found 记录只显示发现点亮提示。动画数量受性能上限约束，不能通过同时出现的动画数量估算撞击频率。

## 来源

- [NASA 数据目录](https://data.nasa.gov/dataset/meteorite-landings-api)
- [NASA 原始 CSV](https://data.nasa.gov/docs/legacy/meteorite_landings/Meteorite_Landings.csv)
- [Meteoritical Bulletin Database](https://www.lpi.usra.edu/meteor/)
- [Natural Earth Land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/)
- [Natural Earth 使用条款](https://www.naturalearthdata.com/about/terms-of-use/)

本项目将来源、处理过程与限制一并保存，不把第三方原始数据声明为作者原创。
