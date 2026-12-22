/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    Chart,
    EventMacroTime,
    EventMacroValue,
    EventNodeSequence,
    EventStartNode,
    JudgeLine,
    MacroEvaluator,
    Note,
    NoteMacro,
    NoteType,
    Op,
    TC,
    type ChartDataRPE,
    type PhiraExtraJson,
    type TimeT,
} from "../index";

const rpe = (): any => ({
    META: { name: "macro ops", level: "test", offset: 0 },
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
                        { startTime: [0, 0, 1], endTime: [1, 0, 1], start: 0, end: 50 },
                        { startTime: [1, 0, 1], endTime: [2, 0, 1], start: 50, end: 100 },
                        { startTime: [2, 0, 1], endTime: [3, 0, 1], start: 100, end: 100 },
                    ],
                },
            ],
        },
    ],
});

const setupEvent = () => {
    const chart = Chart.fromRPEJSON(rpe(), 10);
    const ops = new Op.OperationList(chart);
    const line = chart.judgeLines[0]!;
    const alpha = line.eventLayers[0]!.alpha as EventNodeSequence<number>;
    const node = starts(alpha)[1]!;
    return { chart, ops, line, alpha, node };
};

function starts(seq: EventNodeSequence<any>): EventStartNode<any>[] {
    const out: EventStartNode<any>[] = [];
    let node: any = seq.head.next;
    for (let guard = 0; node && node !== seq.tail && guard < 128; guard += 1) {
        if (node instanceof EventStartNode) out.push(node);
        node = node.next;
    }
    return out;
}

const rpeNoteChart = {
    BPMList: [{ bpm: 120, startTime: [0, 0, 1] }],
    META: {
        RPEVersion: 3,
        background: "", illustration: "", charter: "", composer: "",
        id: "", level: "", name: "macro ops", offset: 0, song: "",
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

const setupNote = () => {
    const chart = Chart.fromRPEJSON(rpeNoteChart, 30, extraJson);
    const ops = new Op.OperationList(chart);
    const line = new JudgeLine(chart);
    ops.do(new Op.JudgeLineCreateOperation(chart, line));
    ops.clear();
    return { chart, ops, line };
};

const makeNote = (type: NoteType, start: TimeT, end: TimeT, extra: Record<string, unknown> = {}) =>
    new Note(noteData(type, start, end, extra));

const addNote = (
    ops: Op.OperationList,
    line: JudgeLine,
    type: NoteType,
    start: TimeT,
    end: TimeT,
    extra: Record<string, unknown> = {},
) => {
    const note = makeNote(type, start, end, extra);
    ops.do(new Op.NoteAddOperation(note, line.getNode(note, true)));
    ops.clear();
    return note;
};

describe("事件宏操作", () => {
    it("EventNodeMacroTimeReevaluateOperation：按宏改时间，非法结果回退当前时间", () => {
        const { chart, ops, node } = setupEvent();
        const macro = new EventMacroTime("[1, 1, 4]", "mt", false);
        node.macroTime = macro;

        const op = new Op.EventNodeMacroTimeReevaluateOperation(node, chart);
        ops.do(op);
        expect(TC.toBeats(node.time)).toBeCloseTo(1.25, 5);

        ops.undo();
        expect(TC.toBeats(node.time)).toBe(1);

        const badMacro = new EventMacroTime("42", "bad", false);
        node.macroTime = badMacro;
        const badOp = new Op.EventNodeMacroTimeReevaluateOperation(node, chart);
        ops.do(badOp);
        expect(TC.toBeats(node.time)).toBe(1);
        expect(badOp.ineffective).toBe(true);
    });

    it("MacroTimeReevaluateOperation：重算宏的全部消费者", () => {
        const { chart, ops, node } = setupEvent();
        const macro = new EventMacroTime("[1, 1, 4]", "mt-all", false);
        macro.consumers.set(node, -1);
        node.macroTime = macro;

        ops.do(new Op.MacroTimeReevaluateOperation(macro, chart));
        expect(TC.toBeats(node.time)).toBeCloseTo(1.25, 5);

        ops.undo();
        expect(TC.toBeats(node.time)).toBe(1);
    });

    it("MacroTimeAssignOperation / MacroTimeDeassginOperation：绑定、解绑与撤销", () => {
        const { ops, node } = setupEvent();
        const macro = new EventMacroTime("[1, 1, 4]", "mt-assign", false);

        ops.do(new Op.MacroTimeAssignOperation(macro, node));
        expect(node.macroTime).toBe(macro);
        expect(TC.toBeats(node.time)).toBeCloseTo(1.25, 5);

        ops.undo();
        expect(node.macroTime).toBeNull();
        expect(TC.toBeats(node.time)).toBe(1);

        node.macroTime = macro;
        ops.do(new Op.MacroTimeDeassginOperation(node));
        expect(node.macroTime).toBeNull();
        // 解绑只清宏，不改当前时间
        expect(TC.toBeats(node.time)).toBe(1);

        ops.undo();
        expect(node.macroTime).toBe(macro);
    });

    it("EventNodeMacroValueReevaluateOperation / MacroValueReevaluateOperation", () => {
        const { chart, ops, node } = setupEvent();
        const macro = new EventMacroValue("55", "mv", false);
        node.macro = macro;

        ops.do(new Op.EventNodeMacroValueReevaluateOperation(node, chart));
        expect(node.value).toBe(55);
        ops.undo();
        expect(node.value).toBe(50);

        macro.consumers.set(node, -1);
        ops.do(new Op.MacroValueReevaluateOperation(macro, chart));
        expect(node.value).toBe(55);
        ops.undo();
        expect(node.value).toBe(50);
    });

    it("MacroValueAssignOperation / MacroValueDeassginOperation：绑定、解绑与撤销", () => {
        const { ops, node } = setupEvent();
        const macro = new EventMacroValue("77", "mv-assign", false);

        ops.do(new Op.MacroValueAssignOperation(macro, node));
        expect(node.macro).toBe(macro);
        expect(node.value).toBe(77);

        ops.undo();
        expect(node.macro).toBeUndefined();
        expect(node.value).toBe(50);

        node.macro = macro;
        node.value = 77;
        ops.do(new Op.MacroValueDeassginOperation(node));
        expect(node.macro).toBeNull();

        ops.undo();
        expect(node.macro).toBe(macro);
    });

    it("MacroExpressionChangeOperation：同时支持宏与求值器，改文本可撤销", () => {
        const { ops } = setupEvent();
        const noteMacro = new NoteMacro("({ positionX: 0.5 })", "nm", false);
        ops.do(new Op.MacroExpressionChangeOperation(noteMacro, "({ positionX: 0.25 })"));
        expect(noteMacro.macro).toBe("({ positionX: 0.25 })");
        ops.undo();
        expect(noteMacro.macro).toBe("({ positionX: 0.5 })");

        const evaluator = new MacroEvaluator<number>("@node.value + 1", "ev");
        ops.do(new Op.MacroExpressionChangeOperation(evaluator, "@node.value + 2"));
        expect(evaluator.expression).toBe("@node.value + 2");
        ops.undo();
        expect(evaluator.expression).toBe("@node.value + 1");
    });

    it("MacroEvaluatorReevaluateOperation：重新编译消费者，撤销恢复旧求值器", () => {
        const { chart, ops, node } = setupEvent();
        const evaluator = new MacroEvaluator<number>("@node.value + 1", "ev-re");
        evaluator.assignTo(node, chart);
        const original = evaluator.consumers.get(node)!;
        expect(original.jsExpr).toBe("50  + 1");

        evaluator.expression = "@node.value + 2";
        ops.do(new Op.MacroEvaluatorReevaluateOperation(evaluator, chart));
        const recompiled = evaluator.consumers.get(node)!;
        expect(recompiled).not.toBe(original);
        expect(recompiled.jsExpr).toBe("50  + 2");
        expect(node.evaluator).toBe(evaluator);

        ops.undo();
        expect(evaluator.consumers.get(node)).toBe(original);
    });
});

describe("音符宏操作", () => {
    it("NoteNoteMacroReevaluateOperation：按宏更新时间与普通属性并可撤销", () => {
        const { chart, ops, line } = setupNote();
        const note = addNote(ops, line, NoteType.hold, [1, 0, 1], [4, 0, 1]);
        const macro = new NoteMacro(
            "({ startTime: [2, 0, 1], endTime: [3, 0, 1], positionX: 0.25, alpha: 128, size: 1.5, above: true, isFake: true, visibleBeats: 4 })",
            "nm-full",
            false,
        );
        note.macro = macro;

        ops.do(new Op.NoteNoteMacroReevaluateOperation(note, chart));
        expect(TC.toBeats(note.startTime)).toBe(2);
        expect(TC.toBeats(note.endTime)).toBe(3);
        expect(note.positionX).toBe(0.25);
        expect(note.alpha).toBe(128);
        expect(note.size).toBe(1.5);
        expect(note.above).toBe(true);
        expect(note.isFake).toBe(true);
        expect(note.visibleBeats).toBe(4);

        ops.undo();
        expect(TC.toBeats(note.startTime)).toBe(1);
        expect(TC.toBeats(note.endTime)).toBe(4);
        expect(note.positionX).toBe(0.5);
        expect(note.alpha).toBe(255);
        expect(note.size).toBe(1);
        expect(note.above).toBe(false);
        expect(note.isFake).toBe(false);
        expect(note.visibleBeats).toBe(999);
    });

    it("NoteNoteMacroReevaluateOperation：按宏改 yOffset 与 speed", () => {
        const { chart, ops, line } = setupNote();
        const yNote = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        yNote.macro = new NoteMacro("({ yOffset: 10 })", "nm-y", false);
        ops.do(new Op.NoteNoteMacroReevaluateOperation(yNote, chart));
        expect(yNote.yOffset).toBe(10);
        ops.undo();
        expect(yNote.yOffset).toBe(0);

        const sNote = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        sNote.macro = new NoteMacro("({ speed: 2 })", "nm-speed", false);
        ops.do(new Op.NoteNoteMacroReevaluateOperation(sNote, chart));
        expect(sNote.speed).toBe(2);
        ops.undo();
        expect(sNote.speed).toBe(1);
    });

    it("NoteMacroReevaluateOperation：重算全部消费者", () => {
        const { chart, ops, line } = setupNote();
        const note = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const macro = new NoteMacro("({ positionX: 0.75 })", "nm-all", false);
        macro.consumers.set(note, -1);
        note.macro = macro;

        ops.do(new Op.NoteMacroReevaluateOperation(macro, chart));
        expect(note.positionX).toBe(0.75);
        ops.undo();
        expect(note.positionX).toBe(0.5);
    });

    it("NoteMacroAssignOperation / NoteMacroDeassginOperation：绑定、解绑与撤销", () => {
        const { ops, line } = setupNote();
        const note = addNote(ops, line, NoteType.tap, [2, 0, 1], [2, 0, 1]);
        const macro = new NoteMacro("({ positionX: 0.3 })", "nm-assign", false);

        ops.do(new Op.NoteMacroAssignOperation(macro, note));
        expect(note.macro).toBe(macro);
        expect(note.positionX).toBe(0.3);

        ops.undo();
        expect(note.macro).toBeUndefined();
        expect(note.positionX).toBe(0.5);

        note.macro = macro;
        ops.do(new Op.NoteMacroDeassginOperation(note));
        expect(note.macro).toBeNull();

        ops.undo();
        expect(note.macro).toBe(macro);
    });

    it("MultiNoteAddWithMacroOperation：整批添加并统一挂宏", () => {
        const { ops, line } = setupNote();
        const macro = new NoteMacro("({ positionX: 0.2 })", "nm-batch", false);
        const notes = [
            makeNote(NoteType.tap, [1, 0, 1], [1, 0, 1]),
            makeNote(NoteType.tap, [2, 0, 1], [2, 0, 1]),
        ];

        const op = new Op.MultiNoteAddWithMacroOperation(notes, line, macro);
        expect(op.updatesEditor).toBe(true);
        expect(Number.isNaN(op.comboDelta)).toBe(true);
        ops.do(op);
        expect(notes.every((note) => note.parentNode !== undefined)).toBe(true);
        expect(notes.every((note) => note.macro === macro)).toBe(true);
        expect(notes.every((note) => note.positionX === 0.2)).toBe(true);

        ops.undo();
        expect(notes.every((note) => note.parentNode === null)).toBe(true);
        expect(notes.every((note) => note.macro === undefined)).toBe(true);
        expect(notes.every((note) => note.positionX === 0.5)).toBe(true);
    });

    it("MultiNoteAddWithMacroOperation：不传宏与空音符列表", () => {
        const { ops, line } = setupNote();
        const notes = [makeNote(NoteType.tap, [1, 0, 1], [1, 0, 1])];
        const op = new Op.MultiNoteAddWithMacroOperation(notes, line);
        ops.do(op);
        expect(notes[0]!.parentNode).toBeDefined();
        ops.undo();
        expect(notes[0]!.parentNode).toBeNull();

        const empty = new Op.MultiNoteAddWithMacroOperation([], line);
        expect(empty.ineffective).toBe(true);
        expect(empty.length).toBe(0);
    });
});
