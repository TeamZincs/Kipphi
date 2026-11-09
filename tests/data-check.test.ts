import { beforeEach, describe, expect, it } from "bun:test";

import { KPAError } from "../src/env";
import { checkEventDataShape, checkNoteDataShape } from "../src/dataCheck";
import type { EventDataKPA2, NoteDataKPA } from "../src/chartTypes";

/**
 * 原始 JSON 的形状检查：坏字段只往 `KPAError.buffer` 记警告，不抛。
 */

const note = (): NoteDataKPA =>
    ({
        type: 1,
        startTime: [0, 0, 1],
        endTime: [0, 0, 1],
        positionX: 0,
        above: 1,
        alpha: 255,
        isFake: 0,
        size: 1,
        speed: 1
    }) as NoteDataKPA;

const event = (): EventDataKPA2<number> =>
    ({
        startTime: [0, 0, 1],
        endTime: [1, 0, 1],
        start: 0,
        end: 1,
        evaluator: { type: 0, easing: { type: 0, identifier: 1 } }
    }) as EventDataKPA2<number>;

beforeEach(() => {
    KPAError.flush();
});

describe("checkNoteDataShape", () => {
    it("正常音符不产生警告", () => {
        checkNoteDataShape(note(), "#0.notes[0]");

        expect(KPAError.buffer.length).toBe(0);
    });

    it("startTime 不是三元组时记一条警告", () => {
        const bad = { ...note(), startTime: "0:0:1" } as never;

        const original = console.warn;

        console.warn = () => {};

        try {
            checkNoteDataShape(bad, "#0.notes[3]");
        } finally {
            console.warn = original;
        }

        expect(KPAError.buffer.length).toBe(1);
        expect(KPAError.buffer[0]!.message).toContain("startTime");
        expect(KPAError.buffer[0]!.message).toContain("#0.notes[3]");
    });

    it("type 越界也算形状错误", () => {
        const bad = { ...note(), type: 9 } as never;

        const original = console.warn;

        console.warn = () => {};

        try {
            checkNoteDataShape(bad, "#0.notes[1]");
        } finally {
            console.warn = original;
        }

        expect(KPAError.buffer.length).toBe(1);
        expect(KPAError.buffer[0]!.message).toContain("type");
    });

    it("可选字段缺省是合法的，写错才报", () => {
        const withOptional = { ...note(), visibleTime: 3 } as never;

        checkNoteDataShape(withOptional, "#0.notes[0]");
        expect(KPAError.buffer.length).toBe(0);

        const original = console.warn;

        console.warn = () => {};

        try {
            checkNoteDataShape(
                { ...note(), visibleTime: "3" } as never,
                "#0.notes[0]"
            );
        } finally {
            console.warn = original;
        }

        expect(KPAError.buffer.length).toBe(1);
    });
});

describe("checkEventDataShape", () => {
    it("正常事件不产生警告", () => {
        checkEventDataShape(event(), "#0.moveX.events[0]");

        expect(KPAError.buffer.length).toBe(0);
    });

    it("缺 endTime 或求值器类型不对时各记一条", () => {
        const bad = {
            ...event(),
            endTime: undefined,
            evaluator: { type: "eased" }
        } as never;

        const original = console.warn;

        console.warn = () => {};

        try {
            checkEventDataShape(bad, "#0.moveX.events[2]");
        } finally {
            console.warn = original;
        }

        expect(KPAError.buffer.length).toBe(2);
        expect(KPAError.buffer.map((item) => item.message).join("\n")).toContain(
            "endTime"
        );
        expect(
            KPAError.buffer.map((item) => item.message).join("\n")
        ).toContain("evaluator.type");
    });
});
