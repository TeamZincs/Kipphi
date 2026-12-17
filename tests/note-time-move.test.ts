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
} from "../src";

const rpeChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "",
        illustration: "",
        charter: "",
        composer: "",
        id: "",
        level: "",
        name: "time move test",
        offset: 0,
        song: "",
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
    start: [number, number, number],
    end: [number, number, number],
) =>
    ({
        type,
        startTime: start,
        endTime: end,
        positionX: 0.5,
        above: 0,
        alpha: 1,
        isFake: 0,
        size: 1,
        judgeSize: 1,
        speed: 1,
        yOffset: 0,
        visibleBeats: 999,
    }) as never;

const setup = () => {
    const chart = makeChart();
    const ops = new Op.OperationList(chart);
    const line = new JudgeLine(chart);

    ops.do(new Op.JudgeLineCreateOperation(chart, line));

    const hold = Note.fromKPAJSON(
        noteData(NoteType.hold, [2, 0, 1], [3, 0, 1]),
        chart,
        "",
    );
    const tap = Note.fromKPAJSON(
        noteData(NoteType.tap, [4, 0, 1], [4, 0, 1]),
        chart,
        "",
    );

    ops.do(new Op.NoteAddOperation(hold, line.getNode(hold, true)));
    ops.do(new Op.NoteAddOperation(tap, line.getNode(tap, true)));

    return { chart, ops, line, hold, tap };
};

const beats = (t: [number, number, number]) => TC.toBeats(t);

describe("MultiNoteTimeMoveOperation", () => {
    it("批量移动时头尾一起移动，delta 超过 hold 长度也不会被拒绝", () => {
        const { ops, hold, tap } = setup();

        ops.do(
            new Op.MultiNoteTimeMoveOperation([
                { note: hold, startTime: [7, 0, 1], endTime: [8, 0, 1] },
                { note: tap, startTime: [9, 0, 1], endTime: [9, 0, 1] },
            ]),
        );

        expect(beats(hold.startTime)).toBe(7);
        expect(beats(hold.endTime)).toBe(8);
        expect(beats(tap.startTime)).toBe(9);
        expect(hold.parentNode).toBeTruthy();
        expect(tap.parentNode).toBeTruthy();
    });

    it("撤销后恢复原位", () => {
        const { ops, hold, tap } = setup();

        ops.do(
            new Op.MultiNoteTimeMoveOperation([
                { note: hold, startTime: [7, 0, 1], endTime: [8, 0, 1] },
                { note: tap, startTime: [9, 0, 1], endTime: [9, 0, 1] },
            ]),
        );
        ops.undo();

        expect(beats(hold.startTime)).toBe(2);
        expect(beats(hold.endTime)).toBe(3);
        expect(beats(tap.startTime)).toBe(4);
        expect(hold.parentNode).toBeTruthy();
        expect(tap.parentNode).toBeTruthy();
    });

    it("单拖 hold 头：不传 endTime 时尾保持不动", () => {
        const { ops, hold } = setup();

        ops.do(
            new Op.MultiNoteTimeMoveOperation([
                { note: hold, startTime: [2.5, 0, 1] },
            ]),
        );

        expect(beats(hold.startTime)).toBe(2.5);
        expect(beats(hold.endTime)).toBe(3);
    });

    it("最终状态不合法时整批不执行", () => {
        const { ops, hold, tap } = setup();

        ops.do(
            new Op.MultiNoteTimeMoveOperation([
                { note: hold, startTime: [3.5, 0, 1] },
                { note: tap, startTime: [9, 0, 1], endTime: [9, 0, 1] },
            ]),
        );

        expect(beats(hold.startTime)).toBe(2);
        expect(beats(hold.endTime)).toBe(3);
        expect(beats(tap.startTime)).toBe(4);
    });
});
