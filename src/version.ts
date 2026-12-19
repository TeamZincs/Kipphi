///

/// #declaration:global

/**
 * KPAJSON格式版本号
 *
 * 3.0.0起为**六位数**，各位含义（仅对kipphi 3有效）：
 * - 十万位：kipphi的大版本（固定为`3`）
 * - 万位、千位：kipphi的**minor**（两位数）
 * - 百位、十位：kipphi的**patch**（两位数）
 * - 个位：同一小版本下的**测试版本**改动（0~9）
 *
 * 也就是 `version = 3 * 100000 + minor * 1000 + patch * 10 + test`。
 * 例：`300000` = 3.0.0；`312345` = 3.12.34 的第 5 个测试版。
 *
 * kipphi 2及以前是**三位数**（如`220`、`203`），按旧含义解读。
 * 解析谱面时用`version >= 300000`判断是否为新结构（KPA3）。
 *
 * @since 3.0.0
 */
export const VERSION = 300000;
export const SCHEMA = "https://cdn.jsdelivr.net/npm/kipphi@3.0.0/chartType3.schema.json"


/// #enddeclaration
