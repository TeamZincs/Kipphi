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
import {
    MultiNoteDragOperation,
    MultiNoteEditOperation,
    MultiNotePasteOperation,
    NoteTimeRangeChangeOperation,
} from "./note";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "", illustration: "", charter: "", composer: "",
        id: "", level: "", name: "note composite", offset: 0, song: "",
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
    const chart = Chart.fromRPEJSON(rpeChart, 30, extraJson);
    const ops = new Op.OperationList(chart);
    const line = new JudgeLine(chart);
    ops.do(new Op.JudgeLineCreateOperation(chart, line));
    return { chart, ops, line };
};

const addNote = (
    ops: Op.OperationList,
    line: JudgeLine,
    type: NoteType,
    start: TimeT,
    end: TimeT,
    extra: Record<string, unknown> = {},
) => {
    const note = new Note(noteData(type, start, end, extra));
    ops.do(new Op.NoteAddOperation(note, line.getNode(note, true)));
    ops.clear();
    return note;
};

const makeNote = (type: NoteType, start: TimeT, end: TimeT, extra: Record<string, unknown> = {}) =>
    new Note(noteData(type, start, end, extra));

describe("MultiNoteDragOperation", () => {
    it("同时改 X 与时间，撤销整体还原", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(new MultiNoteDragOperation([{
            note,
            positionX: 0.25,
            startTime: [3, 0, 1],
        }]));
        expect(note.positionX).toBe(0.25);
        expect(TC.toBeats(note.startTime)).toBe(3);

        ops.undo();
        expect(note.positionX).toBe(0.5);
        expect(TC.toBeats(note.startTime)).toBe(2);
    });

    it("纯横移只改位置，不重建时间", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        ops.do(new MultiNoteDragOperation([{
            note,
            positionX: 0.75,
            startTime: [2, 0, 1],
        }]));
        expect(note.positionX).toBe(0.75);
        expect(TC.toBeats(note.startTime)).toBe(2);

        ops.undo();
        expect(note.positionX).toBe(0.5);
    });

    it("不改位置也不改时间时无效；空列表也无效", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);

        expect(new MultiNoteDragOperation([]).ineffective).toBe(true);
        expect(new MultiNoteDragOperation([{
            note,
            startTime: [2, 0, 1],
        }]).ineffective).toBe(true);
    });

    it("Hold 头尾一起移动", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);

        ops.do(new MultiNoteDragOperation([{
            note,
            startTime: [3, 0, 1],
            endTime: [5, 0, 1],
        }]));
        expect(TC.toBeats(note.startTime)).toBe(3);
        expect(TC.toBeats(note.endTime)).toBe(5);

        ops.undo();
        expect(TC.toBeats(note.startTime)).toBe(2);
        expect(TC.toBeats(note.endTime)).toBe(4);
    });
});

describe("NoteTimeRangeChangeOperation", () => {
    it("同时改开始与结束时间", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);

        ops.do(new NoteTimeRangeChangeOperation(note, {
            startTime: [3, 0, 1],
            endTime: [6, 0, 1],
        }));
        expect(TC.toBeats(note.startTime)).toBe(3);
        expect(TC.toBeats(note.endTime)).toBe(6);

        ops.undo();
        expect(TC.toBeats(note.startTime)).toBe(2);
        expect(TC.toBeats(note.endTime)).toBe(4);
    });

    it("只改开始或只改结束", () => {
        const { ops, line } = setup();
        const note = addNote(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);

        ops.do(new NoteTimeRangeChangeOperation(note, { startTime: [3, 0, 1] }));
        expect(TC.toBeats(note.startTime)).toBe(3);
        expect(TC.toBeats(note.endTime)).toBe(4);
        ops.undo();

        ops.do(new NoteTimeRangeChangeOperation(note, { endTime: [5, 0, 1] }));
        expect(TC.toBeats(note.startTime)).toBe(2);
        expect(TC.toBeats(note.endTime)).toBe(5);
        ops.undo();

        expect(new NoteTimeRangeChangeOperation(note, {}).ineffective).toBe(true);
    });
});

describe("MultiNotePasteOperation", () => {
    it("默认粘贴到目标判定线，支持剪切", () => {
        const { ops, line } = setup();
        const original = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const pasted = makeNote(NoteType.tap, [4, 0, 1], [4, 0, 1]);

        ops.do(new MultiNotePasteOperation([pasted], [original], line, {
            deletesOriginal: true,
        }));
        expect(original.parentNode).toBeNull();
        expect(pasted.parentNode).toBeDefined();

        ops.undo();
        expect(original.parentNode).toBeDefined();
        expect(pasted.parentNode).toBeNull();
    });

    it("keepOriginalList 粘回原列表", () => {
        const { ops, line } = setup();
        const original = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const pasted = makeNote(NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const list = original.parentNode.parentSeq;

        ops.do(new MultiNotePasteOperation([pasted], [original], line, {
            keepOriginalList: true,
        }));
        expect(pasted.parentNode.parentSeq).toBe(list);

        ops.undo();
        expect(pasted.parentNode).toBeNull();
    });

    it("整批能落进选中的 NNList 时优先用它", () => {
        const { ops, line } = setup();
        const original = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const pasted = makeNote(NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const selected = line.getNNList(1, 0, false, true);

        ops.do(new MultiNotePasteOperation([pasted], [original], line, {
            targetNNList: selected,
        }));
        expect(pasted.parentNode.parentSeq).toBe(selected);

        ops.undo();
        expect(pasted.parentNode).toBeNull();
    });

    it("选中的列表类型不匹配时回退到默认分发", () => {
        const { ops, line } = setup();
        const original = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const pasted = makeNote(NoteType.tap, [4, 0, 1], [4, 0, 1]);
        const selected = line.getNNList(1, 0, true, true);

        ops.do(new MultiNotePasteOperation([pasted], [original], line, {
            targetNNList: selected,
        }));
        expect(pasted.parentNode.parentSeq).not.toBe(selected);

        ops.undo();
        expect(new MultiNotePasteOperation([], [], line).ineffective).toBe(true);
    });
});

describe("MultiNoteEditOperation", () => {
    it("按字段批量修改，跳过非法条目", () => {
        const { ops, line } = setup();
        const hold = addNote(ops, line, NoteType.hold, [2, 0, 1], [4, 0, 1]);
        const tap = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const orphan = makeNote(NoteType.tap, [2, 0, 1], [2, 0, 1]);

        const errorSpy = console.error;
        console.error = () => {};

        try {
            const op = new MultiNoteEditOperation([
                { note: hold, field: "endTime", value: [5, 0, 1] },
                { note: tap, field: "startTime", value: [3, 0, 1] },
                { note: tap, field: "speed", value: 2 },
                { note: tap, field: "yOffset", value: 10 },
                { note: hold, field: "alpha", value: 128 },
                { note: orphan, field: "startTime", value: [4, 0, 1] },
            ]);

            ops.do(op);
            expect(TC.toBeats(hold.endTime)).toBe(5);
            expect(TC.toBeats(tap.startTime)).toBe(3);
            expect(tap.speed).toBe(2);
            expect(tap.yOffset).toBe(10);
            expect(hold.alpha).toBe(128);

            ops.undo();
            expect(TC.toBeats(hold.endTime)).toBe(4);
            expect(TC.toBeats(tap.startTime)).toBe(2);
            expect(tap.speed).toBe(1);
            expect(tap.yOffset).toBe(0);
            expect(hold.alpha).toBe(255);

            const invalid = new MultiNoteEditOperation([
                { note: tap, field: "alpha", value: "bad" },
            ]);
            expect(invalid.ineffective).toBe(true);
        } finally {
            console.error = errorSpy;
        }
    });
});
