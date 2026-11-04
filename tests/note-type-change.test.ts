import { it, expect, describe } from "bun:test";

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
        name: "type change test",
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

/** 建一条判定线 + 一个 hold 音符，返回常用的几个对象 */
const setup = () => {
    const chart = makeChart();
    const ops = new Op.OperationList(chart);
    const line = new JudgeLine(chart);

    ops.do(new Op.JudgeLineCreateOperation(chart, line));

    const note = Note.fromKPAJSON(
        {
            type: NoteType.hold,
            startTime: [2, 0, 1],
            endTime: [3, 0, 1],
            positionX: 0.5,
            above: 0,
            alpha: 1,
            isFake: 0,
            size: 1,
            judgeSize: 1,
            speed: 1,
            yOffset: 0,
            visibleBeats: 999,
        } as never,
        chart,
        ""
    );

    ops.do(new Op.NoteAddOperation(note, line.getNode(note, true)));

    return { chart, ops, line, note };
};

describe("NoteTypeChangeOperation", () => {
    it("hold → 非 hold 之后音符还在谱里", () => {
        const { ops, note } = setup();

        expect(note.parentNode).toBeTruthy();

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));

        expect(note.type).toBe(NoteType.tap);
        expect(note.parentNode).toBeTruthy();
    });

    it("hold → 非 hold 可以撤销回 hold", () => {
        const { ops, note } = setup();

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));
        ops.undo();

        expect(note.type).toBe(NoteType.hold);
        expect(note.parentNode).toBeTruthy();
    });

    it("非 hold → hold 之后也在", () => {
        const { ops, note } = setup();

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));
        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.hold));

        expect(note.type).toBe(NoteType.hold);
        expect(note.parentNode).toBeTruthy();
    });

    it("hold → 非 hold：endTime 归到 startTime", () => {
        const { ops, note } = setup();

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));

        expect(TC.eq(note.endTime, note.startTime)).toBe(true);
    });

    it("非 hold → hold：endTime = startTime + 1 拍", () => {
        const { ops, note } = setup();

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));
        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.hold));

        expect(TC.toBeats(note.endTime) - TC.toBeats(note.startTime)).toBeCloseTo(
            1,
            6
        );
    });

    it("撤销之后 endTime 回到原值", () => {
        const { ops, note } = setup();
        const original = TC.toBeats(note.endTime);

        ops.do(new Op.NoteTypeChangeOperation(note, NoteType.tap));
        ops.undo();

        expect(note.type).toBe(NoteType.hold);
        expect(TC.toBeats(note.endTime)).toBeCloseTo(original, 6);
    });
});
