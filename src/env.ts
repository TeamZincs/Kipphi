
// chart              1
// bpm                2
// nnnlist            3
// judgeline          4
// nnList             5
// EventNodeSequence  6
// notenode           7
// eventnode          8
// evaluator          9
// easing             a
// note               b


// 就挺神奇的！明明typeof后面跟值，这里却可以写成类型导入
import { type TimeT, type EventValueType, EventValueESType } from "./chartTypes";
import { EventNode } from "./event";
import { toTimeString } from "./util";

// occupied 1
// invalid data 2
// invalid usage 3

const
    CHART = 0x100,
    BPM = 0x200,
    NNN_LIST = 0x300,
    JUDGE_LINE = 0x400,
    NN_LIST = 0x500,
    ENS = 0x600,
    NOTE_NODE = 0x700,
    EVENT_NODE = 0x800,
    EVALUATOR = 0x900,
    EASING = 0xA00,
    NOTE = 0xB00,
    TC = 0xC00,
    MACRO = 0xD00,
    EFFECT = 0xE00,
    INTERNAL = 0xF00,
    VIDEO = 0x1000,
    NOISE_AREA = 0x1100,

    OCCPIED = 0x10,
    INVALID_DATA = 0x20, // 一般是指读取谱面时的无效事件类型、缓动号等等
    INVALID_USAGE = 0x30, // 不知道归入哪里就放这吧（（（
    INVALID_TYPE = 0x40 // 这里的type指ECMAScript数据类型，事件类型错误可以归入此类
    ;



export enum ERROR_IDS {
    UI_OCCUPIED =                                   CHART      | OCCPIED,


    SEQUENCE_NAME_OCCUPIED =                        ENS        | OCCPIED       | 0,
    SEQUENCE_NODE_TIME_OCCUPIED =                   ENS        | OCCPIED       | 1,
    INVALID_EVENT_NODE_SEQUENCE_TYPE =              ENS        | INVALID_DATA  | 0,
    EVENT_NODE_TIME_NOT_INCREMENTAL =               ENS        | INVALID_DATA  | 1,
    EVENT_NODE_NOT_DENSE =                          ENS        | INVALID_DATA  | 2,
    EVENT_NODE_SEQUENCE_NOT_FOUND =                 ENS        | INVALID_DATA  | 3,
    INVALID_EVENT_DATA_SHAPE =                      ENS        | INVALID_DATA  | 4,
    PARENT_SEQUENCE_NOT_FOUND =                     ENS        | INVALID_USAGE | 1,
    NEEDS_AT_LEAST_ONE_ENS =                        ENS        | INVALID_USAGE | 2,
    SEQUENCE_TYPE_NOT_CONSISTENT =                  ENS        | INVALID_USAGE | 3,
    
    EXPECTED_TYPED_ENS =                            ENS        | INVALID_TYPE  | 0,

    CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR =        EVENT_NODE | INVALID_USAGE | 0,
    CANNOT_INSERT_BEFORE_HEAD =                     EVENT_NODE | INVALID_USAGE | 1,
    CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE =  EVENT_NODE | INVALID_USAGE | 2,
    CANNOT_INTERPOLATE_TAILING_START_NODE =         EVENT_NODE | INVALID_USAGE | 3,

    INVALID_EASING_ID =                             EASING     | INVALID_DATA  | 0,
    CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS =   EASING     | INVALID_DATA  | 1,
    CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS =  EASING     | INVALID_DATA  | 2,
    UNIMPLEMENTED_TEMPLATE_EASING =                 EASING     | INVALID_DATA  | 3,
    MUST_INTERPOLATE_TEMPLATE_EASING =              EASING     | INVALID_USAGE | 0,
    NODES_NOT_CONTINUOUS =                          EASING     | INVALID_USAGE | 1,
    NODES_NOT_BELONG_TO_SAME_SEQUENCE =             EASING     | INVALID_USAGE | 2,
    NODES_HAS_ZERO_DELTA =                          EASING     | INVALID_USAGE | 3,
    TEMPLATE_EASING_CIRCULAR_REFERENCE =            EASING     | INVALID_USAGE | 4,
    EASING_DELTA_CANNOT_BE_ZERO =                   EASING     | INVALID_USAGE | 5,

    CANNOT_DIVIDE_EXPRESSION_EVALUATOR =            EVALUATOR  | INVALID_USAGE | 0,
    MISSING_MACRO_EVALUATOR_KEY =                   EVALUATOR  | INVALID_DATA  | 0,
    MACRO_EVALUATOR_NOT_FOUND =                     EVALUATOR  | INVALID_DATA  | 1,
    
    

    INVALID_NOTE_PROP_TYPE =                        NOTE       | INVALID_TYPE  | 0,
    HOLD_HAS_NO_DURATION =                          NOTE       | INVALID_DATA  | 0,
    SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET =       NOTE       | INVALID_DATA  | 1,
    INVALID_NOTE_DATA_SHAPE =                       NOTE       | INVALID_DATA  | 2,


    INVALID_TIME_TUPLE =                            TC         | INVALID_DATA  | 0,

    TIME_MACRO_NOT_FOUND =                          MACRO      | INVALID_DATA  | 0,
    VALUE_MACRO_NOT_FOUND =                         MACRO      | INVALID_DATA  | 1,
    NOTE_MACRO_NOT_FOUND =                          MACRO      | INVALID_DATA  | 2,
    UNKNOWN_MACRO_EXPRESSION =                      MACRO      | INVALID_DATA  | 2,
    JAVASCRIPT_SYNTAX_ERROR =                       MACRO      | INVALID_DATA  | 3,
    PROTO_PRESENT_IN_NONPARAMETRIC =                MACRO      | INVALID_USAGE | 0,
    PARAMETRIC_MACRO_REQUIRES_PROTO_KEY =           MACRO      | INVALID_DATA  | 4,
    MACRO_NOT_PARAMETRIC =                          MACRO      | INVALID_DATA  | 5,

    INVALID_EFFECT_LIST =                           EFFECT     | INVALID_DATA  | 0,
    INVALID_EFFECT =                                EFFECT     | INVALID_DATA  | 1,
    INVALID_EFFECT_TIME =                           EFFECT     | INVALID_DATA  | 2,
    EFFECT_END_NOT_AFTER_START =                    EFFECT     | INVALID_DATA  | 3,
    INVALID_EFFECT_SHADER =                         EFFECT     | INVALID_DATA  | 4,
    INVALID_EFFECT_VARS =                           EFFECT     | INVALID_DATA  | 5,
    INVALID_EFFECT_ANIM_VAR =                       EFFECT     | INVALID_DATA  | 6,
    INVALID_EFFECT_ANIM_VAR_EASING =                EFFECT     | INVALID_DATA  | 7,
    EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL =          EFFECT     | INVALID_DATA  | 8,
    EFFECT_ANIM_VAR_OUT_OF_RANGE =                  EFFECT     | INVALID_DATA  | 9,
    INVALID_EFFECT_GLOBAL =                         EFFECT     | INVALID_DATA  | 10,
    INVALID_EFFECT_TARGET_RANGE =                   EFFECT     | INVALID_DATA  | 11,
    SHADER_CONFLICT =                               EFFECT     | INVALID_DATA  | 12,

    EFFECT_NOT_FOUND =                              EFFECT     | INVALID_USAGE | 0,
    EFFECT_VAR_NOT_FOUND =                          EFFECT     | INVALID_USAGE | 1,
    EFFECT_TIME_OVERLAP =                           EFFECT     | INVALID_USAGE | 2,
    /** 特效/视频引用了不存在的动画变量序列ID */
    ANIM_VAR_SEQUENCE_NOT_FOUND =                   EFFECT     | INVALID_USAGE | 3,

    /** 视频路径为空串。Phira/PZP 里没有"空视频"这种语义，空 path 就是脏数据 */
    VIDEO_PATH_EMPTY =                              VIDEO      | INVALID_DATA  | 0,

    INVALID_NOISE_AREA_LIST =                       NOISE_AREA | INVALID_DATA  | 0,
    INVALID_NOISE_AREA =                            NOISE_AREA | INVALID_DATA  | 1,
    UNSUPPORTED_NOISE_AREA_FORMAT =                 NOISE_AREA | INVALID_DATA  | 2,
    AMBIGUOUS_NOISE_AREA_RECT =                     NOISE_AREA | INVALID_DATA  | 3,
    INVALID_NOISE_AREA_TIME =                       NOISE_AREA | INVALID_DATA  | 4,
    INVALID_NOISE_AREA_INTERVALS =                  NOISE_AREA | INVALID_DATA  | 5,
    INVALID_NOISE_AREA_TRACK =                      NOISE_AREA | INVALID_DATA  | 6,
    INVALID_NOISE_AREA_SHAPE =                      NOISE_AREA | INVALID_DATA  | 7,
    NOISE_AREA_EXPORT_LIMIT =                       NOISE_AREA | INVALID_USAGE | 0,
    NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE =           NOISE_AREA | INVALID_USAGE | 1,
}

export const ERRORS = {
    UI_OCCUPIED: (name: string) =>
        `UI '${name}' is occupied`,

    
    SEQUENCE_NAME_OCCUPIED: (name: string) =>
        `Sequence name '${name}' is occupied`,
    SEQUENCE_NODE_TIME_OCCUPIED: (time: TimeT, id: string) => 
        `Time ${toTimeString(time)} already has a node (in sequence ${id})`,
    INVALID_EVENT_NODE_SEQUENCE_TYPE: (type: any) =>
        `Invalid event node sequence type: '${type}'`,
    EXPECTED_TYPED_ENS: (typeStr: keyof typeof EventValueType, id: string, value: unknown) =>
        `Expected EventNodeSequence for ${typeStr} but seen value ${value} (Processing ${id})`,
    EVENT_NODE_TIME_NOT_INCREMENTAL: (pos: string) =>
        `EventNode time is not incremental (at ${pos})`,
    PARENT_SEQUENCE_NOT_FOUND: (nodeTime: TimeT) =>
        `Parent EventNodeSequence not found for an EventNode at time ${toTimeString(nodeTime)} (Did you forget to add it to a sequence?)`,
    NEEDS_AT_LEAST_ONE_ENS: () =>
        `Needs at least one EventNodeSequence`,
    SEQUENCE_TYPE_NOT_CONSISTENT: (typeStr: string, but: string) =>
        `EventNodeSequence type is not consistent (expected ${typeStr} but seen value ${but})`,
    
    
    CANNOT_SUBSTITUTE_EXPRESSION_EVALUATOR: () =>
        `Cannot substitute ExpressionEvaluator`,
    CANNOT_INSERT_BEFORE_HEAD: () =>
        "Cannot insert before the first EventStartNode",
    CANNOT_GET_FULL_INTEGRAL_OF_FINAL_START_NODE: () =>
        "Cannot get full integral of final start node",
    CANNOT_INTERPOLATE_TAILING_START_NODE: () =>
        "Cannot interpolate tailing start node",

    INVALID_EASING_ID: (id: string) =>
        `Invalid easing id: '${id}'`,
    CANNOT_IMPLEMENT_TEMEAS_WITH_NON_EASING_ENS: (temEasName: string) =>
        `Cannot implement TemplateEasing with a non-easing-typed EventNodeSequence (Processing template '${temEasName}')`, 
    CANNOT_IMPLEMENT_TEMEAS_WITH_NON_NUMERIC_ENS: (temEasName: string) =>
        `Cannot implement TemplateEasing with a non-numeric EventNodeSequence (Processing template '${temEasName}')`, 
    MUST_INTERPOLATE_TEMPLATE_EASING: () =>
        "Must interpolate template easing",
    
    NODES_NOT_CONTINUOUS: () =>
        "The EventNodes to encapsulate are not continuous",
    NODES_NOT_BELONG_TO_SAME_SEQUENCE: () =>
        "The EventNodes to encapsulate does not belong to same sequence",
    NODES_HAS_ZERO_DELTA: () =>
        "The EventNodes to encapsulate has zero delta",

    INVALID_NOTE_PROP_TYPE: (prop: string, value: any, type: any) =>
        `Invalid type for ${prop}. Got *${value}*, expected ${type}`,

    INVALID_TIME_TUPLE: (tuple: any) =>
        `Invalid time tuple: '${typeof tuple === "undefined" ? 'undefined' : tuple.valueOf()}'`,




    CANNOT_DIVIDE_EXPRESSION_EVALUATOR: (id: string) =>
        `Cannot divide ExpressionEvaluator (Compiling ${id})`,


    UNIMPLEMENTED_TEMPLATE_EASING: (temEasName: string) =>
        `Unimplemented template easing: '${temEasName}'`,

    MISSING_MACRO_EVALUATOR_KEY: (pos: string) =>
        `Missing Macro Evaluator key. At ${pos}`,
    MACRO_EVALUATOR_NOT_FOUND: (evaluatorId: string, pos: string) =>
        `Macro Evaluator '${evaluatorId}' not found. At ${pos}`,
    TIME_MACRO_NOT_FOUND: (macroId: string, pos: string) =>
        `Time Macro '${macroId}' not found. At ${pos}`,
    VALUE_MACRO_NOT_FOUND: (macroId: string, pos: string) =>
        `Value Macro '${macroId}' not found. At ${pos}`,
    NOTE_MACRO_NOT_FOUND: (macroId: string, pos: string) =>
        `Note Macro '${macroId}' not found. At ${pos}`,
    UNKNOWN_MACRO_EXPRESSION: (expression: string, macroId: string) =>
        `Unknown Macro Expression '${expression}'. At ${macroId}`,
    PROTO_PRESENT_IN_NONPARAMETRIC: (macroId: string) =>
        `'@proto can only be used in parametric Macros. At ${macroId}'`,
    JAVASCRIPT_SYNTAX_ERROR: (error: Error, macroId: string) =>
        `JavaScript Syntax Error: ${error.message}. At ${macroId}`,
    PARAMETRIC_MACRO_REQUIRES_PROTO_KEY: (pos) =>
        `Parametric Macro requires key. At ${pos}`,
    MACRO_NOT_PARAMETRIC: (macroId: string, pos) =>
        `Macro '${macroId}' is not parametric. At ${pos}`,
    EVENT_NODE_SEQUENCE_NOT_FOUND: (id: string, pos: string) =>
        `EventNodeSequence '${id}' not found (at ${pos})`,
    EVENT_NODE_NOT_DENSE: (pos: string) =>
        `EventNode is not dense. At ${pos}`,
    HOLD_HAS_NO_DURATION: () =>
        `Hold should have a duration.`,
    TEMPLATE_EASING_CIRCULAR_REFERENCE: (temEasName: string) =>
        `Template Easing '${temEasName}' has circular reference`,
    EASING_DELTA_CANNOT_BE_ZERO: (seqName: string, time: TimeT) =>
        `Easing delta cannot be zero. (at ${seqName}, ${toTimeString(time)}`,
    SPEED_0_NOTE_CANNOT_HAVE_NON_0_Y_OFFSET: () =>
        `Speed=0 Note cannot have non-0 yOffset.`,

    INVALID_EFFECT_LIST: (pos: string, value: unknown) =>
        `Invalid effects list (expected an array but seen '${value}'). At ${pos}`,
    INVALID_EFFECT: (pos: string, value: unknown) =>
        `Invalid effect (expected an object but seen '${value}'). At ${pos}`,
    INVALID_EFFECT_TIME: (pos: string, value: unknown) =>
        `Invalid effect time tuple (expected [bar, numerator, denominator] but seen '${value}'). At ${pos}`,
    EFFECT_END_NOT_AFTER_START: (pos: string, start: TimeT, end: TimeT) =>
        `Effect end ${toTimeString(end)} is not after start ${toTimeString(start)}. At ${pos}`,
    INVALID_EFFECT_SHADER: (pos: string, value: unknown) =>
        `Invalid effect shader (expected a non-empty string but seen '${value}'). At ${pos}`,
    INVALID_EFFECT_VARS: (pos: string, value: unknown) =>
        `Invalid effect vars (expected an object but seen '${value}'). At ${pos}`,
    INVALID_EFFECT_ANIM_VAR: (pos: string, value: unknown) =>
        `Invalid effect animation variable (expected a constant or a keyframe array but seen '${value}'). At ${pos}`,
    INVALID_EFFECT_ANIM_VAR_EASING: (pos: string, easingType: unknown) =>
        `Invalid easing type '${easingType}' in effect animation variable. At ${pos}`,
    EFFECT_ANIM_VAR_TIME_NOT_INCREMENTAL: (pos: string) =>
        `Effect animation variable keyframe time is not incremental. At ${pos}`,
    EFFECT_ANIM_VAR_OUT_OF_RANGE: (pos: string) =>
        `Effect animation variable keyframe is out of the effect's time range (auto-fixed by clipping). At ${pos}`,
    INVALID_EFFECT_GLOBAL: (pos: string, value: unknown) =>
        `Invalid effect global flag (expected a boolean but seen '${value}'). At ${pos}`,
    INVALID_EFFECT_TARGET_RANGE: (pos: string, value: unknown) =>
        `Invalid effect target range (expected { minZIndex, maxZIndex } with max > min but seen '${JSON.stringify(value)}'). At ${pos}`,
    SHADER_CONFLICT: (pos: string, a: string, b: string) =>
        `Shader target ranges conflict (${a} and ${b} intersect but neither contains the other, `
        + `and neither is exclusive). At ${pos}`,
    EFFECT_NOT_FOUND: (pos: string) =>
        `Effect not found. At ${pos}`,
    EFFECT_VAR_NOT_FOUND: (name: string, pos: string) =>
        `Effect variable '${name}' not found. At ${pos}`,
    EFFECT_TIME_OVERLAP: (id: string, time: TimeT) =>
        `Effect at ${toTimeString(time)} overlaps another effect in sequence '${id}'`,
    ANIM_VAR_SEQUENCE_NOT_FOUND: (id: string, pos: string) =>
        `Animation variable sequence '${id}' not found (it should be in eventNodeSequences). At ${pos}`,
    VIDEO_PATH_EMPTY: (pos: string) =>
        `Video path is empty (dropped). At ${pos}`,
    INVALID_NOTE_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) =>
        `Invalid note data: '${field}' should be ${expected} but seen '${seen}'. At ${pos}`,
    INVALID_EVENT_DATA_SHAPE: (pos: string, field: string, expected: string, seen: string) =>
        `Invalid event data: '${field}' should be ${expected} but seen '${seen}'. At ${pos}`,

    INVALID_NOISE_AREA_LIST: (pos: string, value: unknown) =>
        `Invalid noise area list (expected an array but seen '${value}'). At ${pos}`,
    INVALID_NOISE_AREA: (pos: string, value: unknown) =>
        `Invalid noise area (expected an object but seen '${value}'). At ${pos}`,
    UNSUPPORTED_NOISE_AREA_FORMAT: (pos: string) =>
        `Unsupported noise area format (only rpe-next Next mode blockAreaList with bottomLeft/topRight is supported). At ${pos}`,
    AMBIGUOUS_NOISE_AREA_RECT: (pos: string) =>
        `Noise area has both bottomLeft/topRight and percentage rect fields. At ${pos}`,
    INVALID_NOISE_AREA_TIME: (pos: string, field: string, value: unknown) =>
        `Invalid noise area time '${field}' (expected [bar, numerator, denominator] but seen '${value}'). At ${pos}`,
    INVALID_NOISE_AREA_INTERVALS: (pos: string, value: unknown) =>
        `Invalid noise area activeIntervals (expected an array but seen '${value}'). At ${pos}`,
    INVALID_NOISE_AREA_TRACK: (pos: string, field: string) =>
        `Invalid noise area track '${field}'. At ${pos}`,
    INVALID_NOISE_AREA_SHAPE: (pos: string, value: unknown) =>
        `Invalid noise area shape. At ${pos}: ${value}`,
    NOISE_AREA_EXPORT_LIMIT: (pos: string, strips: number, events: number, maxStrips: number, maxEvents: number) =>
        `Noise area export exceeds limit (${strips} strips / ${events} events, limit ${maxStrips}/${maxEvents}). At ${pos}`,
    NOISE_AREA_EXPORT_UNSUPPORTED_SHAPE: (pos: string) =>
        `Noise area shape cannot be exported to RPE yet (only RectEasedEvaluator is supported). At ${pos}`,
} satisfies Record<keyof typeof ERROR_IDS, (...args: any[]) => string>

type EnumKeys<E extends Record<string, string | number>> = E[keyof E];

// 工具类型：检查 T 的键是否恰好等于枚举的值集合
type AssertExactEnumKeys<T, E extends Record<string, string | number>> =
  // 1. 收集 T 的键（作为字符串字面量类型）
  (keyof T) extends (keyof E)            // 不能有多余键
    ? (keyof E) extends (keyof T)        // 不能缺键
      ? T                                   // 通过检查
      : { error: any/*error: "Interface is missing some enum keys"*/ }
    : { error: "Interface has extra keys not in enum" };

// 用类型别名做“编译期断言”
type _CheckMap = AssertExactEnumKeys<ErrorMap, typeof ERROR_IDS>;
interface _Error extends _CheckMap {
    error: "";
}

type GetEnumKey<TEnum extends Record<string, any>, TValue extends TEnum[keyof TEnum]> = {
  [K in keyof TEnum]: TEnum[K] extends TValue ? K : never
}[keyof TEnum];

type ERROR_NAMES = keyof typeof ERROR_IDS;

interface ErrorMap extends Record<ERROR_NAMES, Array<any>>{
    // 这里的节点是异构的（VT可能是number/string/RGB），用any承载
    EVENT_NODE_NOT_DENSE: [EventNode<any>];
    EVENT_NODE_TIME_NOT_INCREMENTAL: [EventNode<any>];
    /** 位置、字段名、期望形状、实际值 */
    INVALID_NOTE_DATA_SHAPE: [string, string, string, string];
    INVALID_EVENT_DATA_SHAPE: [string, string, string, string];
}

type ArgsOf<ET extends ERROR_IDS> = GetEnumKey<typeof ERROR_IDS, ET> extends keyof ErrorMap ? ErrorMap[GetEnumKey<typeof ERROR_IDS, ET>] : [];

export class KPAError<ET extends ERROR_IDS> extends Error {
    fixed = false;
    args: ArgsOf<ET>;
    constructor(message: string, public id: ET) {
        super(message);
    }
    /**
     * 对于解析谱面等场景，有时可能需要找出全部的错误，不宜直接抛出错误中断代码执行
     * 
     * 此时可以调用该方法，该方法会输出错误并把它保存到KPAError的一个`buffer`静态属性下。
     */
    warn(...args: ArgsOf<ET>) {
        console.warn(this.stack);
        this.args = args;
        KPAError.buffer.push(this as any);
    }
    fix(...args: ArgsOf<ET>) {
        console.warn("[Auto Fixed]" + this.stack);
        this.fixed = true;
        this.args = args;
        KPAError.buffer.push(this as any);
    }
    static buffer: KPAError<ERROR_IDS>[] = [];
    static flush() {
        KPAError.buffer = [];
    }
}


export const err = new Proxy(ERRORS, {
    get(target, name) {
        // Proxy的name一定是ERRORS自身的键
        const key = name as keyof typeof ERRORS;
        const format = target[key] as (...args: any[]) => string;
        return (...args: any[]) => new KPAError<typeof ERROR_IDS[keyof typeof ERROR_IDS]>(format(...args) + `(KP${ERROR_IDS[key].toString(16)})`, ERROR_IDS[key]);
    }
}) as unknown as { [key in keyof typeof ERRORS]: (...args: Parameters<typeof ERRORS[key]>) => KPAError<typeof ERROR_IDS[key]>};

export default {
    DEFAULT_TEMPLATE_LENGTH: 16,
    BEZIER_INTERPOLATION_DENSITY: 256,
    NNLIST_Y_OFFSET_HALF_SPAN: 100,
    JUMPARRAY_MIN_LENGTH: 64,
    JUMPARRAY_MAX_LENGTH: 4096,
    JUMPARRAY_MINOR_SCALE_COUNT: 16,
    ERROR_IDS,
    err,
    freeze() { Object.freeze(this); }
}
