/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    Chart,
    JudgeLine,
    Note,
    NoteType,
    Op,
    TC,
    type ChartDataRPE,
    type PhiraExtraJson,
    type TimeT,
} from "../index";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "", illustration: "", charter: "", composer: "",
        id: "", level: "", name: "note ops", offset: 0, song: "",
    },
    judgeLineGroup: ["Default"],
    judgeLineList: [],
    chartTime: 0,
    kpaChartTime: 0,
    multiLineString: "",
    multiScale: 1,
} as unknown as ChartDataRPE;

const extraJson: PhiraExtraJson = {
    bpm: [{ time: [0, 0, 1], bpm: 120 }],
    effects: [],
    videos: [],
};

const makeChart = () => Chart.fromRPEJSON(rpeChart, 30, extraJson);

const noteData = (
    type: NoteType,
    start: TimeT,
    end: TimeT,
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
    judgeSize: 1,
    speed: 1,
    yOffset: 0,
    visibleBeats: 999,
    ...extra,
}) as never;

const setup = () => {
    const chart = makeChart();
    const ops = new Op.OperationList(chart);
    const line = new JudgeLine(chart);
    ops.do(new Op.JudgeLineCreateOperation(chart, line));
    return { chart, ops, line };
};

const add = (
    ops: Op.OperationList,
    line: JudgeLine,
    type: NoteType,
    start: TimeT,
    end: TimeT,
    extra: Record<string, unknown> = {},
) => {
    const note = new Note(noteData(type, start, end, extra));
    ops.do(new Op.NoteAddOperation(note, line.getNode(note, true)));
    // 清掉准备阶段的栈，后面关于 ops.operations 的断言只数测试里的操作
    ops.clear();
    return note;
};

const beats = (t: TimeT) => TC.toBeats(t);

describe("音符操作 / 属性与增删", () => {
    it("NotePropChangeOperation：非法值类型会抛错", () => {
        const { line } = setup();
        const tap = new Note(noteData(NoteType.tap, [2, 0, 1], [2, 0, 1]));
        expect(() => new Op.NotePropChangeOperation(tap, "alpha", "abc" as any)).toThrow();
        expect(line).toBeTruthy();
    });

    it("NotePropChangeOperation：值没变时无效", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const op = new Op.NotePropChangeOperation(tap, "alpha", 255);
        expect(op.ineffective).toBe(true);
    });

    it("NotePropChangeOperation：改 isFake 会带物量增量", () => {
        const { chart, ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        expect(chart.maxCombo).toBe(1);

        const op = new Op.NotePropChangeOperation(tap, "isFake", true);
        expect(op.comboDelta).toBe(-1);
        ops.do(op);
        expect(tap.isFake).toBe(true);
        expect(chart.maxCombo).toBe(0);

        ops.undo();
        expect(tap.isFake).toBe(false);
        expect(chart.maxCombo).toBe(1);
    });

    it("NotePropChangeOperation：连续改同一音符同一字段会被合并（rewrite）", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(new Op.NotePropChangeOperation(tap, "alpha", 100));
        ops.do(new Op.NotePropChangeOperation(tap, "alpha", 200));
        expect(ops.operations).toHaveLength(1);
        expect(tap.alpha).toBe(200);

        ops.undo();
        expect(tap.alpha).toBe(255);
    });

    it("NotePropChangeOperation：不同字段不合并", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(new Op.NotePropChangeOperation(tap, "alpha", 100));
        ops.do(new Op.NotePropChangeOperation(tap, "size", 2));
        expect(ops.operations).toHaveLength(2);
        expect(tap.alpha).toBe(100);
        expect(tap.size).toBe(2);
    });

    it("NoteRemoveOperation：不在任何节点里的音符无效", () => {
        const orphan = new Note(noteData(NoteType.tap, [2, 0, 1], [2, 0, 1]));
        expect(new Op.NoteRemoveOperation(orphan).ineffective).toBe(true);
    });

    it("NoteRemoveOperation / NoteDeleteOperation：删除与撤销", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const node = tap.parentNode;

        ops.do(new Op.NoteDeleteOperation(tap));
        expect(node.notes.includes(tap)).toBe(false);
        expect(tap.parentNode).toBeFalsy();

        ops.undo();
        expect(node.notes.includes(tap)).toBe(true);
        expect(tap.parentNode).toBe(node);
    });

    it("NoteRemoveOperation：移除同节点的长 hold 会刷新尾判跳数组", () => {
        const { ops, line } = setup();
        // 同 startTime 的两个 hold，一个长一个短
        const long = add(ops, line, NoteType.hold, [2, 0, 1], [5, 0, 1]);
        const short = add(ops, line, NoteType.hold, [2, 0, 1], [3, 0, 1]);
        expect(long.parentNode).toBe(short.parentNode);

        ops.do(new Op.NoteRemoveOperation(long));
        expect(short.parentNode!.notes.includes(long)).toBe(false);

        ops.undo();
        expect(short.parentNode!.notes.includes(long)).toBe(true);
    });

    it("MultiNoteDeleteOperation：数组 / Set / 空集合", () => {
        const { chart, ops, line } = setup();
        const a = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const b = add(ops, line, NoteType.tap, [3, 0, 1], [3, 0, 1]);
        const c = add(ops, line, NoteType.tap, [4, 0, 1], [4, 0, 1]);
        expect(chart.maxCombo).toBe(3);

        expect(new Op.MultiNoteDeleteOperation([]).ineffective).toBe(true);

        ops.do(new Op.MultiNoteDeleteOperation(new Set([a, b])));
        expect(chart.maxCombo).toBe(1);
        expect(a.parentNode).toBeFalsy();
        expect(c.parentNode).toBeTruthy();

        ops.undo();
        expect(chart.maxCombo).toBe(3);
        expect(a.parentNode).toBeTruthy();
        expect(b.parentNode).toBeTruthy();
    });

    it("NoteAddOperation：hold 没有时长时抛错", () => {
        const { line } = setup();
        const badHold = new Note(noteData(NoteType.hold, [3, 0, 1], [2, 0, 1]));
        expect(() => new Op.NoteAddOperation(badHold, line.getNode(badHold, true))).toThrow();
    });

    it("NoteAddOperation：撤销会刷新 hold 尾判跳数组", () => {
        const { ops, line } = setup();
        const hold = new Note(noteData(NoteType.hold, [2, 0, 1], [5, 0, 1]));
        const node = line.getNode(hold, true);

        ops.do(new Op.NoteAddOperation(hold, node));
        expect(node.notes.includes(hold)).toBe(true);

        ops.undo();
        expect(node.notes.includes(hold)).toBe(false);
    });

    it("MultiNoteAddOperation：数组 / Set / 空集合", () => {
        const { chart, ops, line } = setup();
        const a = new Note(noteData(NoteType.tap, [2, 0, 1], [2, 0, 1]));
        const b = new Note(noteData(NoteType.tap, [3, 0, 1], [3, 0, 1]));

        expect(new Op.MultiNoteAddOperation([], line).ineffective).toBe(true);

        ops.do(new Op.MultiNoteAddOperation(new Set([a]), line));
        expect(chart.maxCombo).toBe(1);
        expect(a.parentNode).toBeTruthy();

        ops.do(new Op.MultiNoteAddOperation([b], line));
        expect(chart.maxCombo).toBe(2);

        ops.undo();
        expect(b.parentNode).toBeFalsy();
        ops.undo();
        expect(a.parentNode).toBeFalsy();
    });
});

describe("音符操作 / 改时间", () => {
    it("NoteTimeChangeOperation：非 hold 改时间，endTime 跟着 startTime", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const target = tap.parentNode.parentSeq.getNodeOf([5, 0, 1]);

        ops.do(new Op.NoteTimeChangeOperation(tap, target));
        expect(beats(tap.startTime)).toBe(5);
        expect(beats(tap.endTime)).toBe(5);
        expect(tap.parentNode).toBe(target);

        ops.undo();
        expect(beats(tap.startTime)).toBe(2);
        expect(beats(tap.endTime)).toBe(2);
    });

    it("NoteTimeChangeOperation：hold 改时间时 endTime 不动", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);
        const target = hold.parentNode.parentSeq.getNodeOf([1, 0, 1]);

        ops.do(new Op.NoteTimeChangeOperation(hold, target));
        expect(beats(hold.startTime)).toBe(1);
        expect(beats(hold.endTime)).toBe(4);

        ops.undo();
        expect(beats(hold.startTime)).toBe(2);
    });

    it("NoteTimeChangeOperation：hold 的目标时间不早于 endTime 时无效", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);
        const late = hold.parentNode.parentSeq.getNodeOf([4, 0, 1]);

        const op = new Op.NoteTimeChangeOperation(hold, late);
        expect(op.ineffective).toBe(true);
        ops.do(op);
        expect(beats(hold.startTime)).toBe(2);
    });

    it("NoteTimeChangeOperation：目标就是当前节点时无效", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const op = new Op.NoteTimeChangeOperation(tap, tap.parentNode);
        expect(op.ineffective).toBe(true);
    });

    it("NoteTimeChangeOperation：连续移动同一个音符被合并", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const seq = tap.parentNode.parentSeq;

        ops.do(new Op.NoteTimeChangeOperation(tap, seq.getNodeOf([5, 0, 1])));
        ops.do(new Op.NoteTimeChangeOperation(tap, seq.getNodeOf([6, 0, 1])));
        expect(ops.operations).toHaveLength(1);
        expect(beats(tap.startTime)).toBe(6);

        ops.undo();
        expect(beats(tap.startTime)).toBe(2);
    });

    it("NoteTimeChangeOperation：连续移动同一个 hold 被合并", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);
        const seq = hold.parentNode.parentSeq;

        ops.do(new Op.NoteTimeChangeOperation(hold, seq.getNodeOf([1, 0, 1])));
        ops.do(new Op.NoteTimeChangeOperation(hold, seq.getNodeOf([1.5, 0, 1])));
        expect(ops.operations).toHaveLength(1);
        expect(beats(hold.startTime)).toBeCloseTo(1.5);

        ops.undo();
        expect(beats(hold.startTime)).toBe(2);
    });

    it("NoteTimeChangeOperation：不同音符的移动不合并", () => {
        const { ops, line } = setup();
        const a = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const b = add(ops, line, NoteType.tap, [3, 0, 1], [3, 0, 1]);
        const seq = a.parentNode.parentSeq;

        ops.do(new Op.NoteTimeChangeOperation(a, seq.getNodeOf([5, 0, 1])));
        ops.do(new Op.NoteTimeChangeOperation(b, seq.getNodeOf([6, 0, 1])));
        expect(ops.operations).toHaveLength(2);
    });

    it("NoteTimeChangeOperation.byTime：没有父节点时抛错", () => {
        const orphan = new Note(noteData(NoteType.tap, [2, 0, 1], [2, 0, 1]));
        expect(() => Op.NoteTimeChangeOperation.byTime(orphan, [4, 0, 1])).toThrow();
    });

    it("NoteTimeChangeOperation.byTime：按时间移动", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(Op.NoteTimeChangeOperation.byTime(tap, [7, 0, 1]));
        expect(beats(tap.startTime)).toBe(7);
    });
});

describe("音符操作 / hold 结束时间", () => {
    it("HoldEndTimeChangeOperation：改尾、撤销，并保持节点内排序", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [3, 0, 1]);
        const other = add(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);
        const node = hold.parentNode;

        ops.do(new Op.HoldEndTimeChangeOperation(hold, [6, 0, 1]));
        expect(beats(hold.endTime)).toBe(6);
        // 长 hold 应该排在前面
        expect(node.notes[0]).toBe(hold);
        expect(node.notes[1]).toBe(other);

        ops.undo();
        expect(beats(hold.endTime)).toBe(3);
        expect(node.notes[0]).toBe(other);
        expect(node.notes[1]).toBe(hold);
    });

    it("HoldEndTimeChangeOperation：endTime 不晚于 startTime 时无效", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [3, 0, 1]);
        const op = new Op.HoldEndTimeChangeOperation(hold, [2, 0, 1]);
        expect(op.ineffective).toBe(true);
    });

    it("HoldEndTimeChangeOperation：连续改尾被合并（含同值短路）", () => {
        const { ops, line } = setup();
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [3, 0, 1]);

        const target: TimeT = [4, 0, 1];
        const first = new Op.HoldEndTimeChangeOperation(hold, target);
        const sameValue = new Op.HoldEndTimeChangeOperation(hold, target);
        ops.do(first);
        ops.do(sameValue);
        expect(ops.operations).toHaveLength(1);
        expect(beats(hold.endTime)).toBe(4);

        ops.do(new Op.HoldEndTimeChangeOperation(hold, [5, 0, 1]));
        expect(ops.operations).toHaveLength(1);
        expect(beats(hold.endTime)).toBe(5);

        ops.undo();
        expect(beats(hold.endTime)).toBe(3);
    });

    it("HoldEndTimeChangeOperation：不同 hold 不合并", () => {
        const { ops, line } = setup();
        const a = add(ops, line, NoteType.hold, [2, 0, 1], [3, 0, 1]);
        const b = add(ops, line, NoteType.hold, [4, 0, 1], [5, 0, 1]);

        ops.do(new Op.HoldEndTimeChangeOperation(a, [4, 0, 1]));
        ops.do(new Op.HoldEndTimeChangeOperation(b, [6, 0, 1]));
        expect(ops.operations).toHaveLength(2);
    });
});

describe("音符操作 / speed 与 yOffset", () => {
    it("NoteSpeedChangeOperation：换到对应速度的 NNList，撤销回到原列表", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const oldList = tap.parentNode.parentSeq;

        ops.do(new Op.NoteSpeedChangeOperation(tap, 2, line));
        expect(tap.speed).toBe(2);
        expect(tap.parentNode.parentSeq.speed).toBe(2);
        expect(tap.parentNode.parentSeq).not.toBe(oldList);

        ops.undo();
        expect(tap.speed).toBe(1);
        expect(tap.parentNode.parentSeq).toBe(oldList);
    });

    it("NoteSpeedChangeOperation：speed 改 0 且 yOffset 非 0 时无效", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1], { yOffset: 50 });

        const op = new Op.NoteSpeedChangeOperation(tap, 0, line);
        expect(op.ineffective).toBe(true);
    });

    it("NoteYOffsetChangeOperation：换到对应 yOffset 的 NNList，撤销复原", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const oldList = tap.parentNode.parentSeq;

        ops.do(new Op.NoteYOffsetChangeOperation(tap, 120, line));
        expect(tap.yOffset).toBe(120);
        expect(tap.parentNode.parentSeq).not.toBe(oldList);

        ops.undo();
        expect(tap.yOffset).toBe(0);
        expect(tap.parentNode.parentSeq).toBe(oldList);
    });

    it("NoteYOffsetChangeOperation：speed 为 0 且 yOffset 改非 0 时无效", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1], { speed: 0 });

        const op = new Op.NoteYOffsetChangeOperation(tap, 30, line);
        expect(op.ineffective).toBe(true);
    });
});

describe("音符操作 / 类型切换的其它情况", () => {
    it("NoteTypeChangeOperation：tap → drag 不走换列表的分支", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const node = tap.parentNode;

        ops.do(new Op.NoteTypeChangeOperation(tap, NoteType.drag));
        expect(tap.type).toBe(NoteType.drag);
        expect(tap.parentNode).toBe(node);

        ops.undo();
        expect(tap.type).toBe(NoteType.tap);
    });
});

describe("音符操作 / 批量时间移动与偏移", () => {
    it("MultiNoteTimeMoveOperation：空数组 / 没有父节点的音符都是无效的", () => {
        const { line } = setup();
        expect(new Op.MultiNoteTimeMoveOperation([]).ineffective).toBe(true);

        const orphan = new Note(noteData(NoteType.tap, [2, 0, 1], [2, 0, 1]));
        const op = new Op.MultiNoteTimeMoveOperation([{ note: orphan, startTime: [3, 0, 1] }]);
        expect(op.ineffective).toBe(true);
        expect(line).toBeTruthy();
    });

    it("MultiNoteTimeMoveOperation：所有音符都原地不动时无效", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const op = new Op.MultiNoteTimeMoveOperation([{ note: tap, startTime: [2, 0, 1] }]);
        expect(op.ineffective).toBe(true);
    });

    it("MultiNoteTimeMoveOperation：重复的音符只处理一次", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(new Op.MultiNoteTimeMoveOperation([
            { note: tap, startTime: [5, 0, 1] },
            { note: tap, startTime: [6, 0, 1] },
        ]));
        expect(beats(tap.startTime)).toBe(5);
    });

    it("MultiNoteOffsetOperation：普通列表 / hold 列表都能平移并撤销", () => {
        const { ops, line } = setup();
        const tap = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const hold = add(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);

        const tapList = tap.parentNode.parentSeq;
        ops.do(new Op.MultiNoteOffsetOperation(tapList, [tap], [2, 0, 1]));
        expect(beats(tap.startTime)).toBe(4);
        expect(beats(tap.endTime)).toBe(4);
        ops.undo();
        expect(beats(tap.startTime)).toBe(2);

        const holdList = hold.parentNode.parentSeq;
        ops.do(new Op.MultiNoteOffsetOperation(holdList, [hold], [1, 0, 1]));
        expect(beats(hold.startTime)).toBe(3);
        expect(beats(hold.endTime)).toBe(5);
        ops.undo();
        expect(beats(hold.startTime)).toBe(2);
        expect(beats(hold.endTime)).toBe(4);

        // lazy 被显式禁用了（调了也不会怎么样）
        expect((Op.MultiNoteOffsetOperation as any).lazy()).toBeUndefined();
    });

    it("NNListTimeRangeDeleteOperation：删除区间并把后面的音符前移", () => {
        const { ops, line } = setup();
        const a = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const b = add(ops, line, NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const c = add(ops, line, NoteType.tap, [6, 0, 1], [6, 0, 1]);
        const d = add(ops, line, NoteType.tap, [8, 0, 1], [8, 0, 1]);
        const list = a.parentNode.parentSeq;

        ops.do(new Op.NNListTimeRangeDeleteOperation(list, [[4, 0, 1], [6, 0, 1]]));
        expect(b.parentNode).toBeFalsy();
        expect(c.parentNode).toBeFalsy();
        expect(beats(a.startTime)).toBe(2);
        expect(beats(d.startTime)).toBe(6);

        ops.undo();
        expect(b.parentNode).toBeTruthy();
        expect(c.parentNode).toBeTruthy();
        expect(beats(d.startTime)).toBe(8);
    });

    it("NNListTimeRangeDeleteOperation：updatesJump=false 时跳过跳数组更新", () => {
        const { ops, line } = setup();
        const a = add(ops, line, NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const list = a.parentNode.parentSeq;

        ops.do(new Op.NNListTimeRangeDeleteOperation(list, [[4, 0, 1], [6, 0, 1]], false));
        expect(a.parentNode).toBeFalsy();
        ops.undo();
        expect(a.parentNode).toBeTruthy();
    });

    it("NNListAddBlankOperation：插入空白并把后面的音符后移", () => {
        const { ops, line } = setup();
        const a = add(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const b = add(ops, line, NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const list = a.parentNode.parentSeq;

        ops.do(new Op.NNListAddBlankOperation(list, [2, 0, 1], [2, 0, 1]));
        expect(beats(a.startTime)).toBe(2);
        expect(beats(b.startTime)).toBe(6);

        ops.undo();
        expect(beats(b.startTime)).toBe(4);
    });
});
