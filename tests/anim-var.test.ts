import { describe, expect, it } from "bun:test";

import {
    BgVideo,
    Chart,
    EasingType,
    EventType,
    ExtraJsonCompiler,
    type ChartDataKPA2,
    type ChartDataRPE,
    type PhiraAnimVar,
    type PhiraExtraJson,
} from "../src";

/*
 * 动画变量（特效uniform / 视频alpha·dim）的时间基准与共享规则。
 *
 * 约定：
 * 1. KPA内部的变量序列是**消费者局部时间**：0 对应该特效/视频段的起点；
 * 2. 序列本体住在根部的`eventNodeSequences`，特效/视频段只存ID引用，多个消费者
 *    引用同一个ID即共享同一份动画；
 * 3. `effectiveBeats`跟随引用它的段里最长的那一个；
 * 4. 起点之前的关键帧表示不了：跨过起点的截到0（窗口按比例重映射），
 *    整段在起点之前的只留下结束值，两种情况都要warn。
 */

const rpeChart = (): ChartDataRPE => ({
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 170,
        background: "",
        illustration: "",
        charter: "",
        composer: "",
        id: "0",
        level: "1",
        name: "anim var",
        offset: 0,
        song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE);

const keyframe = (
    startTime: [number, number, number],
    endTime: [number, number, number],
    start: number | number[],
    end: number | number[],
    easingType = 1
) => ({ startTime, endTime, easingType, start, end });

const extraJson = (
    effects: unknown[] = [],
    videos: unknown[] = []
): PhiraExtraJson => ({ bpm: [{ time: [0, 0, 1], bpm: 120 }], effects, videos } as PhiraExtraJson);

const build = (effects: unknown[] = [], videos: unknown[] = []) =>
    Chart.fromRPEJSON(rpeChart(), 30, extraJson(effects, videos));

const singleEffect = (start = [2, 0, 1], end = [4, 0, 1], vars: unknown = {}) => ({
    start, end, shader: "chromatic", vars,
});

const firstEffect = (chart: Chart) => [...chart.effects[0]!.effects()][0]!;

/** 收集构建期间的warn */
const captureWarnings = (run: () => void) => {
    const warnings: string[] = [];
    const original = console.warn;
    console.warn = (...args: unknown[]) => { warnings.push(args.map(String).join(" ")); };
    try {
        run();
    } finally {
        console.warn = original;
    }
    return warnings;
};

const beats = (t: readonly number[]) => t[0]! + t[1]! / t[2]!;

describe("动画变量 / 局部时间基准", () => {
    it("关键帧换成局部时间：0对应该特效的起点", () => {
        const chart = build([singleEffect([2, 0, 1], [6, 0, 1], {
            power: [keyframe([2, 0, 1], [6, 0, 1], 0, 8)],
        })]);
        const seq = firstEffect(chart).vars.get("power")!;
        expect(beats(seq.head.next!.time)).toBe(0);
        expect(seq.getValueAt(0)).toBe(0);
        expect(seq.getValueAt(2)).toBeCloseTo(4);
        expect(seq.getValueAt(4)).toBeCloseTo(8);
    });

    it("evalVar / evalVars 收谱面时间", () => {
        const chart = build([singleEffect([2, 0, 1], [6, 0, 1], {
            power: [keyframe([2, 0, 1], [6, 0, 1], 0, 8)],
        })]);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 4)).toBeCloseTo(4);
        expect(effect.evalVars(4).power).toBeCloseTo(4);
        // 特效开始之前夹在0处
        expect(effect.evalVar("power", 0)).toBe(0);
    });

    it("移动特效时关键帧不用动，取值跟着起点走", () => {
        const chart = build([singleEffect([2, 0, 1], [6, 0, 1], {
            power: [keyframe([2, 0, 1], [6, 0, 1], 0, 8)],
        })]);
        const effect = firstEffect(chart);
        const seq = effect.vars.get("power")!;
        const before = seq.dump();

        chart.effects[0]!.setEffectTime(effect, [4, 0, 1], [8, 0, 1]);

        // 序列本身一个节点都没动
        expect(seq.dump()).toEqual(before);
        // 但同一份动画现在铺在[4, 8]上
        expect(effect.evalVar("power", 4)).toBe(0);
        expect(effect.evalVar("power", 6)).toBeCloseTo(4);
        expect(effect.evalVar("power", 8)).toBeCloseTo(8);
        expect(seq.effectiveBeats).toBe(4);
    });

    it("常量变量仍是单个节点，值无限延伸", () => {
        const chart = build([singleEffect([2, 0, 1], [4, 0, 1], { sampleCount: 5 })]);
        const seq = firstEffect(chart).vars.get("sampleCount")!;
        expect(seq.head.next!.next.type).toBe(1); // TAIL
        expect(seq.getValueAt(100)).toBe(5);
    });

    it("向量变量按向量逐分量插值（长度3不被当成颜色）", () => {
        const chart = build([singleEffect([0, 0, 1], [4, 0, 1], {
            vec: [keyframe([0, 0, 1], [4, 0, 1], [0, 0, 0], [2, 4, 6])],
        })]);
        const effect = firstEffect(chart);
        expect(effect.vars.get("vec")!.type).toBe(EventType.effectVarVector);
        expect(effect.evalVar("vec", 2)).toEqual([1, 2, 3]);
    });
});

describe("动画变量 / 起点之前的关键帧", () => {
    it("跨过起点的关键帧截到0处，窗口按比例重映射并warn", () => {
        let chart!: Chart;
        const warnings = captureWarnings(() => {
            chart = build([singleEffect([2, 0, 1], [4, 0, 1], {
                power: [keyframe([1, 0, 1], [3, 0, 1], 0, 10)],
            })]);
        });
        expect(warnings.some(line => line.includes("out of the effect's time range"))).toBe(true);

        const effect = firstEffect(chart);
        const seq = effect.vars.get("power")!;
        // 起点处的值 = 线性插值到一半
        expect(effect.evalVar("power", 2)).toBeCloseTo(5);
        expect(effect.evalVar("power", 3)).toBeCloseTo(10);
        // 窗口被截成 [0.5, 1]，所以首节点（固定 0 拍）的值取的就是中点
        const dumped = seq.dump();
        expect(dumped.head.value).toBeCloseTo(5);
        const easing = (dumped.head.evaluator as any).easing;
        expect(easing.type).toBe(EasingType.segmented);
        expect(easing.left).toBeCloseTo(0.5);
        expect(easing.right).toBeCloseTo(1);
        // 节点对从 1 拍开始：原来是 [1,3] 的关键帧被挪到了局部时间 [0,2]
        expect(beats(dumped.pairs[0]!.time)).toBeCloseTo(1);
        expect(dumped.pairs[0]!.end).toBeCloseTo(10);
    });

    it("整段都在起点之前时只留下结束值，并且warn", () => {
        let chart!: Chart;
        const warnings = captureWarnings(() => {
            chart = build([singleEffect([2, 0, 1], [4, 0, 1], {
                power: [keyframe([0, 0, 1], [1, 0, 1], 3, 7)],
            })]);
        });
        expect(warnings.some(line => line.includes("out of the effect's time range"))).toBe(true);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 2)).toBe(7);
        expect(effect.evalVar("power", 3)).toBe(7);
    });

    it("起点之后才开始的关键帧前面补常量，不warn", () => {
        let chart!: Chart;
        const warnings = captureWarnings(() => {
            chart = build([singleEffect([0, 0, 1], [4, 0, 1], {
                power: [keyframe([2, 0, 1], [4, 0, 1], 3, 7)],
            })]);
        });
        expect(warnings).toEqual([]);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 0)).toBe(3);
        expect(effect.evalVar("power", 1)).toBe(3);
        expect(effect.evalVar("power", 3)).toBeCloseTo(5);
    });
});

describe("动画变量 / KPA读写与共享", () => {
    it("变量序列进 eventNodeSequences，特效只存ID引用", () => {
        const chart = build([singleEffect([2, 0, 1], [4, 0, 1], {
            power: [keyframe([2, 0, 1], [4, 0, 1], 0, 1)],
        })]);
        const kpa = chart.dumpKPA();
        const ref = kpa.effects![0]!.events[0]!.vars!.power;
        expect(typeof ref).toBe("string");
        expect(ref).toBe("#0.fx.power");
        expect(kpa.eventNodeSequences.some(seq => seq.id === ref)).toBe(true);
        // 序列本身写的是局部时间：首节点固定 0 拍，节点对在 2 拍
        const dumped = kpa.eventNodeSequences.find(seq => seq.id === ref)!;
        expect(dumped.head.value).toBeCloseTo(0);
        expect(beats(dumped.pairs[0]!.time)).toBeCloseTo(2);
        expect(dumped.pairs[0]!.end).toBeCloseTo(1);
    });

    it("KPA往返后取值一致", () => {
        const chart = build([singleEffect([2, 0, 1], [6, 0, 1], {
            power: [keyframe([2, 0, 1], [6, 0, 1], 0, 8)],
            vec: [keyframe([2, 0, 1], [4, 0, 1], [0, 0], [2, 4])],
        })]);
        const reloaded = Chart.fromKPAJSON(chart.dumpKPA());
        const before = firstEffect(chart);
        const after = firstEffect(reloaded);
        for (const beat of [2, 3, 4, 5, 6]) {
            expect(after.evalVar("power", beat)).toBeCloseTo(before.evalVar("power", beat) as number);
            expect(after.evalVar("vec", beat)).toEqual(before.evalVar("vec", beat));
        }
    });

    it("两个特效引用同一ID即共享同一份动画，effectiveBeats取更长的那段", () => {
        const sharedSequence = {
            type: EventType.effectVarNumber,
            id: "#shared",
            final: {
                start: 1,
                startTime: [4, 0, 1],
                evaluator: { type: 0, easing: { type: 0, identifier: 1 } },
                linkedMacro: [],
            },
            events: [{
                start: 0, end: 1, startTime: [0, 0, 1], endTime: [4, 0, 1],
                evaluator: { type: 0, easing: { type: 0, identifier: 1 } },
                startLinkedMacro: [], endLinkedMacro: [],
            }],
        };
        const kpa = {
            version: 212, $schema: "", duration: 30,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            templateEasings: [], wrapperEasings: [], macroEvaluators: [], timeMacros: [], valueMacros: [], noteMacros: [],
            eventNodeSequences: [sharedSequence],
            info: { level: "1", name: "share", charter: "", illustrator: "", composer: "" },
            ui: {}, offset: 0,
            video: { name: { id: "@video.name", events: [] } },
            effects: [{
                id: "#0.fx", line: 0,
                events: [
                    { startTime: [0, 0, 1], endTime: [2, 0, 1], shader: "a", global: false, vars: { power: "#shared" } },
                    { startTime: [4, 0, 1], endTime: [8, 0, 1], shader: "b", global: false, vars: { power: "#shared" } },
                ],
            }],
            orphanLines: [], judgeLineGroups: ["Default"],
        } as unknown as ChartDataKPA2;

        const chart = Chart.fromKPAJSON(kpa);
        const [short, long] = [...chart.effects[0]!.effects()];
        const shared = short!.vars.get("power")!;
        expect(long!.vars.get("power")).toBe(shared);
        // 局部时间：[0,4] 的动画，在短的那段里只用到前2拍
        expect(short!.evalVar("power", 1)).toBeCloseTo(0.25);
        expect(long!.evalVar("power", 6)).toBeCloseTo(0.5);
        // 长度跟随更长的消费者
        expect(shared.effectiveBeats).toBe(4);

        // 改一处就是改全部
        shared.head.next!.value = 10;
        expect(long!.evalVar("power", 4)).toBe(10);
    });

    it("同一序列被共享时只写出一份", () => {
        const sequence = {
            type: EventType.effectVarNumber,
            id: "#shared",
            final: { start: 1, startTime: [2, 0, 1], evaluator: { type: 0, easing: { type: 0, identifier: 1 } }, linkedMacro: [] },
            events: [{
                start: 0, end: 1, startTime: [0, 0, 1], endTime: [2, 0, 1],
                evaluator: { type: 0, easing: { type: 0, identifier: 1 } },
                startLinkedMacro: [], endLinkedMacro: [],
            }],
        };
        const chart = Chart.fromKPAJSON({
            version: 212, $schema: "", duration: 30,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            templateEasings: [], wrapperEasings: [], macroEvaluators: [], timeMacros: [], valueMacros: [], noteMacros: [],
            eventNodeSequences: [sequence],
            info: { level: "1", name: "share", charter: "", illustrator: "", composer: "" },
            ui: {}, offset: 0,
            video: { name: { id: "@video.name", events: [] } },
            effects: [{
                id: "#0.fx", line: 0,
                events: [
                    { startTime: [0, 0, 1], endTime: [2, 0, 1], shader: "a", global: false, vars: { power: "#shared" } },
                    { startTime: [4, 0, 1], endTime: [6, 0, 1], shader: "b", global: false, vars: { power: "#shared" } },
                ],
            }],
            orphanLines: [], judgeLineGroups: ["Default"],
        } as unknown as ChartDataKPA2);
        const dumped = chart.dumpKPA();
        expect(dumped.eventNodeSequences.filter(seq => seq.id === "#shared")).toHaveLength(1);
        expect(dumped.effects![0]!.events[1]!.vars!.power).toBe("#shared");
    });
});

describe("动画变量 / 导出到Phira时的线性化", () => {
    /**
     * 构造一条用指定求值器的变量序列，并挂到一个特效上
     *
     * @param evaluator 求值器数据
     * @param valueType 序列类型（数值/向量）
     * @param startValue 关键帧起始值
     * @param endValue 关键帧结束值
     */
    const chartWithEvaluator = (
        evaluator: unknown,
        valueType: EventType = EventType.effectVarNumber,
        startValue: number | number[] = 0,
        endValue: number | number[] = 1
    ) => Chart.fromKPAJSON({
        version: 212, $schema: "", duration: 30,
        bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
        templateEasings: [], wrapperEasings: [], macroEvaluators: [], timeMacros: [], valueMacros: [], noteMacros: [],
        eventNodeSequences: [{
            type: valueType,
            id: "#fx.var",
            events: [{
                start: startValue,
                end: endValue,
                startTime: [0, 0, 1],
                endTime: [4, 0, 1],
                evaluator,
                startLinkedMacro: [],
                endLinkedMacro: [],
            }],
            final: {
                start: endValue,
                startTime: [4, 0, 1],
                evaluator: { type: 0, easing: { type: 0, identifier: 1 } },
                linkedMacro: [],
            },
        }],
        info: { level: "1", name: "anim", charter: "", illustrator: "", composer: "" },
        ui: {}, offset: 0,
        video: { name: { id: "@video.name", events: [] } },
        effects: [{
            id: "#0.fx", line: 0,
            events: [{
                startTime: [0, 0, 1], endTime: [4, 0, 1], shader: "s", global: false,
                vars: { power: "#fx.var" },
            }],
        }],
        orphanLines: [], judgeLineGroups: ["Default"],
    } as unknown as ChartDataKPA2);

    it("表达式求值器被插值成折线（Phira没有表达式缓动）", () => {
        const chart = chartWithEvaluator({ type: 1, jsExpr: "t*t*100" });
        const effect = new ExtraJsonCompiler(chart).compile().effects[0]!;
        const power = effect.vars!.power as Exclude<PhiraAnimVar<number>, number>;
        expect(Array.isArray(power)).toBe(true);
        // 4拍 / (1/16) = 64段折线，全部线性
        expect(power).toHaveLength(64);
        for (const each of power) {
            expect(each.easingType).toBe(1);
        }
        // 折线顶点落在原曲线上
        for (const each of power) {
            const t = beats(each.endTime) / 4;
            expect(each.end).toBeCloseTo(t * t * 100, 5);
        }
    });

    it("贝塞尔缓动也能导出（easingType 为1的折线）", () => {
        const chart = chartWithEvaluator({ type: 0, easing: { type: 2, bezier: [0.25, 0.1, 0.25, 1] } }, EventType.effectVarNumber, 0, 100);
        const effect = new ExtraJsonCompiler(chart).compile().effects[0]!;
        const power = effect.vars!.power as Exclude<PhiraAnimVar<number>, number>;
        expect(power.length).toBe(64);
        expect(power.every(each => each.easingType === 1)).toBe(true);
        // 首尾仍然是0和100
        expect(power[0]!.start).toBe(0);
        expect(power[power.length - 1]!.end).toBeCloseTo(100, 5);
        // 贝塞尔单调，采样值也单调
        for (let i = 1; i < power.length; i++) {
            expect(power[i]!.end).toBeGreaterThanOrEqual(power[i - 1]!.end - 1e-9);
        }
    });

    it("向量变量线性化时逐分量采样", () => {
        const chart = chartWithEvaluator(
            { type: 1, jsExpr: "[t*2, t*4]" },
            EventType.effectVarVector,
            [0, 0],
            [2, 4]
        );
        const power = new ExtraJsonCompiler(chart).compile().effects[0]!.vars!.power as Exclude<PhiraAnimVar<number[]>, number>;
        expect(power).toHaveLength(64);
        expect(power[0]!.start).toEqual([0, 0]);
        // 第32段结束在2拍处，t = 0.5
        expect(power[31]!.end[0]).toBeCloseTo(1, 5);
        expect(power[31]!.end[1]).toBeCloseTo(2, 5);
        expect(power[63]!.end[0]).toBeCloseTo(2, 5);
        expect(power[63]!.end[1]).toBeCloseTo(4, 5);
    });

    it("普通缓动变量不会被打散成折线", () => {
        const chart = chartWithEvaluator({ type: 0, easing: { type: 0, identifier: 2 } });
        const effect = new ExtraJsonCompiler(chart).compile().effects[0]!;
        const power = effect.vars!.power as Exclude<PhiraAnimVar<number>, number>;
        expect(power).toHaveLength(1);
        expect(power[0]!.easingType).toBe(2);
        expect(beats(power[0]!.startTime)).toBe(0);
        expect(beats(power[0]!.endTime)).toBe(4);
    });
});

describe("动画变量 / 视频", () => {
    const twoVideos = () => build([], [
        {
            path: "a.mp4", time: [0, 0, 1], scale: "fit",
            alpha: [keyframe([0, 0, 1], [2, 0, 1], 0, 1)],
            dim: 0.25,
        },
        {
            path: "b.mp4", time: [2, 0, 1], scale: "fit",
            alpha: 0.5,
            dim: [keyframe([2, 0, 1], [4, 0, 1], 0, 1)],
        },
    ]);

    it("alpha/dim 是视频局部时间", () => {
        const chart = twoVideos();
        const [first, second] = BgVideo.sort(chart.videos);
        expect(first!.startBeats).toBe(0);
        expect(first!.alpha!.getValueAt(1)).toBeCloseTo(0.5);
        expect(first!.dim!.getValueAt(3)).toBe(0.25);
        // 第二个视频的变量以它自己的起点（2 拍）为 0
        expect(second!.time).toEqual([2, 0, 1]);
        expect(second!.dim!.getValueAt(0)).toBe(0);
        expect(second!.dim!.getValueAt(2)).toBeCloseTo(1);
        expect(second!.evalDim(3)).toBeCloseTo(0.5);
    });

    it("视频之间不互相截断（结束由媒体时长决定）", () => {
        const chart = twoVideos();
        const [first, second] = BgVideo.sort(chart.videos);
        // 第二个视频开始之后，第一个视频的序列仍然可求值
        expect(first!.startedAt(3)).toBe(true);
        expect(first!.evalAlpha(3)).toBe(1);
        expect(second!.startedAt(1)).toBe(false);
        expect(second!.startedAt(3)).toBe(true);
    });

    it("KPA里按视频存ID，重新读回等价", () => {
        const chart = twoVideos();
        const kpa = chart.dumpKPA();
        const dumped = kpa.videos!;
        expect(dumped).toHaveLength(2);
        const [first, second] = BgVideo.sort(chart.videos);
        expect(dumped[0]!.id).toBe(first!.id);
        expect(dumped[0]!.alpha).toBe(`#video.${first!.id}.alpha`);
        expect(dumped[1]!.dim).toBe(`#video.${second!.id}.dim`);
        expect(kpa.eventNodeSequences.some(seq => seq.id === dumped[1]!.dim)).toBe(true);

        const reloaded = Chart.fromKPAJSON(kpa);
        const [, secondBack] = BgVideo.sort(reloaded.videos);
        expect(secondBack!.evalDim(3)).toBeCloseTo(0.5);
        expect(secondBack!.evalAlpha(3)).toBe(0.5);
    });

    it("导出Phira时把段起点加回去", () => {
        const chart = twoVideos();
        const videos = new ExtraJsonCompiler(chart).dumpVideos();
        expect(videos).toHaveLength(2);
        // 第二段的关键帧要从0平移到2拍
        const dim = videos[1]!.dim as Exclude<typeof videos[1]["dim"], number>;
        expect(beats(dim[0]!.startTime)).toBeCloseTo(2);
        expect(beats(dim[0]!.endTime)).toBeCloseTo(4);
        expect(dim[0]!.start).toBe(0);
        expect(dim[0]!.end).toBe(1);
    });

    it("常量型变量导出为常量", () => {
        const videos = new ExtraJsonCompiler(twoVideos()).dumpVideos();
        expect(videos[1]!.alpha).toBe(0.5);
    });
});

describe("动画变量 / 旧格式兼容", () => {
    const linearEvaluator = { type: 0, easing: { type: 0, identifier: 1 } };
    const event = (
        start: number,
        end: number,
        startTime: [number, number, number],
        endTime: [number, number, number]
    ) => ({
        start, end, startTime, endTime,
        evaluator: linearEvaluator,
        startLinkedMacro: [], endLinkedMacro: [],
    });
    const finalNode = (start: number, startTime: [number, number, number]) => ({
        start, startTime, evaluator: linearEvaluator, linkedMacro: [],
    });

    /** 最小可用的KPA2骨架 */
    const baseKPA = () => ({
        version: 212, $schema: "", duration: 30,
        bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
        templateEasings: [], wrapperEasings: [], macroEvaluators: [],
        timeMacros: [], valueMacros: [], noteMacros: [],
        eventNodeSequences: [],
        info: { level: "1", name: "legacy", charter: "", illustrator: "", composer: "" },
        ui: {}, offset: 0,
        video: { name: { id: "@video.name", events: [] } },
        effects: [],
        orphanLines: [], judgeLineGroups: ["Default"],
    });

    it("effects[].vars 里内联的变量序列仍然能读，导出时落成ID引用", () => {
        const data = baseKPA();
        (data as any).effects = [{
            id: "#0.fx", line: 0,
            events: [{
                startTime: [2, 0, 1], endTime: [6, 0, 1], shader: "s", global: false,
                vars: {
                    power: {
                        id: "#legacy.power",
                        type: EventType.effectVarNumber,
                        events: [event(0, 8, [2, 0, 1], [6, 0, 1])],
                        final: finalNode(8, [6, 0, 1]),
                    },
                },
            }],
        }];

        const chart = Chart.fromKPAJSON(data as unknown as ChartDataKPA2);
        const effect = [...chart.effects[0]!.effects()][0]!;
        // 内联的绝对时间会被重新编码成"0 = 特效起点"
        expect(effect.evalVar("power", 2)).toBe(0);
        expect(effect.evalVar("power", 4)).toBeCloseTo(4);
        expect(effect.evalVar("power", 6)).toBe(8);
        expect(beats(effect.vars.get("power")!.head.next!.time)).toBe(0);

        const dumped = chart.dumpKPA();
        const ref = dumped.effects![0]!.events[0]!.vars!.power;
        expect(typeof ref).toBe("string");
        expect(dumped.eventNodeSequences.some(seq => seq.id === ref)).toBe(true);
    });

    it("旧格式 video.name + 谱面级 alpha/dim 会迁移成视频列表", () => {
        const data = baseKPA();
        (data as any).video = {
            name: {
                id: "@video.name",
                events: [
                    { time: [0, 0, 1], value: "a.mp4", scale: 0 },
                    { time: [2, 0, 1], value: "b.mp4", scale: 0 },
                ],
            },
            // 旧旧格式：全谱拉通，alpha 0→1、dim 1→0，都铺在 [0, 4)
            alpha: {
                id: "@video.alpha", type: EventType.videoAlpha,
                events: [event(0, 1, [0, 0, 1], [4, 0, 1])],
                final: finalNode(1, [4, 0, 1]),
            },
            dim: {
                id: "@video.dim", type: EventType.videoDim,
                events: [event(1, 0, [0, 0, 1], [4, 0, 1])],
                final: finalNode(0, [4, 0, 1]),
            },
        };

        const chart = Chart.fromKPAJSON(data as unknown as ChartDataKPA2);
        expect(chart.videos).toHaveLength(2);
        const [first, second] = BgVideo.sort(chart.videos);
        expect(first!.path).toBe("a.mp4");
        expect(first!.evalAlpha(1)).toBeCloseTo(0.25);
        expect(first!.evalDim(1)).toBeCloseTo(0.75);
        // 第二个视频的序列以它自己的起点（2 拍）为 0，取值接着原曲线
        expect(second!.evalAlpha(3)).toBeCloseTo(0.75);
        expect(second!.evalDim(3)).toBeCloseTo(0.25);

        // 导出时不再写旧格式，而是视频列表 + 序列ID
        const dumped = chart.dumpKPA();
        expect((dumped as { video?: unknown }).video).toBeUndefined();
        expect(dumped.videos![1]!.alpha).toBe(second!.alpha!.id);
        expect(dumped.videos![1]!.dim).toBe(second!.dim!.id);
    });

    it("视频变量序列的ID在KPA往返里保持稳定", () => {
        const chart = build([], [
            { path: "a.mp4", time: [0, 0, 1], scale: "fit", alpha: 0.5, dim: 0 },
            { path: "b.mp4", time: [2, 0, 1], scale: "fit", alpha: 0.5, dim: 0 },
        ]);
        const first = chart.dumpKPA();
        const second = Chart.fromKPAJSON(first).dumpKPA();
        expect(second.videos!.map(each => each.alpha))
            .toEqual(first.videos!.map(each => each.alpha));
        expect(second.videos!.map(each => each.dim))
            .toEqual(first.videos!.map(each => each.dim));
        expect(second.videos!.map(each => each.id))
            .toEqual(first.videos!.map(each => each.id));
    });

    it("空路径条目被丢弃并告警", () => {
        const data = baseKPA();
        (data as any).video = {
            name: {
                id: "@video.name",
                events: [
                    { time: [0, 0, 1], value: "", scale: 0 },
                    { time: [2, 0, 1], value: "b.mp4", scale: 0 },
                ],
            },
        };
        const warnings = captureWarnings(() => Chart.fromKPAJSON(data as unknown as ChartDataKPA2));
        const chart = Chart.fromKPAJSON(data as unknown as ChartDataKPA2);
        expect(chart.videos).toHaveLength(1);
        expect(chart.videos[0]!.path).toBe("b.mp4");
        expect(warnings.filter(w => /Video path is empty/i.test(w))).not.toHaveLength(0);
    });
});

describe("动画变量 / 零长度关键帧（值标记）", () => {
    it("首帧为零长度时它就是初始值，一直保持到下个关键帧", () => {
        const chart = build([singleEffect([0, 0, 1], [8, 0, 1], {
            power: [
                keyframe([0, 0, 1], [0, 0, 1], 0, 0),
                keyframe([4, 0, 1], [6, 0, 1], 0.2, 0),
            ],
        })]);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 0)).toBe(0);
        expect(effect.evalVar("power", 3.9)).toBe(0);
        expect(effect.evalVar("power", 4)).toBeCloseTo(0.2);
        expect(effect.evalVar("power", 5)).toBeCloseTo(0.1);
        expect(effect.evalVar("power", 6)).toBe(0);
    });

    it("中间的零长度帧保持到下个事件的开始", () => {
        const chart = build([singleEffect([0, 0, 1], [8, 0, 1], {
            power: [
                keyframe([0, 0, 1], [2, 0, 1], 0, 1),
                keyframe([2, 0, 1], [2, 0, 1], 5, 5),
                keyframe([4, 0, 1], [6, 0, 1], 5, 0),
            ],
        })]);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 2)).toBeCloseTo(5);
        expect(effect.evalVar("power", 3)).toBeCloseTo(5);
        expect(effect.evalVar("power", 4)).toBeCloseTo(5);
        expect(effect.evalVar("power", 5)).toBeCloseTo(2.5);
    });

    it("只有零长度帧时整个变量是常量", () => {
        const chart = build([singleEffect([0, 0, 1], [8, 0, 1], {
            power: [keyframe([3, 0, 1], [3, 0, 1], 7, 7)],
        })]);
        const effect = firstEffect(chart);
        expect(effect.evalVar("power", 0)).toBe(7);
        expect(effect.evalVar("power", 100)).toBe(7);
    });

    it("落在起始时刻的零长度帧不再报越界", () => {
        const warnings = captureWarnings(() => build([singleEffect([2, 0, 1], [6, 0, 1], {
            power: [
                keyframe([2, 0, 1], [2, 0, 1], 0, 0),
                keyframe([4, 0, 1], [6, 0, 1], 0, 1),
            ],
        })]));
        expect(warnings.filter(warning => /out of range/i.test(warning))).toHaveLength(0);
    });

    it("零长度帧保持的是它的 end 值（PZP getEventValue 语义）", () => {
        const chart = build([singleEffect([0, 0, 1], [8, 0, 1], {
            power: [
                keyframe([2, 0, 1], [2, 0, 1], 0.8, 1),
                keyframe([6, 0, 1], [7, 0, 1], 1, 0.5),
            ],
        })]);
        const effect = firstEffect(chart);
        // 标记 0.8 -> 1：PZP 里「2 拍起值为 1」，不是 0.8
        expect(effect.evalVar("power", 3)).toBeCloseTo(1);
        expect(effect.evalVar("power", 6)).toBeCloseTo(1);
        expect(effect.evalVar("power", 6.5)).toBeCloseTo(0.75);
    });

    it("倒挂的关键帧仍然被丢弃", () => {
        const chart = build([singleEffect([0, 0, 1], [8, 0, 1], {
            power: [keyframe([4, 0, 1], [2, 0, 1], 0, 1)],
        })]);
        expect(firstEffect(chart).vars.has("power")).toBe(false);
    });
});
