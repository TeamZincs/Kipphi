import { describe, expect, it } from "bun:test";

import {
    Chart,
    EventType,
    VERSION,
    type ChartDataKPA3,
    type EventNodeSequenceDataKPA3,
    type TimeT,
} from "../src";

/** KPA 里最普通的线性求值器 */
const linear = { type: 0, easing: { type: 0, identifier: 1 } } as const;

const beats = (t: TimeT) => t[0] + t[1] / t[2];

/** 收集构建期间的所有 warn */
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

/** 最小的 KPA3 谱面骨架 */
const baseKPA = (): ChartDataKPA3 => ({
    version: VERSION,
    $schema: "",
    duration: 30,
    bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
    templateEasings: [],
    wrapperEasings: [],
    macroEvaluators: [],
    timeMacros: [],
    valueMacros: [],
    noteMacros: [],
    eventNodeSequences: [],
    info: { level: "1", name: "kpa3", charter: "", illustrator: "", composer: "" },
    ui: {},
    offset: 0,
    videos: [],
    effects: [{
        id: "#0.fx",
        line: 0,
        events: [{
            startTime: [0, 0, 1],
            endTime: [4, 0, 1],
            shader: "s",
            global: false,
            vars: { power: "#fx.power" },
        }],
    }],
    orphanLines: [],
    judgeLineGroups: ["Default"],
} as unknown as ChartDataKPA3);

/** 一条 0 → 8（2 拍）→ 保持 → 8（4 拍）的变量序列 */
const powerSequence = (): EventNodeSequenceDataKPA3<number> => ({
    id: "#fx.power",
    type: EventType.effectVarNumber,
    head: { value: 0, evaluator: linear, linkedMacro: [] },
    pairs: [
        { time: [2, 0, 1], end: 8, start: 8, evaluator: linear, endLinkedMacro: [], startLinkedMacro: [] },
        { time: [4, 0, 1], end: 8, start: 8, evaluator: linear, endLinkedMacro: [], startLinkedMacro: [] },
    ],
});

describe("KPA3 / 事件序列新结构", () => {
    it("版本号是 300000（3.0.0）", () => {
        expect(VERSION).toBe(300000);
    });

    it("首节点 + 节点对：求值正确", () => {
        const kpa = baseKPA();
        kpa.eventNodeSequences = [powerSequence()];

        const chart = Chart.fromKPAJSON(kpa);
        const effect = [...chart.effects[0]!.effects()][0]!;
        expect(effect.evalVar("power", 0)).toBe(0);
        expect(effect.evalVar("power", 1)).toBeCloseTo(4);
        expect(effect.evalVar("power", 2)).toBe(8);
        expect(effect.evalVar("power", 3)).toBe(8);
        expect(effect.evalVar("power", 4)).toBe(8);
    });

    it("导出仍是同一结构（head + pairs），并且往返取值一致", () => {
        const kpa = baseKPA();
        kpa.eventNodeSequences = [powerSequence()];

        const dumped = Chart.fromKPAJSON(kpa).dumpKPA();
        expect(dumped.version).toBe(300000);
        const seq = dumped.eventNodeSequences.find(each => each.id === "#fx.power")!;
        expect(seq.head.value).toBe(0);
        expect(beats(seq.pairs[0]!.time)).toBeCloseTo(2);
        expect(seq.pairs[0]!.end).toBe(8);
        expect(seq.pairs[0]!.start).toBe(8);
        expect(seq.pairs[1]!.end).toBe(8);

        // 来回一次结构不变
        const again = Chart.fromKPAJSON(dumped).dumpKPA();
        const seq2 = again.eventNodeSequences.find(each => each.id === "#fx.power")!;
        expect(seq2).toEqual(seq);
    });

    it("值不连续时 end 与 start 可以不同", () => {
        const kpa = baseKPA();
        const seq = powerSequence();
        // 2 拍处从 8 跳到 3（结束节点 8、开始节点 3）
        seq.pairs[0] = { ...seq.pairs[0]!, end: 8, start: 3 } as (typeof seq.pairs)[number];
        seq.pairs[1] = { ...seq.pairs[1]!, end: 6, start: 6 } as (typeof seq.pairs)[number];
        kpa.eventNodeSequences = [seq];

        const chart = Chart.fromKPAJSON(kpa);
        const dumped = chart.dumpKPA();
        const back = dumped.eventNodeSequences.find(each => each.id === "#fx.power")!;
        expect(back.pairs[0]!.end).toBe(8);
        expect(back.pairs[0]!.start).toBe(3);
        expect(back.pairs[1]!.end).toBe(6);
    });

    it("只有首节点（pairs 为空）时值是常量", () => {
        const kpa = baseKPA();
        kpa.eventNodeSequences = [{
            id: "#fx.power",
            type: EventType.effectVarNumber,
            head: { value: 5, evaluator: linear, linkedMacro: [] },
            pairs: [],
        }];
        const chart = Chart.fromKPAJSON(kpa);
        const effect = [...chart.effects[0]!.effects()][0]!;
        expect(effect.evalVar("power", 0)).toBe(5);
        expect(effect.evalVar("power", 100)).toBe(5);

        const dumped = chart.dumpKPA();
        const seq = dumped.eventNodeSequences.find(each => each.id === "#fx.power")!;
        expect(seq.pairs).toEqual([]);
        expect(seq.head.value).toBe(5);
    });

    it("节点对时间倒挂会 warn（旧格式同样有这条告警）", () => {
        const kpa = baseKPA();
        const seq = powerSequence();
        seq.pairs[1] = { ...seq.pairs[1]!, time: [1, 0, 1] } as (typeof seq.pairs)[number];
        kpa.eventNodeSequences = [seq];

        let chart!: Chart;
        const warnings = captureWarnings(() => {
            chart = Chart.fromKPAJSON(kpa);
        });
        expect(warnings.some(line => line.includes("EventNode time is not incremental"))).toBe(true);
        // 仍然够把谱面读起来
        expect(chart.sequenceMap.has("#fx.power")).toBe(true);
    });

    it("新结构不可能产生 EVENT_NODE_NOT_DENSE", () => {
        const kpa = baseKPA();
        kpa.eventNodeSequences = [powerSequence()];

        let chart!: Chart;
        const warnings = captureWarnings(() => {
            chart = Chart.fromKPAJSON(kpa);
            chart.checkErrors();
        });
        expect(warnings.some(line => line.includes("not dense"))).toBe(false);
        expect(warnings.some(line => line.includes("EVENT_NODE_NOT_DENSE"))).toBe(false);
    });

    it("version < 300000 仍按 KPA2 的 events/final 解析", () => {
        const kpa2 = {
            version: 212,
            $schema: "",
            duration: 30,
            bpmList: [{ bpm: 120, startTime: [0, 0, 1] }],
            templateEasings: [], wrapperEasings: [], macroEvaluators: [],
            timeMacros: [], valueMacros: [], noteMacros: [],
            eventNodeSequences: [{
                id: "#fx.power",
                type: EventType.effectVarNumber,
                events: [{
                    start: 0, end: 8, startTime: [0, 0, 1], endTime: [2, 0, 1],
                    evaluator: linear, startLinkedMacro: [], endLinkedMacro: [],
                }],
                final: { start: 8, startTime: [2, 0, 1], evaluator: linear, linkedMacro: [] },
            }],
            info: { level: "1", name: "legacy", charter: "", illustrator: "", composer: "" },
            ui: {}, offset: 0,
            video: { name: { id: "@video.name", events: [] } },
            effects: [{
                id: "#0.fx", line: 0,
                events: [{
                    startTime: [0, 0, 1], endTime: [4, 0, 1], shader: "s", global: false,
                    vars: { power: "#fx.power" },
                }],
            }],
            orphanLines: [], judgeLineGroups: ["Default"],
        };
        const chart = Chart.fromKPAJSON(kpa2 as any);
        const effect = [...chart.effects[0]!.effects()][0]!;
        expect(effect.evalVar("power", 1)).toBeCloseTo(4);
        expect(effect.evalVar("power", 3)).toBe(8);

        // 导出统一成 KPA3
        const dumped = chart.dumpKPA();
        expect(dumped.version).toBe(300000);
        const seq = dumped.eventNodeSequences.find(each => each.id === "#fx.power")!;
        expect(seq.head.value).toBe(0);
        expect(beats(seq.pairs[0]!.time)).toBeCloseTo(2);
    });
});
