/// <reference types="bun" />
import { describe, it, expect, beforeEach } from "bun:test";

import {
    Chart,
    EventNodeSequence,
    EventType,
    ExpressionEvaluator,
    JudgeLineGroup,
    Note,
    NoteType,
    Op,
    TC,
    linearEasing,
} from "../index";
import { config, operate, useToOperable } from "./easy";

const rpeChart = () => ({
    META: {
        name: "easy",
        level: "1",
        offset: 0,
        charter: "",
        composer: "",
        illustrator: "",
        song: "",
        background: "",
        illustration: "",
        id: "",
    },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: [
        {
            Group: 0,
            Name: "line",
            Texture: "line.png",
            eventLayers: [
                {
                    alphaEvents: [
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 100 },
                        { startTime: [1, 0, 1], endTime: [2, 0, 1], start: 100, end: 200 },
                        { startTime: [2, 0, 1], endTime: [3, 0, 1], start: 200, end: 200 },
                    ],
                    speedEvents: [
                        { startTime: [0, 0, 1], endTime: [3, 0, 1], start: 1, end: 1 },
                    ],
                },
            ],
            notes: [
                { startTime: [0, 0, 1], endTime: [0, 0, 1], type: NoteType.tap, positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0 },
                { startTime: [1, 0, 1], endTime: [2, 0, 1], type: NoteType.hold, positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0 },
                { startTime: [2, 0, 1], endTime: [2, 0, 1], type: NoteType.drag, positionX: 0, above: 1, alpha: 255, isFake: 0, size: 1, speed: 1, yOffset: 0 },
            ],
        },
        {
            Group: 0,
            Name: "line2",
            Texture: "line.png",
            eventLayers: [{}],
        },
    ],
} as any);

const setup = () => {
    const chart = Chart.fromRPEJSON(rpeChart(), 10);
    const o = useToOperable(chart);
    const ops = (o as any).buffer as Op.Operation[];
    return { chart, o, ops };
};

const apply = (chart: Chart, ops: Op.Operation[]) => {
    const list = new Op.OperationList(chart);
    for (const op of ops) list.do(op);
};

beforeEach(() => {
    config.useRpeEasingId = true;
});

describe("useToOperable / operate", () => {
    it("拒绝非对象和不支持的对象，重复转换命中缓存", () => {
        const { chart, o } = setup();
        expect(() => o(123 as any)).toThrow("o must be an object");
        expect(() => o({} as any)).toThrow("Unsupported object");

        const operable = o(chart);
        expect(o(operable as any)).toBe(operable as any);
        expect(o(chart)).toBe(operable as any);

        const line = chart.judgeLines[0]!;
        expect(o(line).id).toBe(0);
        const list = [...line.nnLists.values()][0]!;
        expect(o(list).speed).toBe(1);
        const noteNode = list.head.next as any;
        expect(o(noteNode).startTime).toBeDefined();
        const eventNode = line.eventLayers[0]!.alpha!.head.next as any;
        expect(o(eventNode).value).toBeDefined();
    });

    it("operate 返回缓冲的操作并可按顺序执行", () => {
        const chart = Chart.fromRPEJSON(rpeChart(), 10);
        const ops = operate(chart, o => {
            o(chart).name = "renamed";
        });
        expect(ops.length).toBe(1);
        apply(chart, ops);
        expect(chart.name).toBe("renamed");
    });

    it("chart 属性：同值跳过、类型不符抛错、合法值入缓冲", () => {
        const { chart, o, ops } = setup();
        const oc = o(chart);
        expect(oc.name).toBe("easy");
        expect(oc.offset).toBe(0);
        oc.name = "easy";
        expect(ops.length).toBe(0);
        expect(() => { (oc as any).name = 1; }).toThrow("Invalid value for name");
        expect(() => { (oc as any).offset = "x"; }).toThrow("Invalid value for offset");
        oc.name = "n";
        oc.level = "2";
        oc.composer = "c";
        oc.illustrator = "i";
        oc.charter = "ch";
        oc.offset = 1.5;
        expect(ops.length).toBe(6);
        apply(chart, ops);
        expect(chart.name).toBe("n");
        expect(chart.offset).toBe(1.5);
    });

    it("chart 的判定线列表与按 id 查找", () => {
        const { chart, o } = setup();
        const oc = o(chart);
        expect(oc.judgeLines.length).toBe(2);
        expect(oc.orphanLines.length).toBe(2);
        expect(oc.getJudgeLineById(0)?.name).toBe("line");
        expect(oc.getJudgeLineById(99)).toBeUndefined();
    });
});

describe("OperableJudgeLine", () => {
    it("名字与 id", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        expect(line.name).toBe("line");
        expect(line.id).toBe(0);
        line.name = "line";
        expect(ops.length).toBe(0);
        expect(() => { line.name = 1 as any; }).toThrow("name must be a string.");
        line.name = "renamed";
        expect(ops.length).toBe(1);
        apply(chart, ops);
        expect(chart.judgeLines[0]!.name).toBe("renamed");
    });

    it("父子关系、子线、分组", () => {
        const { chart, o, ops } = setup();
        const [line0, line1] = o(chart).judgeLines as [any, any];
        expect(line0.father).toBeNull();
        expect(line0.children.size).toBe(0);

        line1.father = line0;
        expect(ops.length).toBe(1);
        line1.father = line0.target;
        expect(ops.length).toBe(2);
        line1.father = null;
        expect(ops.length).toBe(3);
        apply(chart, ops);
        expect(chart.judgeLines[1]!.father).toBeNull();

        const g = new JudgeLineGroup("Other");
        const oldGroup = line0.group;
        line0.group = oldGroup;
        expect(ops.length).toBe(3);
        line0.group = g;
        expect(ops.length).toBe(4);
        apply(chart, ops);
        expect(chart.judgeLines[0]!.group).toBe(g);
    });

    it("音符表与遍历", () => {
        const { chart, o } = setup();
        const line = o(chart).judgeLines[0]!;
        expect(line.nnLists.size).toBe(1);
        expect(line.hnLists.size).toBe(1);

        const all = [...line.notes()];
        expect(all.length).toBe(3);

        const mid = [...line.notes(0.5, 1.5)];
        expect(mid.length).toBe(1);
        expect(mid[0]!.type).toBe(NoteType.hold);

        const early = [...line.notes(undefined, 0.5)];
        expect(early.length).toBe(1);
        expect(early[0]!.type).toBe(NoteType.tap);

        const exact = [...line.notes(2, 2)];
        expect(exact.length).toBe(1);
        expect(exact[0]!.type).toBe(NoteType.drag);

        const list = line.getNNList(1, 0, false);
        expect(list.speed).toBe(1);
        expect(list.medianYOffset).toBe(0);
        expect(list.id).toBe(line.target.nnLists.values().next().value.id);
        expect(list.effectiveBeats).toBeGreaterThan(0);
        expect(list.parentLine.target).toBe(line.target);
    });

    it("事件层、扩展层、速度序列与设置序列", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        const layers = line.eventLayers;
        expect(layers.length).toBe(1);
        expect(layers[0]!.alpha).toBeDefined();

        expect(Object.keys(line.extendedLayer).length).toBeGreaterThanOrEqual(0);
        for (const key of Object.keys(line.extendedLayer)) {
            expect((line.extendedLayer as any)[key]).toBeDefined();
        }
        expect(line.speedSequence).toBeDefined();
        expect(line.speedSequence!.type).toBe(EventType.speed);

        const seq = EventNodeSequence.newSeq(EventType.alpha, 10);
        line.setENS(0, "alpha", seq);
        line.setExtendedENS("text", seq as any);
        line.setExtendedENS("text", null);
        expect(ops.length).toBe(3);
    });

    it("UI 绑定与解绑、删除", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        expect(() => line.attachUI("nope" as any)).toThrow("Invalid UI name");
        expect(() => line.detachUI("nope" as any)).toThrow("Invalid UI name");
        line.attachUI("combo");
        line.detachUI("combo");
        line.detachAllUI();
        expect(ops.length).toBe(3);
        line.del();
        expect(ops.length).toBe(4);
    });

    it("线属性：同值跳过、非法值抛错、合法值入缓冲", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        expect(line.texture).toBe("line.png");
        expect(line.cover).toBe(false);
        expect(line.zOrder).toBe(0);
        expect(line.anchor).toEqual([0.5, 0.5]);
        expect(line.rotatesWithFather).toBe(false);
        expect(line.zIndex).toBeUndefined();

        line.texture = "line.png";
        line.cover = false;
        expect(ops.length).toBe(0);

        expect(() => { line.zOrder = "x" as any; }).toThrow("Invalid value for zOrder");
        expect(() => { line.anchor = [1] as any; }).toThrow("Invalid value for anchor");
        expect(() => { line.rotatesWithFather = 1 as any; }).toThrow("Invalid value for rotatesWithFather");

        line.texture = "other.png";
        line.cover = true;
        line.zOrder = 2;
        line.anchor = [0.2, 0.8];
        line.rotatesWithFather = true;
        line.zIndex = 3;
        expect(ops.length).toBe(6);
        apply(chart, ops);
        expect(chart.judgeLines[0]!.texture).toBe("other.png");
        expect(chart.judgeLines[0]!.anchor).toEqual([0.2, 0.8]);
    });

    it("newNote：校验与添加", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        expect(() => line.newNote({ type: NoteType.hold, startTime: 0, positionX: 0 })).toThrow("Hold notes must have an endTime");
        expect(() => line.newNote({ type: NoteType.tap, startTime: 0, endTime: 1, positionX: 0 })).toThrow("Non-hold notes must have the same startTime and endTime");

        line.newNote({ type: NoteType.tap, startTime: [3, 0, 1], positionX: 0.5, speed: 2, yOffset: 1 });
        line.newNote({ type: NoteType.hold, startTime: 3, endTime: 4, positionX: 0.5 });
        expect(ops.length).toBe(2);
        apply(chart, ops);
        expect([...line.notes()].length).toBe(5);
    });
});

describe("OperableNote", () => {
    const getNotes = (chart: Chart) => {
        const o = useToOperable(chart);
        return { o, notes: [...o(chart).judgeLines[0]!.notes()] };
    };

    it("开始时间：字符串、数字、元组，以及越界校验", () => {
        const { chart, o } = setup();
        const tap = [...o(chart).judgeLines[0]!.notes()].find(n => n.type === NoteType.tap)!;
        expect(tap.startTime).toEqual([0, 0, 1]);
        expect(() => { tap.startTime = -1; }).toThrow();
        expect(() => { tap.startTime = 99; }).toThrow();
        expect(() => { tap.startTime = "bad"; }).toThrow("Invalid time format");
        tap.startTime = "1:2/4";
        tap.startTime = 0.25;
        tap.startTime = [0, 1, 2];
        expect((o as any).buffer.length).toBe(3);
    });

    it("结束时间：仅 hold 可改且必须晚于开始时间", () => {
        const { chart, o, ops } = setup();
        const notes = [...o(chart).judgeLines[0]!.notes()];
        const tap = notes.find(n => n.type === NoteType.tap)!;
        const hold = notes.find(n => n.type === NoteType.hold)!;
        expect(tap.endTime).toEqual([0, 0, 1]);
        expect(() => { tap.endTime = 1; }).toThrow("Note is not a hold note");
        expect(() => { hold.endTime = 1; }).toThrow();
        hold.endTime = 3;
        expect(ops.length).toBe(1);
        expect(hold.endTime).toEqual([3, 0, 1]);
    });

    it("类型切换：同值跳过、不同值入缓冲", () => {
        const { chart, o, ops } = setup();
        const tap = [...o(chart).judgeLines[0]!.notes()].find(n => n.type === NoteType.tap)!;
        expect(tap.type).toBe(NoteType.tap);
        tap.type = NoteType.tap;
        expect(ops.length).toBe(0);
        tap.type = NoteType.drag;
        expect(ops.length).toBe(1);
        expect(tap.type).toBe(NoteType.drag);
    });

    it("删除音符", () => {
        const { chart, o, ops } = setup();
        const tap = [...o(chart).judgeLines[0]!.notes()].find(n => n.type === NoteType.tap)!;
        tap.del();
        expect(ops.length).toBe(1);
        apply(chart, ops);
        expect([...o(chart).judgeLines[0]!.notes()].length).toBe(2);
    });

    it("属性读写：同值跳过、非法值抛错、合法值入缓冲", () => {
        const { chart, o, ops } = setup();
        const note = [...o(chart).judgeLines[0]!.notes()].find(n => n.type === NoteType.tap)!;

        expect(note.above).toBe(true);
        expect(note.alpha).toBe(255);
        expect(note.positionX).toBe(0);
        expect(note.judgeSize).toBe(1);
        expect(note.isFake).toBe(false);
        expect(note.size).toBe(1);
        expect(note.tint).toBeUndefined();
        expect(note.tintHitEffects).toBeUndefined();
        expect(note.visibleBeats).toBeDefined();
        expect(note.zIndex).toBeUndefined();
        expect(note.zIndexHitEffects).toBeUndefined();

        // 同值不产生操作
        note.above = true;
        note.alpha = 255;
        note.positionX = 0;
        note.size = 1;
        note.isFake = false;
        expect(ops.length).toBe(0);

        // 非法值
        expect(() => { (note as any).above = 1; }).toThrow("Invalid value for above");
        expect(() => { (note as any).alpha = 300; }).toThrow("Invalid value for alpha");
        expect(() => { (note as any).size = -1; }).toThrow("Invalid value for size");
        expect(() => { (note as any).judgeSize = 0; }).toThrow("Invalid value for judgeSize");
        expect(() => { (note as any).tint = [300, 0, 0] as any; }).toThrow("Invalid value for tint");

        note.above = false;
        note.alpha = 100;
        note.positionX = 0.5;
        note.judgeSize = 2;
        note.isFake = true;
        note.size = 2;
        note.tint = [255, 0, 0] as any;
        note.tintHitEffects = [0, 255, 0] as any;
        note.visibleBeats = 5;
        note.zIndex = 1;
        note.zIndexHitEffects = 2;
        expect(ops.length).toBe(11);

        expect(note.above).toBe(false);
        expect(note.alpha).toBe(100);
        expect(note.positionX).toBe(0.5);
        expect(note.judgeSize).toBe(2);
        expect(note.isFake).toBe(true);
        expect(note.size).toBe(2);
        expect(note.tint).toEqual([255, 0, 0] as any);
        expect(note.visibleBeats).toBe(5);
        expect(note.zIndex).toBe(1);
    });

    it("没有父节点的音符无法包装", () => {
        const { chart, o } = setup();
        const orphan = new Note({
            type: NoteType.tap,
            startTime: [0, 0, 1],
            endTime: [0, 0, 1],
            positionX: 0,
            above: 1,
            alpha: 255,
            isFake: 0,
            size: 1,
            speed: 1,
            yOffset: 0,
        } as any);
        orphan.parentNode = null as any;
        expect(() => o(orphan)).toThrow("Note has no parent node");
    });
});

describe("OperableNoteNode 与 NNList 切片", () => {
    it("节点属性与添加音符", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        const slice = line.getNNList(1, 0, false);
        const nodes = [...slice];
        expect(nodes.length).toBe(2);
        const node = nodes[0]!;
        expect(node.startTime).toEqual([0, 0, 1]);
        expect(node.endTime).toEqual([0, 0, 1]);
        expect(node.isHold).toBe(false);
        expect(node.parentSeq).toBe(node.target.parentSeq);
        expect(node.notes.length).toBe(1);

        // 不接受的音符
        const badNote = new Note({
            type: NoteType.hold,
            startTime: [0, 0, 1],
            endTime: [1, 0, 1],
            positionX: 0,
            above: 1,
            alpha: 255,
            isFake: 0,
            size: 1,
            speed: 1,
            yOffset: 0,
        } as any);
        expect(() => node.add(badNote)).toThrow("NoteNode does not accept this note");

        const goodNote = new Note({
            type: NoteType.tap,
            startTime: [0, 0, 1],
            endTime: [0, 0, 1],
            positionX: 0,
            above: 1,
            alpha: 255,
            isFake: 0,
            size: 1,
            speed: 1,
            yOffset: 0,
        } as any);
        node.add(goodNote);
        expect(ops.length).toBe(1);
        apply(chart, ops);
        expect([...o(chart).judgeLines[0]!.notes()].length).toBe(4);
    });

    it("切片遍历、按时间取节点、删区间、插空白", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        const slice = line.getNNList(1, 0, false);

        // 从 start 开始（start=0 时命中 getNodeAt）
        const fromStart = [...slice.slice(0, 10)];
        expect(fromStart.length).toBeGreaterThanOrEqual(1);

        // 带 start 且落在末尾之后
        const tailOnly = [...slice.slice(100, 200)];
        expect(tailOnly.length).toBe(0);

        // 带 end 的提前退出
        const limited = [...slice.slice(0, 0)];
        expect(limited.length).toBe(1);

        // 带 start 且不是 tail 的正常路径
        const fromMid = [...slice.slice(0.5, 10)];
        expect(fromMid.length).toBeGreaterThanOrEqual(1);

        const node = slice.getNodeOf([0, 0, 1]);
        expect(node.startTime).toEqual([0, 0, 1]);

        slice.deleteTimeRange(0, 1, false);
        slice.insertBlank(1, 1);
        expect(ops.length).toBe(2);
    });
});

describe("OperableEventNode 与事件序列", () => {
    it("节点导航、时间、值、求值器、删除", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        const alpha = line.eventLayers[0]!.alpha!;
        const nodes = [...alpha];
        expect(nodes.length).toBeGreaterThanOrEqual(2);

        const first = nodes[0]!;
        expect(first.isStart).toBe(true);
        expect(first.isEnd).toBe(false);
        expect(first.start).toBe(first);
        expect(first.isFinal).toBe(false);
        expect(first.previous).toBeDefined();
        expect(first.previous!.type).toBe(0); // HEAD
        expect(first.time).toBeDefined();
        expect(first.value).toBe(0);
        expect(first.evaluator).toBeDefined();
        expect(first.parentSeq.type).toBe(EventType.alpha);

        const endNode = first.end as any;
        expect(endNode.isEnd).toBe(true);
        expect(endNode.isStart).toBe(false);
        expect(endNode.start).toBe(first);
        expect(endNode.end).toBe(endNode);
        expect(endNode.next).toBeDefined();

        // 末尾节点
        const last = nodes[nodes.length - 1]!;
        expect(last.isFinal).toBe(true);
        expect(last.next?.type).toBe(1); // TAIL
        expect(last.end).toBe(last.next);

        first.time = [1, 0, 1];
        first.value = 42;
        expect(first.time).toEqual([1, 0, 1]);
        expect(first.value).toBe(42);
        expect(ops.length).toBe(2);

        // 求值器：数字、模板缓动名、Easing、Evaluator 实例、非法值
        first.evaluator = 1;
        expect(ops.length).toBe(3);
        config.useRpeEasingId = false;
        first.evaluator = 1;
        config.useRpeEasingId = true;
        expect(() => { first.evaluator = 999; }).toThrow("Invalid easing id");
        expect(() => { first.evaluator = "missing"; }).toThrow("easing not found");
        expect(() => { first.evaluator = {} as any; }).toThrow("Invalid evaluator");

        chart.templateEasingLib.getOrNew("tpl");
        first.evaluator = "tpl";
        first.evaluator = linearEasing;
        first.evaluator = new ExpressionEvaluator("x");
        expect(ops.length).toBe(7);

        first.del();
        expect(ops.length).toBe(8);
    });

    it("序列切片、取节点、newPair（数值/颜色/文字）", () => {
        const { chart, o, ops } = setup();
        const line = o(chart).judgeLines[0]!;
        const alpha = line.eventLayers[0]!.alpha!;
        expect(alpha.type).toBe(EventType.alpha);

        const nodeAt = alpha.getNodeAtBeats(1);
        expect(nodeAt).toBeDefined();

        const seq = EventNodeSequence.newSeq(EventType.alpha, 10);
        const slice = o(seq);
        slice.newPair({ time: 1, start: 0, end: 100 });
        slice.newPair({ time: 2, start: 100, end: 100, evaluator: 2 });
        expect(ops.length).toBe(2);

        const colorSeq = EventNodeSequence.newSeq(EventType.color, 10);
        o(colorSeq).newPair({ time: 1, start: [255, 0, 0], end: [0, 0, 255] } as any);
        expect(ops.length).toBe(3);

        const textSeq = EventNodeSequence.newSeq(EventType.text, 10);
        o(textSeq).newPair({ time: 1, start: "a", end: "b" });
        expect(ops.length).toBe(4);
    });

    it("切片从 start 开始遍历并在 end 处停止", () => {
        const { chart, o } = setup();
        const line = o(chart).judgeLines[0]!;
        const alpha = line.eventLayers[0]!.alpha!;
        const mid = [...alpha.slice(1, 2)];
        expect(mid.length).toBeGreaterThanOrEqual(1);
        const none = [...alpha.slice(100, 200)];
        expect(none.length).toBe(0);
    });
});
