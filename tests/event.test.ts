import { describe, it, expect } from "bun:test";

import {
    BezierEasing,
    Chart,
    EasingType,
    EventEndNode,
    EventNode,
    EventNodeLike,
    EventNodeSequence,
    EventStartNode,
    EventType,
    ExpressionEvaluator,
    InterpreteAs,
    NumericEasedEvaluator,
    SegmentedEasing,
    TemplateEasing,
    TC,
    fixedEasing,
    linearEasing,
    type TimeT,
} from "../src";
import { NodeType } from "../src/util";

const rpe = (): any => ({
    META: { name: "event", level: "1", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [],
});

const makeChart = (duration = 20) => Chart.fromRPEJSON(rpe(), duration);

const linearEv = { type: 0, easing: { type: 0, identifier: 1 } } as const;

const starts = (seq: EventNodeSequence<any>): EventStartNode<any>[] => {
    const out: EventStartNode<any>[] = [];
    let node: any = seq.head.next;
    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);
        node = node.next;
    }
    return out;
};

const rpeEvent = (s: number, e: number, start: any = 0, end: any = start) => ({
    startTime: [s, 0, 1], endTime: [e, 0, 1], start, end,
});

const kpa2Event = (s: number, e: number, start = 0, end = start) => ({
    startTime: [s, 0, 1], endTime: [e, 0, 1], start, end,
    evaluator: linearEv, startLinkedMacro: [], endLinkedMacro: [],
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

const beats = (t: TimeT) => TC.toBeats(t);

describe("EventNode 静态方法", () => {
    it("getEasing：bezier / 字符串 / 相等 / 线性", () => {
        const chart = makeChart();
        const templates = chart.templateEasingLib;
        expect(EventNode.getEasing({ bezier: true, bezierPoints: [0.1, 0.2, 0.3, 0.4], start: 0, end: 1 } as any, templates))
            .toBeInstanceOf(BezierEasing);
        expect(EventNode.getEasing({ easingType: "foo", start: 0, end: 1 } as any, templates)).toBeUndefined();
        expect(EventNode.getEasing({ easingType: 0, start: 5, end: 5 } as any, templates)).toBe(fixedEasing);
        expect(EventNode.getEasing({ easingType: 0, start: 0, end: 1 } as any, templates)).toBe(linearEasing);
    });

    it("getEvaluator：表达式 / 字符串模板 / 参数方程缺类型抛错", () => {
        const chart = makeChart();
        const templates = chart.templateEasingLib;

        const expr = EventNode.getEvaluator({ isParametric: true, easingType: "t*10", start: 0, end: 1 } as any, templates);
        expect(expr).toBeInstanceOf(ExpressionEvaluator);
        expect(() => EventNode.getEvaluator({ isParametric: true, easingType: 5 as any, start: 0, end: 1 } as any, templates)).toThrow();
        // 字符串缓动名 → 从模板库取（库里没有就得到 undefined 包出来的求值器）
        expect(EventNode.getEvaluator({ easingType: "missing", start: 0, end: 1 } as any, templates)).toBeTruthy();
    });

    it("fromTextEvent：%P% 带小数时走 float 解析", () => {
        const chart = makeChart();
        const [start, end] = EventNode.fromTextEvent({
            startTime: [0, 0, 1], endTime: [1, 0, 1], start: "%P%1.5%P%", end: "%P%2.5%P%",
        } as any, chart.templateEasingLib);
        expect(start.value).toBe("1.5");
        expect(end.value).toBe("2.5");
        expect((start.evaluator as any).interpretedAs).toBe(InterpreteAs.float);
    });

    it("insert：放在 HEAD 之后会抛错", () => {
        const node = new EventStartNode([1, 0, 1], 0);
        node.previous = new EventNodeLike(NodeType.HEAD) as any;
        const prev = new EventStartNode([0, 0, 1], 0);
        expect(() => EventNode.insert(node, prev)).toThrow();
    });

    it("getEndStart / getStartEnd：首节点与非法节点", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.alpha, [rpeEvent(0, 1), rpeEvent(1, 2)], makeChart(), "#s");
        const first = seq.head.next as EventStartNode<number>;
        expect(() => EventNode.getEndStart(first)).toThrow();
        expect(() => EventNode.getEndStart({} as any)).toThrow();
        expect(() => EventNode.getStartEnd({} as any)).toThrow();
    });

    it("nextStartInJumpArray / secondPreviousStartOfEnd", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.alpha, [rpeEvent(0, 1), rpeEvent(1, 2), rpeEvent(2, 3)], makeChart(), "#s");
        const nodes = starts(seq);
        // s0 的下一对
        expect(EventNode.nextStartInJumpArray(nodes[0]!)).toBe(nodes[1]);
        // 普通节点：返回下一个 start
        expect(EventNode.nextStartInJumpArray(nodes[1]!)).toBe(nodes[2]);
        // 下一对起点是最后一个开始节点 → 返回 tail
        expect(EventNode.nextStartInJumpArray(nodes[2]!)).toBe(seq.tail);

        const endNode = nodes[0]!.next as EventEndNode<number>;
        expect(EventNode.secondPreviousStartOfEnd(endNode)).toBe(seq.head);
    });

    it("EventStartNode.dump / dumpAsFinal：旧 KPA2 导出格式", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.alpha, [rpeEvent(0, 1, 0, 10)], makeChart(), "#s");
        const first = seq.head.next as EventStartNode<number>;
        const event = first.dump();
        expect(event.start).toBe(0);
        expect(event.end).toBe(10);
        expect(beats(event.startTime)).toBeCloseTo(0);
        expect(beats(event.endTime)).toBeCloseTo(1);
        expect(event.startLinkedMacro).toEqual([]);
        expect(event.endLinkedMacro).toEqual([]);

        const finalData = first.dumpAsFinal();
        expect(finalData.start).toBe(0);
        expect(finalData.linkedMacro).toEqual([]);
    });

    it("getValueAt：求值器缺失时退化为保持当前值", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.alpha, [rpeEvent(0, 1, 3, 10)], makeChart(), "#s");
        const first = seq.head.next as EventStartNode<number>;
        (first as any).evaluator = undefined;
        expect(first.getValueAt(0.5)).toBe(3);

        // 最后节点直接返回自己的值
        const last = starts(seq)[1]!;
        expect(last.getValueAt(100)).toBe(10);

        // EventEndNode 转给前一个 start（求值器已清空 → 拿到前一个节点的值）
        const endNode = first.next as EventEndNode<number>;
        expect(endNode.getValueAt(0.5)).toBe(3);
    });

    it("getFullLocalFloorPos：最后一个开始节点没有完整积分", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.speed, [rpeEvent(0, 1, 1, 1)], makeChart(), "#s") as any;
        const last = starts(seq)[1]!;
        expect(() => last.getFullLocalFloorPos(makeChart().timeCalculator)).toThrow();
    });
});

describe("EventNodeSequence.fromRPEJSON", () => {
    it("首个事件不在 0 拍时补一对垫背节点", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.alpha, [rpeEvent(1, 2, 5, 10)], makeChart(), "#pad");
        const nodes = starts(seq);
        expect(beats(nodes[0]!.time)).toBeCloseTo(0);
        expect(nodes[0]!.value).toBe(5);
    });

    it("重叠 / 零长度事件会 warn，事件间有空隙会补节点", () => {
        const chart = makeChart();
        let seq!: EventNodeSequence<number>;
        const warnings = captureWarnings(() => {
            seq = EventNodeSequence.fromRPEJSON(
                EventType.alpha,
                [
                    rpeEvent(0, 2, 0, 10),
                    rpeEvent(1, 3, 0, 10),   // 和上一个重叠
                    rpeEvent(3, 3, 0, 10),   // 零长度
                    rpeEvent(5, 6, 0, 10),   // 与上一个之间有空隙 → 补节点
                ],
                chart,
                "#warn",
            );
        });
        expect(warnings.some(line => line.includes("EventNode time is not incremental"))).toBe(true);
        // 空隙补了一对节点：总节点数比事件数多
        expect(starts(seq).length).toBeGreaterThan(4);
    });

    it("text 类型走文本事件解析（含 %P% 前缀）", () => {
        const chart = makeChart();
        const seq = EventNodeSequence.fromRPEJSON(
            EventType.text,
            [
                { startTime: [0, 0, 1], endTime: [1, 0, 1], start: "a", end: "ab" },
                { startTime: [1, 0, 1], endTime: [2, 0, 1], start: "ab", end: "abc" },
            ] as any,
            chart,
            "#txt",
        );
        expect(seq.type).toBe(EventType.text);
        expect(seq.getValueAt(0.5)).toBe("a");
    });

    it("easing 类型的有效拍数取自最后一个事件的结束时间", () => {
        const seq = EventNodeSequence.fromRPEJSON(EventType.easing, [rpeEvent(0, 4, 0, 1)], makeChart(), "#ease");
        expect(seq.effectiveBeats).toBeCloseTo(4);
    });

    it("速度序列会顺手算出 FloorPosition", () => {
        const chart = makeChart();
        const seq = EventNodeSequence.fromRPEJSON(EventType.speed, [rpeEvent(0, 2, 1, 1)], chart, "#sp") as any;
        const last = starts(seq)[1]!;
        expect(last.floorPosition).toBeCloseTo(120, 3);
    });

    it("空事件列表取「空层」的值：速度贡献 0，不会留下 undefined 或 10", () => {
        const chart = makeChart();
        // RPE 里常见 `rotateEvents: []` / `alphaEvents: []` / `speedEvents: []`
        const alpha = EventNodeSequence.fromRPEJSON(EventType.alpha, [], chart, "#empty.alpha");
        expect(alpha.head.next!.value).toBe(0);
        expect(alpha.getValueAt(3)).toBe(0);

        const rotate = EventNodeSequence.fromRPEJSON(EventType.rotate, [], chart, "#empty.rotate");
        expect(rotate.head.next!.value).toBe(0);

        // 空速度层不贡献速度：0，而不是新建速度序列的 10（1x）
        const speed = EventNodeSequence.fromRPEJSON(EventType.speed, [], chart, "#empty.speed");
        expect(speed.head.next!.value).toBe(0);
        expect(speed.getValueAt(3)).toBe(0);
        // 对照：新建速度序列（newSeq）初值仍然是 10
        const fresh = EventNodeSequence.newSeq(EventType.speed, 20);
        expect(fresh.head.next!.value).toBe(10);
        expect(EventNodeSequence.getDefaultValueFromEventType(EventType.speed)).toBe(10);
        expect(EventNodeSequence.getDefaultValueFromEventType(EventType.speed, true)).toBe(0);

        const scaleX = EventNodeSequence.fromRPEJSON(EventType.scaleX, [], chart, "#empty.scale");
        expect(scaleX.head.next!.value).toBe(1);

        const text = EventNodeSequence.fromRPEJSON(EventType.text, [], chart, "#empty.text");
        expect(text.head.next!.value).toBe("");

        const color = EventNodeSequence.fromRPEJSON(EventType.color, [], chart, "#empty.color");
        expect(color.head.next!.value).toEqual([255, 255, 255]);
    });
});

describe("EventNodeSequence.fromKPA2JSON", () => {
    const chart = makeChart();

    it("各种不规范数据：偏移、零长、空隙、重叠、倒挂、无 final", () => {
        let seq!: EventNodeSequence<number>;
        const warnings = captureWarnings(() => {
            seq = EventNodeSequence.fromKPA2JSON(
                EventType.alpha,
                [
                    kpa2Event(1, 2, 0, 10),    // 不是从 0 开始 → 垫背
                    kpa2Event(2, 2, 0, 10),    // 零长度 → 跳过
                    kpa2Event(3, 4, 0, 10),    // 与上一个之间有空隙 → NOT_DENSE 补节点
                    kpa2Event(3.5, 5, 0, 10),  // 与上一个重叠 → 时间不递增 warn
                    kpa2Event(5, 4, 0, 10),    // start > end → 倒挂 warn
                ] as any,
                chart,
                "#k2",
                null as any,
            );
        });
        expect(warnings.some(line => line.includes("EventNode is not dense"))).toBe(true);
        expect(warnings.some(line => line.includes("EventNode time is not incremental"))).toBe(true);
        expect(starts(seq).length).toBeGreaterThan(2);
    });

    it("只有 final 指定时按 final 收尾", () => {
        const seq = EventNodeSequence.fromKPA2JSON(
            EventType.alpha,
            [kpa2Event(0, 2, 0, 10)] as any,
            chart,
            "#k2b",
            {
                start: 10, startTime: [2, 0, 1],
                evaluator: linearEv as any, linkedMacro: [],
            } as any,
        );
        expect(seq.getValueAt(3)).toBe(10);
    });
});

describe("EventNodeSequence.fromKPA3JSON", () => {
    const chart = makeChart();

    it("easing 类型的有效拍数取最后一对的时间", () => {
        const seq = EventNodeSequence.fromKPA3JSON(
            EventType.easing,
            {
                id: "#ease.test",
                type: EventType.easing,
                head: { value: 0, evaluator: linearEv as any, linkedMacro: [] },
                pairs: [
                    { time: [1, 0, 1], end: 1, start: 1, evaluator: linearEv as any, endLinkedMacro: [], startLinkedMacro: [] },
                    { time: [3, 0, 1], end: 2, start: 2, evaluator: linearEv as any, endLinkedMacro: [], startLinkedMacro: [] },
                ],
            },
            chart,
            "#ease.test",
        );
        expect(seq.effectiveBeats).toBeCloseTo(3);
    });

    it("首节点与节点对上的宏字段都会被绑定（宏不存在时只 warn）", () => {
        let seq!: EventNodeSequence<number>;
        const warnings = captureWarnings(() => {
            seq = EventNodeSequence.fromKPA3JSON(
                EventType.alpha,
                {
                    id: "#macros",
                    type: EventType.alpha,
                    head: {
                        value: 0, evaluator: linearEv as any,
                        macro: "m1", macroTime: "mt1", linkedMacro: [["value:m1", 0]],
                    },
                    pairs: [{
                        time: [1, 0, 1], end: 10, start: 10, evaluator: linearEv as any,
                        macroEnd: "m2", endLinkedMacro: [["value:m2", 0]],
                        macroStart: "m3", macroStartTime: "mt2", startLinkedMacro: [["time:mt2", 0]],
                    }],
                } as any,
                chart,
                "#macros",
            );
        });
        expect(starts(seq).length).toBe(2);
        expect(warnings.length).toBeGreaterThan(0);
    });
});

describe("EventNodeSequence 查询与自检", () => {
    it("getNodeAt(usePrev)：正好落在节点时刻时回退到前一个 start", () => {
        const seq = EventNodeSequence.fromRPEJSON(
            EventType.alpha,
            [rpeEvent(0, 1, 0, 10), rpeEvent(1, 2, 10, 20), rpeEvent(2, 3, 20, 30)],
            makeChart(),
            "#q",
        );
        const nodes = starts(seq);
        // 秒查 1 拍时刻（usePrev = 左开右闭）
        expect(seq.getNodeAt(1, true)).toBe(nodes[0]);
        expect(seq.getNodeAt(2, true)).toBe(nodes[1]);
        // 末尾开始节点：回退到倒数第二个 start
        expect(seq.getNodeAt(3, true)).toBe(nodes[2]);
    });

    it("getNodesFromOneAndRangeRight / getNodesAfterOne", () => {
        const seq = EventNodeSequence.fromRPEJSON(
            EventType.alpha,
            [rpeEvent(0, 1, 0, 10), rpeEvent(1, 2, 10, 20), rpeEvent(2, 3, 20, 30)],
            makeChart(),
            "#q2",
        );
        const nodes = starts(seq);
        // 一直取到最后一个开始节点 → 遇到 TAIL 退出
        expect(seq.getNodesFromOneAndRangeRight(nodes[2]!, [100, 0, 1])).toEqual([nodes[2], nodes[3]]);
        expect(seq.getNodesAfterOne(nodes[0]!)).toEqual([nodes[1], nodes[2], nodes[3]]);
    });

    it("updateFloorPositionAfter：节点 floorPosition 为 0 时从前一节点推", () => {
        const chart = makeChart();
        const seq = EventNodeSequence.fromRPEJSON(
            EventType.speed,
            [rpeEvent(0, 1, 1, 1), rpeEvent(1, 2, 2, 2), rpeEvent(2, 3, 3, 3)],
            chart,
            "#fp",
        ) as any;
        const nodes = starts(seq);
        nodes[1]!.floorPosition = 0;
        seq.updateFloorPositionAfter(nodes[1]!, chart.timeCalculator);
        // S0(0→1 @1) = 60；S1(1→2 @2) = 120 → S2.floorPosition = 180
        expect(nodes[2]!.floorPosition).toBeCloseTo(180, 3);
    });

    it("mergeSequences：空数组 / 类型不符都会抛错", () => {
        expect(() => EventNodeSequence.mergeSequences([])).toThrow();
        const alpha = EventNodeSequence.newSeq(EventType.alpha, 20);
        expect(() => EventNodeSequence.mergeSequences([alpha])).toThrow();
    });

    it("mergeSequences：head 值不是有限数的速度序列不参与合并，不会得到 NaN", () => {
        const chart = makeChart();
        const real = EventNodeSequence.fromRPEJSON(
            EventType.speed, [rpeEvent(0, 2, 10, 10)], chart, "#real",
        );
        const broken = EventNodeSequence.newSeq(EventType.speed, 20);
        (broken.head.next as any).value = undefined;

        const merged = EventNodeSequence.mergeSequences([real, broken]) as any;
        merged.updateFloorPositionAfter(merged.head.next!, chart.timeCalculator);

        expect(merged.head.next!.value).toBe(10);
        expect(merged.getValueAt(1)).toBe(10);
        for (const node of starts(merged)) {
            expect(Number.isFinite(node.floorPosition)).toBe(true);
        }
        expect(Number.isFinite(merged.getFloorPositionAt(1, chart.timeCalculator))).toBe(true);

        // 空事件列表（RPE 的 `speedEvents: []`）合并进来贡献 0，不会把速度抬到 20
        const empty = EventNodeSequence.fromRPEJSON(EventType.speed, [], chart, "#empty");
        const withEmpty = EventNodeSequence.mergeSequences([real, empty]) as any;
        withEmpty.updateFloorPositionAfter(withEmpty.head.next!, chart.timeCalculator);
        expect(withEmpty.head.next!.value).toBe(10);
        expect(withEmpty.getValueAt(1)).toBe(10);
    });

    it("getFloorPositionAt：结果是 NaN 时抛错", () => {
        const chart = makeChart();
        const seq: any = EventNodeSequence.fromRPEJSON(
            EventType.speed, [rpeEvent(0, 2, 1, 1)], chart, "#nan",
        );
        seq.head.next.value = NaN;
        expect(() => seq.getFloorPositionAt(1, chart.timeCalculator)).toThrow();
    });

    it("fromKPA3JSON：截段里套模板缓动时登记到 segmentedTemplates", () => {
        const chart = makeChart();
        chart.templateEasingLib.require("tpl");
        const seq = EventNodeSequence.fromKPA3JSON(
            EventType.alpha,
            {
                id: "#seg",
                type: EventType.alpha,
                head: {
                    value: 0,
                    evaluator: {
                        type: 0,
                        easing: {
                            type: 3, left: 0, right: 1,
                            inner: { type: 1, identifier: "tpl" },
                        },
                    },
                    linkedMacro: [],
                },
                pairs: [],
            } as any,
            chart,
            "#seg",
        );
        expect(seq.type).toBe(EventType.alpha);
        expect(chart.segmentedTemplates.size).toBe(1);
    });

    it("checkErrors：首节点不在 0 拍会被修正", () => {
        const seq = EventNodeSequence.newSeq(EventType.alpha, 20);
        const first = seq.head.next as EventStartNode<number>;
        first.time = [1, 0, 1];
        const warnings = captureWarnings(() => seq.checkErrors());
        expect(first.time).toEqual([0, 0, 1]);
        expect(warnings.length).toBeGreaterThan(0);
    });

    it("checkErrors：只有首节点的序列直接返回", () => {
        const seq = EventNodeSequence.newSeq(EventType.alpha, 20);
        expect(() => seq.checkErrors()).not.toThrow();
    });

    it("checkErrors：模板缓动自引用 / 截段缓动差值为 0 都会 warn", () => {
        let seq!: EventNodeSequence<number>;
        const warnings1 = captureWarnings(() => {
            seq = EventNodeSequence.fromRPEJSON(
                EventType.easing, [rpeEvent(0, 1, 0, 1), rpeEvent(1, 2, 1, 2)], makeChart(), "#circ",
            ) as any;
            const nodes = starts(seq);
            nodes[1]!.evaluator = new NumericEasedEvaluator(new TemplateEasing("self", seq as any)) as any;
            seq.checkErrors();
        });
        expect(warnings1.some(line => line.includes("circular"))).toBe(true);

        const alpha = EventNodeSequence.fromRPEJSON(
            EventType.alpha, [rpeEvent(0, 1, 0, 10), rpeEvent(1, 2, 10, 20)], makeChart(), "#zeroDelta",
        );
        const nodes = starts(alpha);
        // 构造器会拦截零差值，这里直接拼一个「坏」的截段缓动对象来验证自检
        const zeroDelta = Object.create(SegmentedEasing.prototype) as SegmentedEasing;
        (zeroDelta as any).easing = linearEasing;
        (zeroDelta as any).left = 0;
        (zeroDelta as any).right = 0;
        nodes[1]!.evaluator = new NumericEasedEvaluator(zeroDelta) as any;
        const warnings2 = captureWarnings(() => alpha.checkErrors());
        expect(warnings2.some(line => line.includes("Easing delta cannot be zero"))).toBe(true);
    });

    it("checkErrors：手工拼的非递增 / 非稠密链条会 warn", () => {
        const seq = new EventNodeSequence<number>(EventType.alpha, 20);
        const s0 = new EventStartNode([0, 0, 1], 0);
        const e0 = new EventEndNode([1, 0, 1], 0);
        const s1 = new EventStartNode([2, 0, 1], 0);
        const e1 = new EventEndNode([1.5, 0, 1], 0);
        const s2 = new EventStartNode([2, 0, 1], 0);
        EventNode.connect(seq.head, s0);
        EventNode.connect(s0, e0);
        EventNode.connect(e0, s1);
        EventNode.connect(s1, e1);
        EventNode.connect(e1, s2);
        EventNode.connect(s2, seq.tail);

        const warnings = captureWarnings(() => seq.checkErrors());
        expect(warnings.some(line => line.includes("EventNode time is not incremental"))).toBe(true);
        expect(warnings.some(line => line.includes("EventNode is not dense"))).toBe(true);
    });

    it("hasReferenceTo：模板缓动指向另一条序列时返回 true", () => {
        const seqA = EventNodeSequence.fromRPEJSON(
            EventType.easing, [rpeEvent(0, 1, 0, 1)], makeChart(), "#refA",
        ) as any;
        const seqB = EventNodeSequence.fromRPEJSON(
            EventType.easing, [rpeEvent(0, 1, 0, 1)], makeChart(), "#refB",
        ) as any;
        const first = seqA.head.next as EventStartNode<number>;
        first.evaluator = new NumericEasedEvaluator(new TemplateEasing("t", seqB)) as any;
        expect(seqA.hasReferenceTo(seqB)).toBe(true);
        // 没有引用的序列返回 falsy
        expect(seqB.hasReferenceTo(seqA)).toBeFalsy();
    });
});
