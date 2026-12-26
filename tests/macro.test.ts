/// <reference types="bun" />
import { describe, it, expect } from "bun:test";

import {
    Chart,
    EVENT_MACROS,
    EventMacroTime,
    EventMacroValue,
    EventNodeSequence,
    EventStartNode,
    EventType,
    KPAError,
    MacroEvaluator,
    MacroLib,
    NOTE_MACROS,
    NoteMacro,
    NoteType,
    TC,
} from "../src";

const rpeChart = () => ({
    META: { name: "macro", level: "1", offset: 0, charter: "", composer: "", illustrator: "", song: "", background: "", illustration: "", id: "" },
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
                    ],
                },
            ],
            notes: [
                { startTime: [0, 0, 1], endTime: [0, 0, 1], type: NoteType.tap, positionX: 0.25, above: 1, alpha: 255, isFake: 0, size: 2, speed: 1.5, yOffset: 0 },
            ],
        },
    ],
} as any);

const setup = () => {
    const chart = Chart.fromRPEJSON(rpeChart(), 10);
    const line = chart.judgeLines[0]!;
    const seq = line.eventLayers[0]!.alpha as EventNodeSequence<number>;
    const node = seq.head.next as EventStartNode<number>;
    const node2 = (seq.head.next as any).next.next as EventStartNode<number>;
    const nn = [...line.nnLists.values()][0]!;
    const note = nn.head.next.notes[0]!;
    return { chart, line, seq, node, node2, note };
};

describe("EVENT_MACROS / NOTE_MACROS 直接调用", () => {
    it("事件宏内置取值器", () => {
        const { chart, line, seq, node } = setup();
        expect(EVENT_MACROS["line.id"](node, chart)).toBe(0);
        expect(EVENT_MACROS["line.name"](node, chart)).toBe("line");
        expect(EVENT_MACROS["line.group"](node, chart)).toBe(line.group);
        expect(EVENT_MACROS["node.time"](node, chart)).toEqual(node.time);
        expect(EVENT_MACROS["node.value"](node, chart)).toBe(node.value);
        expect(EVENT_MACROS["seq.id"](node, chart)).toBe(seq.id);
        expect(EVENT_MACROS["seq.type"](node, chart)).toBe(EventType.alpha);
    });

    it("无法从序列 id 解析出判定线时返回 undefined", () => {
        const { chart } = setup();
        const seq = EventNodeSequence.newSeq(EventType.alpha, 10);
        seq.id = "no-line-number";
        const node = seq.head.next as EventStartNode<number>;
        expect(EVENT_MACROS["line.id"](node, chart)).toBeUndefined();
        expect(EVENT_MACROS["line.name"](node, chart)).toBeUndefined();
    });

    it("音符宏内置取值器", () => {
        const { line, note } = setup();
        expect(NOTE_MACROS["note.type"](note)).toBe(NoteType.tap);
        expect(NOTE_MACROS["note.size"](note)).toBe(2);
        expect(NOTE_MACROS["note.speed"](note)).toBe(1.5);
        expect(NOTE_MACROS["note.alpha"](note)).toBe(255);
        expect(NOTE_MACROS["note.yOffset"](note)).toBe(0);
        expect(NOTE_MACROS["note.positionX"](note)).toBe(0.25);
        expect(NOTE_MACROS["note.visibleBeats"](note)).toBe(note.visibleBeats);
        expect(NOTE_MACROS["note.above"](note)).toBe(true);
        expect(NOTE_MACROS["note.isFake"](note)).toBe(false);
        expect(NOTE_MACROS["note.startTime"](note)).toEqual([0, 0, 1]);
        expect(NOTE_MACROS["note.endTime"](note)).toEqual([0, 0, 1]);
        expect(NOTE_MACROS["line.id"](note)).toBe(0);
        expect(NOTE_MACROS["line.name"](note)).toBe("line");
        expect(NOTE_MACROS["line.group"](note)).toBe(line.group);
    });
});

describe("EventMacroValue / EventMacroTime", () => {
    it("普通事件宏求值与转储", () => {
        const { chart, node } = setup();
        const macro = new EventMacroValue("@node.value * 2 + 1", "double", false);
        expect(macro.eval(node, chart)).toBe(1);
        expect(macro.dumpContent()).toEqual({ id: "double", macro: "@node.value * 2 + 1", parametric: undefined });
        expect(macro.dumpForNode(node)).toBe("double");
        macro.bindNode(node, "double");
        expect(macro.consumers.get(node)).toBe(-1);
        expect(() => macro.bindNode(node, ["double", 0] as any)).toThrow();
        expect(macro.dumpLinkForNode(node)).toEqual(["value:double", -1]);
    });

    it("时间宏求值与转储", () => {
        const { chart, node } = setup();
        const macro = new EventMacroTime("JSON.stringify(@node.time)", "t", false);
        expect(macro.eval(node, chart)).toBe(JSON.stringify(TC.validateIp([0, 0, 1])));
        expect(macro.dumpLinkForNode(node)).toEqual(["time:t", -1]);
    });

    it("参数宏：proto 节点值/时间与绑定", () => {
        const { chart, node, node2 } = setup();
        const valueMacro = new EventMacroValue("@proto.value + @node.value", "pv", true);
        valueMacro.linkProtoNode(node2, 0);
        expect(node2.linkedMacros.has(valueMacro)).toBe(true);
        expect(valueMacro.protoNodes[0]).toBe(node2);
        expect(() => valueMacro.bindNode(node, "pv")).toThrow();
        valueMacro.bindNode(node, ["pv", 0]);
        expect(valueMacro.consumers.get(node)).toBe(0);
        expect(valueMacro.eval(node, chart)).toBe(node2.value + node.value);
        expect(valueMacro.dumpContent()).toEqual({ id: "pv", macro: "@proto.value + @node.value", parametric: true });
        expect(valueMacro.dumpForNode(node)).toEqual(["pv", 0]);
        expect(valueMacro.dumpLinkForNode(node2)).toEqual(["value:pv", 0]);

        const timeMacro = new EventMacroTime("@proto.time", "pt", true);
        timeMacro.linkProtoNode(node2, 0);
        timeMacro.bindNode(node, ["pt", 0]);
        expect(timeMacro.eval(node, chart)).toEqual(node2.time);
        expect(timeMacro.dumpLinkForNode(node2)).toEqual(["time:pt", 0]);
    });

    it("未知事件宏抛错", () => {
        const { chart, node } = setup();
        const macro = new EventMacroValue("@unknown.thing", "bad", false);
        expect(() => macro.eval(node, chart)).toThrow();
    });

    it("checkSyntax：合法、参数占位、非参数含 proto、未知宏、JS 语法错误", () => {
        const valid = new EventMacroValue("@node.value + 1", "ok", false);
        expect(valid.checkSyntax()).toBeNull();

        const parametric = new EventMacroValue("@proto.value + 1", "p", true);
        expect(parametric.checkSyntax()).toBeNull();

        const badProto = new EventMacroValue("@proto.value + 1", "np", false);
        const protoErr = badProto.checkSyntax();
        expect(protoErr).toBeInstanceOf(KPAError);

        const unknown = new EventMacroValue("@unknown.thing + 1", "u", false);
        const unknownErr = unknown.checkSyntax();
        expect(unknownErr).toBeInstanceOf(KPAError);

        const badJs = new EventMacroValue("1 +", "js", false);
        const jsErr = badJs.checkSyntax();
        expect(jsErr).toBeInstanceOf(KPAError);
    });
});

describe("NoteMacro", () => {
    it("普通音符宏求值与转储", () => {
        const { chart, note } = setup();
        const macro = new NoteMacro("({ size: @note.size + 1 })", "note-double", false);
        expect(macro.eval(note, chart)).toEqual({ size: 3 });
        expect(macro.dumpContent()).toEqual({ id: "note-double", macro: "({ size: @note.size + 1 })", parametric: undefined });
        expect(macro.dumpForNote(note)).toBe("note-double");
        macro.bindNote(note, "note-double");
        expect(macro.consumers.get(note)).toBe(-1);
        expect(() => macro.bindNote(note, ["note-double", 0] as any)).toThrow();
        expect(macro.dumpLinkForNote(note)).toEqual(["note-double", -1]);
    });

    it("参数音符宏：proto 属性与绑定", () => {
        const { chart, note } = setup();
        const macro = new NoteMacro("({ size: @proto.size })", "note-proto", true);
        macro.linkProtoNote(note, 0);
        expect(note.linkedMacros.has(macro)).toBe(true);
        expect(() => macro.bindNote(note, "note-proto")).toThrow();
        macro.bindNote(note, ["note-proto", 0]);
        expect(macro.consumers.get(note)).toBe(0);
        expect(macro.eval(note, chart)).toEqual({ size: 2 });
        expect(macro.dumpContent()).toEqual({ id: "note-proto", macro: "({ size: @proto.size })", parametric: true });
        expect(macro.dumpForNote(note)).toEqual(["note-proto", 0]);
        expect(macro.dumpLinkForNote(note)).toEqual(["note-proto", 0]);
    });

    it("未知音符宏抛错", () => {
        const { chart, note } = setup();
        const macro = new NoteMacro("@unknown.thing", "bad", false);
        expect(() => macro.eval(note, chart)).toThrow();
    });

    it("checkSyntax 各分支", () => {
        expect(new NoteMacro("@note.size + 1", "ok", false).checkSyntax()).toBeNull();
        expect(new NoteMacro("@proto.size + 1", "p", true).checkSyntax()).toBeNull();
        expect(new NoteMacro("@proto.size + 1", "np", false).checkSyntax()).toBeInstanceOf(KPAError);
        expect(new NoteMacro("@unknown.thing", "u", false).checkSyntax()).toBeInstanceOf(KPAError);
        expect(new NoteMacro("1 +", "js", false).checkSyntax()).toBeInstanceOf(KPAError);
    });
});

describe("MacroLib 读写与转储", () => {
    it("时间 / 数值 / 音符宏与宏求值器的往返", () => {
        const lib = new MacroLib();
        lib.readTimeMacros([{ id: "t1", macro: "@node.time", parametric: false }]);
        expect(lib.timeMacros.get("t1")).toBeInstanceOf(EventMacroTime);
        expect(lib.dumpTimeMacros()).toEqual([{ id: "t1", macro: "@node.time", parametric: undefined }]);

        lib.readValueMacros([
            { id: "v1", macro: "@node.value", parametric: false },
            { id: "v2", macro: "@proto.value", parametric: true },
        ]);
        expect(lib.valueMacros.get("v1")).toBeInstanceOf(EventMacroValue);
        expect(lib.valueMacros.get("v2")!.parametric).toBe(true);
        expect(lib.dumpValueMacros().length).toBe(2);

        lib.readNoteMacros([{ id: "n1", macro: "@note.size", parametric: true }]);
        expect(lib.noteMacros.get("n1")).toBeInstanceOf(NoteMacro);
        expect(lib.dumpNoteMacros()).toEqual([{ id: "n1", macro: "@note.size", parametric: true }]);

        lib.readMacroEvaluators([{ id: "m1", macro: "@node.value + 1" } as any]);
        expect(lib.macroEvaluators.get("m1")).toBeInstanceOf(MacroEvaluator);
        expect(lib.dumpMacroEvaluators()).toEqual([{ id: "m1", macro: "@node.value + 1" }]);
    });
});
