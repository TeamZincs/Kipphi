import { describe, it, expect } from "bun:test";

import {
    Chart,
    HNList,
    NNList,
    Note,
    NoteNode,
    NoteType,
    TC,
    type TimeT,
} from "../src";

const rpe = (lines: any[]): any => ({
    META: { name: "note", level: "1", offset: 0 },
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    judgeLineGroup: ["Default"],
    judgeLineList: lines,
});

const noteRPE = (
    type: NoteType,
    start: TimeT,
    end: TimeT = start,
    extra: Record<string, unknown> = {},
) => ({
    type,
    startTime: start,
    endTime: end,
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

const noteKPA = (
    type: NoteType,
    start: TimeT,
    end: TimeT = start,
    extra: Record<string, unknown> = {},
) => ({
    type,
    startTime: start,
    endTime: end,
    positionX: 0.5,
    above: 0,
    alpha: 255,
    isFake: 0,
    size: 1,
    speed: 1,
    yOffset: 0,
    judgeSize: 1,
    visibleBeats: 999,
    ...extra,
});

const makeChart = (lines: any[] = [], duration = 20) => Chart.fromRPEJSON(rpe(lines), duration);

const beats = (t: TimeT) => TC.toBeats(t);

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

describe("Note", () => {
    it("fromKPAJSON：绑定音符宏（宏不存在时 warn 但仍然返回音符）", () => {
        const chart = makeChart();
        let note!: Note;
        const warnings = captureWarnings(() => {
            note = Note.fromKPAJSON(
                noteKPA(NoteType.tap, [1, 0, 1], [1, 0, 1], { macro: "no-such-macro" }) as any,
                chart,
                "notes[0]",
            );
        });
        expect(note).toBeInstanceOf(Note);
        expect(warnings.some(line => line.includes("no-such-macro"))).toBe(true);
    });

    it("fromKPAJSON：visibleBeats 缺省时按 visibleTime 计算", () => {
        const chart = makeChart();
        const note = Note.fromKPAJSON(
            noteKPA(NoteType.tap, [4, 0, 1], [4, 0, 1], { visibleBeats: undefined, visibleTime: 1.5 }) as any,
            chart,
            "",
        );
        expect(Number.isFinite(note.visibleBeats)).toBe(true);
        expect(note.visibleBeats).toBeLessThan(beats([4, 0, 1]));
    });

    it("clone(offset)：startTime / endTime 一起平移", () => {
        const hold = new Note(noteRPE(NoteType.hold, [2, 0, 1], [4, 0, 1]) as any);
        const copy = hold.clone([3, 0, 1]);
        expect(beats(copy.startTime)).toBeCloseTo(5);
        expect(beats(copy.endTime)).toBeCloseTo(7);
        expect(copy.type).toBe(NoteType.hold);

        const tap = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1]) as any);
        const tapCopy = tap.clone([1, 0, 1]);
        expect(beats(tapCopy.startTime)).toBeCloseTo(3);
        expect(beats(tapCopy.endTime)).toBeCloseTo(3);
    });

    it("dumpRPE：visibleBeats 有限时按秒还原 visibleTime", () => {
        const chart = makeChart();
        const tc = chart.timeCalculator;
        const note = Note.fromKPAJSON(
            noteKPA(NoteType.tap, [4, 0, 1], [4, 0, 1], { visibleBeats: undefined, visibleTime: 1.5 }) as any,
            chart,
            "",
        );
        const dumped = note.dumpRPE(tc);
        expect(dumped.visibleTime).toBeCloseTo(1.5, 4);
        expect(dumped.yOffset).toBeCloseTo(0);
        expect(dumped.tint).toBeUndefined();
        expect(dumped.tintHitEffects).toBeUndefined();
    });

    it("dumpRPE / dumpKPA：带 tint、速度 0 等边界", () => {
        const note = new Note(noteRPE(NoteType.tap, [1, 0, 1], [1, 0, 1], {
            speed: 0, tint: [255, 0, 0], tintHitEffects: [0, 255, 0], zIndex: 3, zIndexHitEffects: 4,
        }) as any);
        const kpa = note.dumpKPA();
        expect(kpa.yOffset).toBe(0);
        expect(kpa.absoluteYOffset).toBe(0);
        expect(kpa.tint).toEqual([255, 0, 0]);
        expect(kpa.tintHitEffects).toEqual([0, 255, 0]);
        expect(kpa.zIndex).toBe(3);
        expect(kpa.judgeSize).toBeUndefined();

        const chart = makeChart();
        const rpe = note.dumpRPE(chart.timeCalculator);
        expect(rpe.yOffset).toBe(0);
        expect(rpe.tint).toEqual([255, 0, 0]);
    });

    it("KPA / RPE 解析出的音符带 visibleBeats=Infinity 时的 dumpKPA 不写 visibleBeats", () => {
        const note = new Note(noteRPE(NoteType.tap, [1, 0, 1], [1, 0, 1]) as any);
        note.computeVisibleBeats(makeChart().timeCalculator);
        expect(note.visibleBeats).toBe(Infinity);
        const dumped = note.dumpKPA();
        expect(dumped.visibleBeats).toBeUndefined();
    });
});

describe("NoteNode", () => {
    const holdNode = () => {
        const list = new HNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const node = list.getNodeOf([2, 0, 1]);
        return { list, node };
    };

    it("add：startTime 不一致时 warn 但照样加进去", () => {
        const node = new NoteNode([2, 0, 1]);
        const note = new Note(noteRPE(NoteType.tap, [3, 0, 1], [3, 0, 1]) as any);
        let note2!: Note;
        const warnings = captureWarnings(() => {
            note2 = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1]) as any);
            node.add(note);
            node.add(note2);
        });
        // 普通列表的 sort 直接返回，不设 isHold
        expect(warnings.some(line => line.includes("does not match"))).toBe(true);
        expect(node.notes).toHaveLength(2);
    });

    it("add：hold 按 endTime 从大到小排序（前后两个方向冒泡）", () => {
        const { node } = holdNode();
        const h5 = new Note(noteRPE(NoteType.hold, [2, 0, 1], [5, 0, 1]) as any);
        const h3 = new Note(noteRPE(NoteType.hold, [2, 0, 1], [3, 0, 1]) as any);
        const h4 = new Note(noteRPE(NoteType.hold, [2, 0, 1], [4, 0, 1]) as any);
        const h1 = new Note(noteRPE(NoteType.hold, [2, 0, 1], [1, 0, 1]) as any);

        node.add(h5);
        node.add(h3);
        node.add(h4);
        node.add(h1);
        expect(node.notes.map(n => beats(n.endTime))).toEqual([5, 4, 3, 1]);

        // 变短之后需要往右挪：
        const h3b = new Note(noteRPE(NoteType.hold, [2, 0, 1], [2.5, 0, 1]) as any);
        // 直接 sort 一个不在列表里的音符 → 忽略
        node.sort(h3b);
        expect(node.notes).toHaveLength(4);

        // 把 h4 的 endTime 改小，再 sort：命中向前/向后冒泡的「不用动」分支
        h4.endTime = [2, 0, 1];
        node.sort(h4);
        expect(node.notes[0]).toBe(h5);
    });

    it("remove：音符不在该节点里时 warn 并返回", () => {
        const node = new NoteNode([2, 0, 1]);
        const ghost = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1]) as any);
        const warnings = captureWarnings(() => node.remove(ghost));
        expect(warnings.some(line => line.includes("Note not found"))).toBe(true);
        expect(node.notes).toHaveLength(0);
    });

    it("accepts：类型 / 时间 / 列表（yOffset、speed）都要对上", () => {
        const list = new NNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const node = list.getNodeOf([2, 0, 1]);

        const ok = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1]) as any);
        expect(node.accepts(ok)).toBe(true);

        const hold = new Note(noteRPE(NoteType.hold, [2, 0, 1], [3, 0, 1]) as any);
        expect(node.accepts(hold)).toBe(false);

        const wrongTime = new Note(noteRPE(NoteType.tap, [3, 0, 1], [3, 0, 1]) as any);
        expect(node.accepts(wrongTime)).toBe(false);

        const wrongSpeed = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1], { speed: 2 }) as any);
        expect(node.accepts(wrongSpeed)).toBe(false);

        const wrongOffset = new Note(noteRPE(NoteType.tap, [2, 0, 1], [2, 0, 1], { yOffset: 500 }) as any);
        expect(node.accepts(wrongOffset)).toBe(false);

        // 没有 parentSeq 的裸节点：只看类型与时间
        const bare = new NoteNode([2, 0, 1]);
        expect(bare.accepts(ok)).toBe(true);
    });

    it("endTime getter：有 hold 时取最晚的 endTime", () => {
        const { node } = holdNode();
        expect(node.endTime).toEqual([2, 0, 1]);

        node.add(new Note(noteRPE(NoteType.hold, [2, 0, 1], [5, 0, 1]) as any));
        node.add(new Note(noteRPE(NoteType.hold, [2, 0, 1], [3, 0, 1]) as any));
        expect(beats(node.endTime)).toBeCloseTo(5);
    });

    it("NNNode.endTime：按 holdNodes 算最晚结束时间", () => {
        const chart = makeChart([{
            Group: 0,
            Name: "line",
            Texture: "line.png",
            eventLayers: [{ alphaEvents: [{ startTime: [0, 0, 1], endTime: [1, 0, 1], start: 1, end: 1 }] }],
            notes: [
                noteRPE(NoteType.hold, [2, 0, 1], [4, 0, 1]),
                noteRPE(NoteType.hold, [2, 0, 1], [3, 0, 1]),
            ],
        }]);
        const node = chart.nnnList.getNode([2, 0, 1]);
        expect(beats(node.endTime)).toBeCloseTo(4);
        expect(node.holdNodes.length).toBeGreaterThan(0);
    });
});

describe("NNList / HNList", () => {
    it("initJump：没有 effectiveBeats 时从最后一个节点推出（空列表直接返回）", () => {
        const empty = new NNList(1, 0);
        empty.initJump();
        expect(empty.jump).toBeUndefined();

        const list = new NNList(1, 0);
        const node = new NoteNode([1, 0, 1]);
        NoteNode.connect(list.head, node);
        NoteNode.connect(node, list.tail);
        list.initJump();
        expect(list.effectiveBeats).toBeCloseTo(1);
        expect(list.jump).toBeDefined();
    });

    it("getNodeOf：已有时间直接返回原节点", () => {
        const list = new NNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const first = list.getNodeOf([1, 0, 1]);
        const second = list.getNodeOf([2, 0, 1]);
        expect(first.startTime).toEqual([1, 0, 1]);
        expect(list.getNodeOf([1, 0, 1])).toBe(first);
        expect(list.getNodeOf([2, 0, 1])).toBe(second);
    });

    it("HNList.getNodeAt(beforeEnd=true) 走尾判跳数组", () => {
        const list = new HNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const node = list.getNodeOf([1, 0, 1]);
        node.add(new Note(noteRPE(NoteType.hold, [1, 0, 1], [3, 0, 1]) as any));
        list.initJump();

        const at = list.getNodeAt(1.5, true);
        expect(at).toBeTruthy();
        const viaOld = list.getNodeAt(1.5, false);
        expect(viaOld).toBeTruthy();
    });

    it("HNList.insertNoteJumpUpdater：更新跳数组，节点缺前后时直接返回", () => {
        const list = new HNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const node = list.getNodeOf([1, 0, 1]);
        node.add(new Note(noteRPE(NoteType.hold, [1, 0, 1], [3, 0, 1]) as any));

        const update = list.insertNoteJumpUpdater(node);
        expect(() => update()).not.toThrow();

        const bare = new NoteNode([5, 0, 1]);
        const updateBare = list.insertNoteJumpUpdater(bare);
        expect(() => updateBare()).not.toThrow();
    });

    it("clearEmptyNodes：清掉中间/末尾的空节点，HNList 也刷新尾判跳数组", () => {
        const list = new HNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const nodes = [1, 2, 3].map(t => list.getNodeOf([t, 0, 1]));
        const notes = nodes.map((node, i) => {
            const note = new Note(noteRPE(NoteType.hold, [i + 1, 0, 1], [i + 2, 0, 1]) as any);
            node.add(note);
            return note;
        });
        list.initJump();
        list.timesWithNotes = 3;

        // 删掉中间和最后一个节点的音符，再清理空节点
        nodes[1]!.remove(notes[1]!);
        nodes[2]!.remove(notes[2]!);
        list.clearEmptyNodes(true);

        expect(list.head.next).toBe(nodes[0]);
        expect(nodes[0]!.next).toBe(list.tail);
        expect(list.getNodeAt(1.5)).toBe(list.tail);
    });

    it("getNodeOf 对没有父线的列表也能用（parentLine 缺省）", () => {
        const list = new NNList(1, 0, 20);
        NoteNode.connect(list.head, list.tail);
        list.initJump();
        const node = list.getNodeOf([7, 0, 1]);
        expect(node.startTime).toEqual([7, 0, 1]);
    });
});
