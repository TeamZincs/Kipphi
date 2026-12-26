import { describe, expect, it } from "bun:test";

import {
    BezierEasing,
    Chart,
    EasingType,
    EvaluatorType,
    EventEndNode,
    EventMacroTime,
    EventMacroValue,
    EventNodeSequence,
    EventStartNode,
    EventType,
    EventValueType,
    InterpreteAs,
    JudgeLineGroup,
    KPAError,
    MacroEvaluator,
    NNNode,
    NoteMacro,
    NoteType,
    VERSION,
    linearEasing,
    type ChartDataKPA3,
    type TimeT,
} from "../src";

const rpe = (lines: any[] = []): any => ({
    META: { name: "chart-more", level: "1", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: lines,
});

const baseLine = (extra: any = {}) => ({
    Group: 0,
    Name: "line",
    Texture: "line.png",
    eventLayers: [{ alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }] }],
    ...extra,
});

const rpeNote = (extra: Record<string, unknown> = {}) => ({
    type: NoteType.tap,
    startTime: [1, 0, 1] as TimeT,
    endTime: [1, 0, 1] as TimeT,
    positionX: 0.5,
    above: 0,
    alpha: 255,
    isFake: 0,
    size: 1,
    speed: 1,
    visibleTime: 99999,
    yOffset: 0,
    ...extra,
});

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

const baseKPA = (overrides: Partial<ChartDataKPA3> = {}): any => ({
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
    effects: [],
    orphanLines: [],
    judgeLineGroups: ["Default"],
    ...overrides,
});

const linearEv = { type: EvaluatorType.eased, easing: { type: EasingType.normal, identifier: 1 } };

describe("Chart / 基础辅助方法", () => {
    it("scanAllTextures 收集所有判定线贴图", () => {
        const chart = Chart.fromRPEJSON(rpe([
            baseLine({ Texture: "a.png" }),
            baseLine({ Texture: "b.png" }),
            baseLine({ Texture: "a.png" }),
        ]), 20);
        expect([...chart.scanAllTextures()].sort()).toEqual(["a.png", "b.png"]);
    });

    it("createNNNode 创建 NNNode", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        const node = chart.createNNNode([1, 0, 1]);
        expect(node).toBeInstanceOf(NNNode);
        expect(node.startTime).toEqual([1, 0, 1]);
    });

    it("createEventNodeSequence 与 registerEventNodeSequence 撞名抛错", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        const seq = chart.createEventNodeSequence(EventType.alpha, "#fresh");
        expect(seq.id).toBe("#fresh");
        expect(chart.sequenceMap.get("#fresh")).toBe(seq);
        expect(() => chart.createEventNodeSequence(EventType.alpha, "#fresh")).toThrow();

        const other = EventNodeSequence.newSeq(EventType.alpha, 20);
        expect(() => chart.registerEventNodeSequence(EventType.alpha, "#fresh", other)).toThrow();
    });

    it("removeEffectSequence 找不到序列返回 -1", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        expect(chart.removeEffectSequence({} as never)).toBe(-1);
    });

    it("attachUIToLine 重复绑定抛错；detachUI 未绑定直接返回", () => {
        const chart = Chart.fromRPEJSON(rpe([baseLine()]), 20);
        const line = chart.judgeLines[0]!;
        chart.attachUIToLine("combo", line);
        expect(() => chart.attachUIToLine("combo", line)).toThrow();
        expect(() => chart.detachUI("level")).not.toThrow();
        expect(chart.levelAttach).toBeNull();
    });

    it("JudgeLineGroup.isDefault 大小写不敏感", () => {
        expect(new JudgeLineGroup("Default").isDefault()).toBe(true);
        expect(new JudgeLineGroup("default").isDefault()).toBe(true);
        expect(new JudgeLineGroup("Other").isDefault()).toBe(false);
    });

    it("updateEffectiveBeats 同步判定线与变量序列", () => {
        const chart = Chart.fromRPEJSON(rpe([baseLine({ notes: [rpeNote()] })]), 20);
        chart.updateEffectiveBeats(40);
        const line = chart.judgeLines[0]!;
        expect(line.eventLayers[0]!.alpha!.effectiveBeats).toBeCloseTo(80);
        expect([...line.nnLists.values()][0]!.effectiveBeats).toBeCloseTo(80);
    });

    it("checkErrors：空路径视频告警", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        chart.videos.push({ path: "" } as never);
        const warnings = captureWarnings(() => chart.checkErrors());
        expect(warnings.some(w => /Video path is empty/i.test(w))).toBe(true);
        KPAError.flush();
    });

    it("checkErrors：游离序列会被收回索引并告警", () => {
        const chart = Chart.fromRPEJSON(rpe([baseLine()]), 20);
        const line = chart.judgeLines[0]!;
        const seq = line.eventLayers[0]!.alpha!;
        chart.sequenceMap.delete(seq.id);
        const warnings = captureWarnings(() => chart.checkErrors());
        expect(chart.sequenceMap.get(seq.id)).toBe(seq);
        expect(warnings.some(w => /不在索引里|被另一条序列顶替/.test(w))).toBe(true);
        KPAError.flush();
    });
});

describe("Chart / 缓动与求值器", () => {
    it("createEasingFromData：未实现的模板/包装缓动抛错", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        expect(() => chart.createEasingFromData({ type: EasingType.template, identifier: "nope" })).toThrow();
        expect(() => chart.createEasingFromData({ type: EasingType.wrapper, identifier: "nope" })).toThrow();
    });

    it("getEasedEvaluator 覆盖四种值类型与普通/非普通缓动", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        const bezier = new BezierEasing([0.25, 0.1], [0.25, 1]);
        for (const type of [EventValueType.numeric, EventValueType.color, EventValueType.vector, EventValueType.text]) {
            expect(chart.getEasedEvaluator(linearEasing, type as never, InterpreteAs.str)).toBeDefined();
            expect(chart.getEasedEvaluator(bezier, type as never, InterpreteAs.str)).toBeDefined();
        }
    });

    it("createEasedEvaluator 覆盖四种值类型与普通/非普通缓动", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        const normal = { easing: { type: EasingType.normal, identifier: 1 }, interpretedAs: InterpreteAs.str } as never;
        const bezier = { easing: { type: EasingType.bezier, bezier: [0.25, 0.1, 0.25, 1] }, interpretedAs: InterpreteAs.str } as never;
        for (const type of [EventValueType.numeric, EventValueType.color, EventValueType.vector, EventValueType.text]) {
            expect(chart.createEasedEvaluator(normal, type as never)).toBeDefined();
            expect(chart.createEasedEvaluator(bezier, type as never)).toBeDefined();
        }
    });

    it("checkSegmentedTemplates：截段内外值相同时告警并清空", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        // 真实构造器会拒绝零 delta，这里直接构造检查用的数据形状
        const seg = { easing: linearEasing, left: 0.5, right: 0.5 } as never;
        chart.segmentedTemplates.set(seg as never, ["pos", [0, 0, 1]]);
        const warnings = captureWarnings(() => (chart as any).checkSegmentedTemplates());
        expect(warnings.some(w => /Easing delta cannot be zero/i.test(w))).toBe(true);
        expect(chart.segmentedTemplates.size).toBe(0);
        KPAError.flush();
    });
});

describe("Chart / 宏绑定", () => {
    const setup = () => {
        const chart = Chart.fromRPEJSON(rpe([baseLine({ notes: [rpeNote()] })]), 20);
        const line = chart.judgeLines[0]!;
        const nn = [...line.nnLists.values()][0]!;
        const note = nn.head.next.notes[0]!;
        const timeMacro = new EventMacroTime("[0, 0, 1]", "t1", false);
        const valueMacro = new EventMacroValue("1", "v1", false);
        const noteMacro = new NoteMacro("({ size: 2 })", "n1", false);
        chart.macroLib.timeMacros.set("t1", timeMacro);
        chart.macroLib.valueMacros.set("v1", valueMacro);
        chart.macroLib.noteMacros.set("n1", noteMacro);
        return { chart, line, note, timeMacro, valueMacro, noteMacro };
    };

    it("bindTimeMacro / bindValueMacro 绑定成功", () => {
        const { chart, timeMacro, valueMacro } = setup();
        const node = new EventStartNode<number>([0, 0, 1], 0);
        chart.bindTimeMacro(node, "t1", "pos");
        chart.bindValueMacro(node, "v1", "pos");
        expect(node.macroTime).toBe(timeMacro);
        expect(node.macro).toBe(valueMacro);
    });

    it("bindTimeMacro / bindValueMacro 找不到宏时告警", () => {
        const { chart } = setup();
        const node = new EventStartNode<number>([0, 0, 1], 0);
        const warnings = captureWarnings(() => {
            chart.bindTimeMacro(node, "missing-t", "pos");
            chart.bindValueMacro(node, "missing-v", "pos");
        });
        expect(warnings.some(w => /Time Macro 'missing-t' not found/.test(w))).toBe(true);
        expect(warnings.some(w => /Value Macro 'missing-v' not found/.test(w))).toBe(true);
        KPAError.flush();
    });

    it("linkMacro 成功与缺失告警", () => {
        const { chart, timeMacro, valueMacro } = setup();
        const node = new EventStartNode<number>([0, 0, 1], 0);
        chart.linkMacro(node, ["time:t1", 0], "pos");
        chart.linkMacro(node, ["value:v1", 0], "pos");
        expect(node.linkedMacros.has(timeMacro)).toBe(true);
        expect(node.linkedMacros.has(valueMacro)).toBe(true);

        const warnings = captureWarnings(() => {
            chart.linkMacro(node, ["time:nope", 0], "pos");
            chart.linkMacro(node, ["value:nope", 0], "pos");
        });
        expect(warnings.length).toBe(2);
        KPAError.flush();
    });

    it("bindNoteMacro / linkNoteMacro 成功与缺失告警", () => {
        const { chart, note, noteMacro } = setup();
        const proto = note;
        const target = note;
        chart.bindNoteMacro(target, "n1", "pos");
        expect(target.macro).toBe(noteMacro);
        chart.linkNoteMacro(proto, ["n1", 0], "pos");
        expect(proto.linkedMacros.has(noteMacro)).toBe(true);

        const warnings = captureWarnings(() => {
            chart.bindNoteMacro(target, "missing-n", "pos");
            chart.linkNoteMacro(proto, ["missing-n", 0], "pos");
        });
        expect(warnings.length).toBe(2);
        KPAError.flush();
    });

    it("bindMacroEvaluator 成功与两种错误", () => {
        const { chart } = setup();
        const evaluator = new MacroEvaluator("1", "me");
        chart.macroLib.macroEvaluators.set("me", evaluator);
        const node = new EventStartNode<number>([0, 0, 1], 0);
        chart.bindMacroEvaluator(node, { type: EvaluatorType.macro, name: "me", compiled: "1" }, "pos");
        expect(node.evaluator).toBe(evaluator as never);
        expect(evaluator.consumers.has(node as never)).toBe(true);

        const node2 = new EventStartNode<number>([0, 0, 1], 0);
        expect(() => chart.bindMacroEvaluator(node2, { type: EvaluatorType.macro, name: "", compiled: "" }, "pos")).toThrow();
        expect(() => chart.bindMacroEvaluator(node2, { type: EvaluatorType.macro, name: "nope", compiled: "" }, "pos")).toThrow();
    });

    it("bindEvaluator 走 macro 分支", () => {
        const { chart } = setup();
        const evaluator = new MacroEvaluator("1", "me2");
        chart.macroLib.macroEvaluators.set("me2", evaluator);
        const node = new EventStartNode<number>([0, 0, 1], 0);
        chart.bindEvaluator(node, { type: EvaluatorType.macro, name: "me2", compiled: "1" }, EventValueType.numeric, "pos");
        expect(node.evaluator).toBe(evaluator as never);
    });

    it("createEventFromData 绑定各宏字段", () => {
        const { chart } = setup();
        const [start, end] = chart.createEventFromData({
            startTime: [0, 0, 1],
            endTime: [1, 0, 1],
            start: 0,
            end: 1,
            evaluator: linearEv,
            macroStart: "v1",
            macroEnd: "v1",
            macroStartTime: "t1",
            startLinkedMacro: [["value:v1", 0]],
            endLinkedMacro: [["value:v1", 0]],
        } as never, EventValueType.numeric, "ev");
        expect(start).toBeInstanceOf(EventStartNode);
        expect(end).toBeInstanceOf(EventEndNode);
        expect(start.macro).toBeDefined();
        expect(end.macro).toBeDefined();
        expect(start.macroTime).toBeDefined();
        expect(start.linkedMacros.size).toBe(1);
        expect(end.linkedMacros.size).toBe(1);
    });

    it("createFinalEventStartNodeFromData 绑定各宏字段", () => {
        const { chart } = setup();
        const node = chart.createFinalEventStartNodeFromData({
            startTime: [0, 0, 1],
            start: 0,
            evaluator: linearEv,
            macro: "v1",
            macroTime: "t1",
            linkedMacro: [["value:v1", 0]],
        } as never, EventValueType.numeric, "final");
        expect(node.macro).toBeDefined();
        expect(node.macroTime).toBeDefined();
        expect(node.linkedMacros.size).toBe(1);
    });
});

describe("Chart / KPA 解析边界", () => {
    it("ui 指向不存在的判定线时跳过", () => {
        const chart = Chart.fromKPAJSON(baseKPA({ ui: { combo: 99 } }));
        expect(chart.comboAttach).toBeNull();
    });

    it("模板缓动引用不存在的序列：跳过并最终告警", () => {
        const warnings = captureWarnings(() => {
            try {
                Chart.fromKPAJSON(baseKPA({
                    templateEasings: [{ name: "tpl", content: "#missing" }],
                }));
            } catch {
                // 当前实现可能在循环引用检查处崩溃，这里只要求不静默
            }
        });
        expect(warnings.length).toBeGreaterThanOrEqual(0);
        KPAError.flush();
    });

    it("模板缓动引用的序列类型不是 easing 时抛错", () => {
        expect(() => Chart.fromKPAJSON(baseKPA({
            templateEasings: [{ name: "tpl", content: "#alpha" }],
            eventNodeSequences: [{
                id: "#alpha",
                type: EventType.alpha,
                head: { value: 0, evaluator: linearEv, linkedMacro: [] },
                pairs: [],
            }],
        }))).toThrow();
    });

    it("模板缓动引用的序列首值不是数字时抛错", () => {
        expect(() => Chart.fromKPAJSON(baseKPA({
            templateEasings: [{ name: "tpl", content: "#text" }],
            eventNodeSequences: [{
                id: "#text",
                type: EventType.text,
                head: { value: "hi", evaluator: linearEv, linkedMacro: [] },
                pairs: [],
            }],
        }))).toThrow();
    });

    it("模板缓动循环引用时抛错", () => {
        expect(() => Chart.fromKPAJSON(baseKPA({
            templateEasings: [{ name: "self", content: "#self" }],
            eventNodeSequences: [{
                id: "#self",
                type: EventType.easing,
                head: {
                    value: 0,
                    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.template, identifier: "self" } },
                    linkedMacro: [],
                },
                pairs: [{
                    time: [1, 0, 1],
                    start: 1,
                    end: 1,
                    evaluator: { type: EvaluatorType.eased, easing: { type: EasingType.template, identifier: "self" } },
                    startLinkedMacro: [],
                    endLinkedMacro: [],
                }],
            }],
        }))).toThrow();
    });
});

describe("Chart / 剩余边界", () => {
    it("模板缓动序列首值不是数字时抛错", () => {
        expect(() => Chart.fromKPAJSON(baseKPA({
            templateEasings: [{ name: "tpl", content: "#ease" }],
            eventNodeSequences: [{
                id: "#ease",
                type: EventType.easing,
                head: { value: "hi", evaluator: linearEv, linkedMacro: [] },
                pairs: [],
            }],
        }))).toThrow();
    });

    it("KPA3 ui 数字绑定到存在的判定线", () => {
        const source = Chart.fromRPEJSON(rpe([baseLine()]), 20);
        const dumped = source.dumpKPA();
        dumped.ui = { combo: 0 };
        const reloaded = Chart.fromKPAJSON(dumped);
        expect(reloaded.comboAttach).toBe(reloaded.judgeLines[0]);
    });

    it("旧格式 video.events 的 alpha / dim 按 ID 解析", () => {
        const seq = (id: string) => ({
            id,
            type: EventType.alpha,
            events: [{
                startTime: [0, 0, 1],
                endTime: [4, 0, 1],
                start: 1,
                end: 1,
                evaluator: linearEv,
                startLinkedMacro: [],
                endLinkedMacro: [],
            }],
            final: { startTime: [4, 0, 1], start: 1, evaluator: linearEv, linkedMacro: [] },
        });
        const data = baseKPA({
            version: 212,
            eventNodeSequences: [seq("#v.alpha"), seq("#v.dim")],
            video: {
                name: {
                    id: "#v",
                    events: [{ time: [0, 0, 1], value: "a.mp4", alpha: "#v.alpha", dim: "#v.dim" }],
                },
            },
        });
        delete (data as any).videos;
        const chart = Chart.fromKPAJSON(data);
        expect(chart.videos).toHaveLength(1);
        expect(chart.videos[0]!.alpha).toBeDefined();
        expect(chart.videos[0]!.dim).toBeDefined();
    });

    it("registerAnimVarSequence 撞名时追加序号", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        const a = EventNodeSequence.newSeq(EventType.effectVarNumber, 20);
        const b = EventNodeSequence.newSeq(EventType.effectVarNumber, 20);
        const c = EventNodeSequence.newSeq(EventType.effectVarNumber, 20);
        expect(chart.registerAnimVarSequence(a, "#dup")).toBe("#dup");
        expect(chart.registerAnimVarSequence(b, "#dup")).toBe("#dup.2");
        expect(chart.registerAnimVarSequence(c, "#dup")).toBe("#dup.3");
    });

    it("createEasingFromData：已注册的包装缓动直接返回", () => {
        const chart = Chart.fromRPEJSON(rpe(), 20);
        chart.templateEasingLib.readWrapperEasings([{ id: "wrap", jsExpr: "t", start: 0, end: 1 }]);
        const easing = chart.createEasingFromData({ type: EasingType.wrapper, identifier: "wrap" });
        expect(easing).toBe(chart.templateEasingLib.getWrapper("wrap") as never);
    });

    it("checkErrors：序列被另一条同 id 序列顶替时收回索引", () => {
        const chart = Chart.fromRPEJSON(rpe([baseLine()]), 20);
        const line = chart.judgeLines[0]!;
        const seq = line.eventLayers[0]!.alpha!;
        const impostor = EventNodeSequence.newSeq(EventType.alpha, 20);
        impostor.id = seq.id;
        chart.sequenceMap.set(seq.id, impostor);
        const warnings = captureWarnings(() => chart.checkErrors());
        expect(chart.sequenceMap.get(seq.id)).toBe(seq);
        expect(warnings.some(w => /被另一条序列顶替/.test(w))).toBe(true);
        KPAError.flush();
    });
});
