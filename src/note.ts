/**
 * @author Zes M Young
 */
import type { Chart } from "./chart";
import { NoteType, type NNListDataKPA, type NoteDataKPA, type NoteDataRPE, type NoteNodeDataKPA, type TimeT } from "./chartTypes";
import type { JudgeLine } from "./judgeline";
import { JumpArray } from "./jumparray";
import { type TimeCalculator } from "./bpm";
import TC from "./time";
import { hex2rgb, NodeType, rgb2hex } from "./util";
import Environment from "./env";
import { checkNoteDataShape } from "./dataCheck";
import { NoteMacro } from "./macro";

/// #declaration:global


export type HEX = number;





export const notePropTypes = {
    above: "boolean",
    alpha: "int[0,255]",
    endTime: ["number", "number", "number"],
    isFake: "boolean",
    positionX: "number",
    size: "number(0,+)",
    speed: "number",
    startTime: ["number", "number", "number"],
    type: "int[1,4]",
    visibleTime: "number(0,+)",
    visibleBeats: "number(0,+)",
    yOffset: "number",
    tint: ["int[0,255]", "int[0,255]", "int[0,255]"],
    tintHitEffects: ["int[0,255]", "int[0,255]", "int[0,255]"],
    judgeSize: "number(0,+)",
    zIndex: "number",
    zIndexHitEffects: "number"
}

/**
 * 音符
 * Basic element in music game.
 * Has 4 types: tap, drag, flick and hold.
 * Only hold has endTime; others' endTime is equal to startTime.
 * For this reason, holds are store in a special list (HNList),
 * which is sorted by both startTime and endTime,
 * so that they are accessed correctly and rapidly in the renderer.
 * Note that Hold and HoldNode are not individually-declared classes.
 * Hold is a note with type being NoteType.hold,
 * while HoldNode is a node that contains holds.
 */
export class Note {
    above: boolean;
    alpha: number;
    endTime: [number, number, number]
    isFake: boolean;
    /** x coordinate in the judge line */
    positionX: number;
    size: number;
    speed: number;
    startTime: [number, number, number];
    type: NoteType;
    /** @deprecated */
    visibleTime: number;
    visibleBeats: number;
    yOffset: number;

    parentNode: NoteNode;
    /** 未设置时为undefined */
    tint: HEX | undefined;
    tintHitEffects: HEX | undefined;
    judgeSize: number;
    /** 对象自身的 Z 轴索引，未设置时跟着播放器的音符分层走 */
    zIndex: number | undefined;
    /** 打击特效的 Z 轴索引，未设置时按默认值 7 处理 */
    zIndexHitEffects: number | undefined;

    linkedMacros: Set<NoteMacro>;
    macro: NoteMacro;

    // readonly chart: Chart;
    // readonly judgeLine: JudgeLine
    // posPrevious?: Note;
    // posNext?: Note;
    // posPreviousSibling?: Note;
    // posNextSibling: Note;
    constructor(data: NoteDataRPE | NoteDataKPA) {
        this.above = data.above === 1;
        this.alpha = data.alpha ?? 255;
        this.endTime = data.type === NoteType.hold ? TC.validateIp(data.endTime) : TC.validateIp([...data.startTime]);
        this.isFake = Boolean(data.isFake);
        this.positionX = data.positionX;
        this.size = data.size ?? 1.0;
        this.speed = data.speed ?? 1.0;
        this.startTime = TC.validateIp(data.startTime);
        this.type = data.type;
        this.visibleTime = data.visibleTime ?? 99999.0;
        // @ts-expect-error 若data是RPE数据，则为undefined，无影响。
        this.yOffset = data.absoluteYOffset ?? data.yOffset * this.speed;
        // @ts-expect-error 若data是RPE数据，则为undefined，无影响。
        // 当然也有可能是KPA数据但是就是没有给
        this.visibleBeats = data.visibleBeats;

        const color = data.tint ?? (data as NoteDataRPE).color;

        this.tint = color ? rgb2hex(color) : undefined;
        this.tintHitEffects = data.tintHitEffects ? rgb2hex(data.tintHitEffects) : undefined;
        // @ts-expect-error KPA用judgeSize，RPE用judgeArea，PZP用judgeSize
        this.judgeSize = data.judgeSize ?? data.judgeArea ?? this.size;
        this.zIndex = data.zIndex;
        this.zIndexHitEffects = data.zIndexHitEffects;
    }
    static fromKPAJSON(data: NoteDataKPA, chart: Chart, pos: string) {
        const note = new Note(data);
        const timeCalculator = chart.timeCalculator;
        if (!note.visibleBeats) {
            note.computeVisibleBeats(timeCalculator);
        }
        if (data.macro) {
            chart.bindNoteMacro(note, data.macro, pos);
        }
        return note;
    }
    computeVisibleBeats(timeCalculator: TimeCalculator) {
        if (this.visibleTime === undefined || this.visibleTime === null || this.visibleTime >= 90000) {
            this.visibleBeats = Infinity;
            return;
        }
        const hitBeats = TC.toBeats(this.startTime);
        const hitSeconds = timeCalculator.toSeconds(hitBeats);
        const visabilityChangeSeconds = hitSeconds - this.visibleTime;
        const visabilityChangeBeats = timeCalculator.secondsToBeats(visabilityChangeSeconds);
        this.visibleBeats = hitBeats - visabilityChangeBeats;
    }
    /**
     * 
     * @param offset 
     * @returns 
     */
    clone(offset: TimeT) {
        const data = this.dumpKPA();
        data.startTime = TC.add(data.startTime, offset);
        data.endTime = TC.add(data.endTime, offset); // 踩坑
        return new Note(data);
    }
    dumpRPE(timeCalculator: TimeCalculator): NoteDataRPE {
        let visibleTime: number;
        if (this.visibleBeats !== Infinity) {
            const beats = TC.toBeats(this.startTime);
            visibleTime = timeCalculator.segmentToSeconds(beats - this.visibleBeats, beats);
        } else {
            visibleTime = 99999.0
        }
        return {
            above: this.above ? 1 : 0,
            alpha: this.alpha,
            endTime: this.endTime,
            isFake: this.isFake ? 1 : 0,
            positionX: this.positionX,
            size: this.size,
            startTime: this.startTime,
            type: this.type,
            visibleTime: visibleTime,
            yOffset: this.speed === 0 ? 0 : this.yOffset / this.speed,
            speed: this.speed,
            tint: this.tint !== undefined && this.tint !== 0xffffff ? hex2rgb(this.tint) : undefined,
            tintHitEffects: this.tintHitEffects !== undefined && this.tintHitEffects !== 0xffffff ? hex2rgb(this.tintHitEffects) : undefined,
            judgeArea: this.judgeSize,
            zIndex: this.zIndex,
            zIndexHitEffects: this.zIndexHitEffects
        }
    }
    dumpKPA(): NoteDataKPA {
        return {
            above: this.above ? 1 : 0,
            alpha: this.alpha,
            endTime: this.endTime,
            isFake: this.isFake ? 1 : 0,
            positionX: this.positionX,
            size: this.size,
            startTime: this.startTime,
            type: this.type,
            visibleBeats: this.visibleBeats === Infinity ? undefined : this.visibleBeats, // 无穷不要保存，节约空间
            yOffset: this.speed === 0 ? 0 : this.yOffset / this.speed,
            /** 新KPAJSON认为YOffset就应该是个绝对的值，不受速度影响 */
            /** 但是有历史包袱，所以加字段 */
            absoluteYOffset: this.yOffset,
            speed: this.speed,
            tint: this.tint !== undefined && this.tint !== 0xffffff ? hex2rgb(this.tint) : undefined,
            tintHitEffects: this.tintHitEffects !== undefined && this.tintHitEffects !== 0xffffff ? hex2rgb(this.tintHitEffects) : undefined,
            judgeSize: this.judgeSize && this.judgeSize !== 1.0 ? this.judgeSize : undefined,
            zIndex: this.zIndex,
            zIndexHitEffects: this.zIndexHitEffects,
            macro: this.macro?.dumpForNote(this)
        }
    }
}




export type NNOrHead = NoteNode | NoteNodeLike<NodeType.HEAD>
export type NNOrTail = NoteNode | NoteNodeLike<NodeType.TAIL>
export type AnyNN = NoteNode | NoteNodeLike<NodeType.HEAD> | NoteNodeLike<NodeType.TAIL>

export class NoteNodeLike<T extends NodeType> {
    type: T;
    next: NNOrTail;
    _previous: WeakRef<NNOrHead> | null = null;
    parentSeq: NNList;
    get previous() {
        if (!this._previous) return null;
        return this._previous.deref()
    }
    set previous(val) {
        if (!val) {
            this._previous = null;
            return;
        }
        this._previous = new WeakRef(val)
    }
    constructor(type: T) {
        this.type = type;
    }
}

export class NoteNode extends NoteNodeLike<NodeType.MIDDLE> {
    totalNode: NNNode;
    readonly startTime: TimeT
    /**
     * The notes it contains.
     * If they are holds, they are ordered by their endTime, from late to early.
     */
    readonly notes: Note[];
    override parentSeq: NNList
    chart: Chart;
    private static count = 0;
    id: number;
    constructor(time: TimeT) {
        super(NodeType.MIDDLE);
        this.startTime = TC.validateIp([...time]);
        this.notes = [];
        this.id = NoteNode.count++;
    }
    static fromKPAJSON(data: NoteNodeDataKPA, chart: Chart, pos: string) {
        const node = new NoteNode(data.startTime);
        for (let index = 0; index < data.notes.length; index++) {
            const noteData = data.notes[index]!;

            // 形状检查放在**构造之前**：坏字段只是记一条警告，不拦着加载
            checkNoteDataShape(noteData, `${pos}.notes[${index}]`);

            const note = Note.fromKPAJSON(noteData, chart, pos);
            node.add(note);
        }
        return node
    }
    get isHold() {
        return this.parentSeq instanceof HNList
    }
    get endTime(): TimeT {
        if (this.notes.length === 0) {
            return this.startTime; // 改了半天这个逻辑本来就是对的()
        }
        return (this.notes.length === 0 || this.notes[0].type !== NoteType.hold) ? this.startTime : this.notes[0].endTime
    }
    add(note: Note) {
        if (!TC.eq(note.startTime, this.startTime)) {
            console.warn(`Note startTime (${TC.toBeats(note.startTime)} beats) does not match NoteNode startTime (${TC.toBeats(this.startTime)} beats), added anyway`);
        }
        this.notes.push(note);
        note.parentNode = this
        this.sort(this.notes.length - 1);
    }
    sort(note: Note): void;
    /**
     * 其他部分均已有序，通过冒泡排序把发生变更的NoteNode移动到正确的位置 
     * @param index 待排序的Note的索引
     */
    sort(index: number): void;
    sort(index: number | Note) {
        if (typeof index !== "number") {
            index = this.notes.indexOf(index);
            if (index === -1) {
                return;
            }
        }
        if (!this.isHold) {
            return;
        }
        const {notes} = this;
        const note = notes[index];
        for (let i = index; i > 0; i--) {
            const prev = notes[i - 1];
            if (TC.lt(prev.endTime, note.endTime)) {
                // swap
                notes[i] = prev;
                notes[i - 1] = note;
            } else {
                break;
            }
        }
        for (let i = index; i < notes.length - 1; i++) {
            const next = notes[i + 1];
            if (TC.gt(next.endTime, note.endTime)) {
                // swap
                notes[i] = next;
                notes[i + 1] = note;
            } else {
                break;
            }
        }
    }
    remove(note: Note) {
        const index = this.notes.indexOf(note);
        if (index === -1) {
            console.warn(`Note not found in NoteNode at ${TC.toBeats(this.startTime)} beats, nothing to remove`);
            return;
        }
        this.notes.splice(index, 1)
        // 置null表示已脱离节点，运行时有 `if (note.parentNode)` 之类的守卫
        note.parentNode = null as unknown as NoteNode;
    }
    accepts(note: Note) {
        if (this.isHold !== (note.type === NoteType.hold)) {
            return false;
        }
        if (!TC.eq(note.startTime, this.startTime)) {
            return false;
        }
        const parentSeq = this.parentSeq;
        if (parentSeq) {
            return Math.abs(parentSeq.medianYOffset - note.yOffset) <= Environment.NNLIST_Y_OFFSET_HALF_SPAN
                && parentSeq.speed === note.speed;
        } else {
            return true;
        }
    }
    static disconnect(note1: NNOrHead | null | undefined, note2: NNOrTail | null | undefined) {
        if (note1) {
            note1.next = null as unknown as NNOrTail;
        }
        if (note2) {
            note2.previous = null;
        }

    }
    static connect(note1: NNOrHead | null, note2: NNOrTail) {
        if (note1) {
            note1.next = note2;
        }
        if (note2) {
            note2.previous = note1;
        }
        if (note1 && note2) {
            note2.parentSeq = note1.parentSeq
        }
    }
    static insert(note1: NNOrHead, inserted: NoteNode, note2: NNOrTail) {
        this.connect(note1, inserted);
        this.connect(inserted, note2);
    }
    dump(): NoteNodeDataKPA {
        return {
            notes: this.notes.map(note => note.dumpKPA()),
            startTime: this.startTime
        }
    }
}

export class NNList {
    /** 格式为#xxoxx或$xxoxx，亦可自命名 */
    id: string;
    head: NoteNodeLike<NodeType.HEAD>;
    tail: NoteNodeLike<NodeType.TAIL>;
    currentPoint: NNOrHead;
    /** 定位上个Note头已过，本身未到的Note */
    jump: JumpArray<AnyNN>;
    timesWithNotes: number;
    timeRanges: [number, number][];
    effectiveBeats: number;

    parentLine: JudgeLine;
    constructor(
        public speed: number,
        public medianYOffset: number = 0,
        
        
        effectiveBeats?: number
    ) {
        this.head = new NoteNodeLike(NodeType.HEAD);
        this.head.parentSeq = this;
        this.currentPoint = this.head;
        this.tail = new NoteNodeLike(NodeType.TAIL);
        this.tail.parentSeq = this;
        this.timesWithNotes = 0;
        this.effectiveBeats = effectiveBeats ?? 0;
    }
    /** 此方法永远用于最新KPAJSON */
    static fromKPAJSON<T extends boolean>(isHold: T, effectiveBeats: number, data: NNListDataKPA, nnnList: NNNList, chart: Chart, pos: string): T extends true ? HNList : NNList {
        const list: T extends true ? HNList : NNList = isHold ? new HNList(data.speed, data.medianYOffset, effectiveBeats) : new NNList(data.speed, data.medianYOffset, effectiveBeats) as any;
        const nnlength = data.noteNodes.length
        let cur: NNOrHead = list.head;
        for (let i = 0; i < nnlength; i++) {
            const nnData = data.noteNodes[i];
            const nn = NoteNode.fromKPAJSON(nnData, chart, `${pos}[${i}]`);
            NoteNode.connect(cur, nn);
            cur = nn;
            nnnList.addNoteNode(nn);
        }
        NoteNode.connect(cur, list.tail);
        list.initJump();
        return list
    }
    initJump() {
        const originalListLength = this.timesWithNotes;
        if (!this.effectiveBeats) {
            const prev = this.tail.previous
            if (!prev || prev.type === NodeType.HEAD) {
                return;
            }
            this.effectiveBeats = TC.toBeats((prev as NoteNode).endTime)
        }
        const effectiveBeats: number = this.effectiveBeats;
        this.jump = new JumpArray<AnyNN>(
            this.head,
            this.tail,
            originalListLength,
            effectiveBeats,
            (node: AnyNN) => {
                if (node.type === NodeType.TAIL) {
                    return [null, null]
                }
                const nextNode = node.next;
                const startTime = (node.type === NodeType.HEAD) ? 0 : TC.toBeats(node.startTime)
                return [startTime, nextNode]
            },
            (node: AnyNN, beats: number) => {
                // 跳数组只会在MIDDLE节点之间回调，HEAD/TAIL不会进来
                const note = node as NoteNode;
                return TC.toBeats(note.startTime) >= beats ? false : <NoteNode>note.next; // getNodeAt有guard
            })
    }
    /**
     * 
     * @param beats 目标位置
     * @param beforeEnd 指定选取该时刻之前还是之后第一个Node，对于非Hold无影响
     * @param pointer 指针，实现查询位置缓存
     * @returns 
     */
    getNodeAt(beats: number, beforeEnd=false): NNOrTail {
        return this.jump.getNodeAt(beats) as NNOrTail;
    }
    /**
     * Get or create a node of given time
     * @param time 
     * @returns 
     */
    getNodeOf(time: TimeT): NoteNode {
        let node = this.getNodeAt(TC.toBeats(time), false)
                    .previous!;


        let isEqual = node.type !== NodeType.HEAD && TC.eq((node as NoteNode).startTime, time)
        if (node.next.type !== NodeType.TAIL && TC.eq((node.next as NoteNode).startTime, time)) {
            isEqual = true;
            node = node.next;
        }

        if (!isEqual) {
            const newNode = new NoteNode(time);
            const next = node.next
            NoteNode.insert(node, newNode, next);
            this.jump.updateRange(node, next);

            if (this.parentLine?.chart) {
                this.parentLine.chart.nnnList.getNode(time).add(newNode)
            }

            return newNode
        } else {
            return node as NoteNode;
        }
    }
    dumpKPA(): NNListDataKPA {
        const nodes: NoteNodeDataKPA[] = []
        let node: NNOrTail = this.head.next
        while (node.type !== NodeType.TAIL) {
            nodes.push(node.dump())
            node = node.next
        }
        return {
            speed: this.speed,
            medianYOffset: this.medianYOffset,
            noteNodes: nodes
        }
    }
    
    getNodesFromOneAndRangeRight(node: NoteNode, rangeRight: TimeT) {
        const arr: NoteNode[] = []
        for (; !TC.gt(node.startTime, rangeRight); ) {
            arr.push(node);
            const next = node.next;
            if (next.type === NodeType.TAIL) {
                break;
            }
            node = next;
        }
        return arr;
    }
    getNodesAfterOne(node: NoteNode) {
        const arr: NoteNode[] = []
        while (true) {
            const next = node.next;
            if (next.type === NodeType.TAIL) {
                break;
            }
            node = next;
            arr.push(node);
        }
        return arr;
    }
    
    clearEmptyNodes(updatesJump: boolean = true) {
        let node = this.head.next!;
        let lastNonEmptyNode: NNOrHead | null = null;
        while (node.type !== NodeType.TAIL) {
            if (node.notes.length === 0) {
                const next = node.next;
                NoteNode.disconnect(node.previous, node);
                node = next;
            } else {
                if (lastNonEmptyNode !== node.previous) {
                    NoteNode.disconnect(node.previous, node);
                    NoteNode.connect(lastNonEmptyNode, node);
                }
                lastNonEmptyNode = node;
                node = node.next;
            }
        }
        if (updatesJump) {
            this.jump.updateRange(this.head, this.tail);
            if (this instanceof HNList) {
                this.holdTailJump.updateRange(this.head, this.tail);
            }
        }
    }
}


/**
 * HoldNode的链表
 * HN is the abbreviation of HoldNode, which is not individually declared.
 * A NN that contains holds (a type of note) is a HN.
 */
export class HNList extends NNList {
    /**
     * 最早的还未结束Hold
     */
    holdTailJump: JumpArray<AnyNN>;
    constructor(speed: number, medianYOffset: number, effectiveBeats?: number) {
        super(speed, medianYOffset, effectiveBeats)
    }
    override initJump(): void {
        super.initJump()
        const originalListLength = this.timesWithNotes;
        const effectiveBeats: number = this.effectiveBeats;
        
        this.holdTailJump = new JumpArray<AnyNN>(
            this.head,
            this.tail,
            originalListLength,
            effectiveBeats,
            (node) => {
                if (node.type === NodeType.TAIL) {
                    return [null, null]
                }
                const nextNode = node.next;
                const endTime = node.type === NodeType.HEAD ? 0 : TC.toBeats(node.endTime)
                return [endTime, nextNode]
            },
            (node: AnyNN, beats: number) => {
                // 跳数组只会在MIDDLE节点之间回调，HEAD/TAIL不会进来
                const note = node as NoteNode;
                return TC.toBeats(note.endTime) >= beats ? false : <NoteNode>note.next; // getNodeAt有guard
            }
        )
    }
    
    override getNodeAt(beats: number, beforeEnd=false): NNOrTail {
        return beforeEnd ? this.holdTailJump.getNodeAt(beats) as NNOrTail : this.jump.getNodeAt(beats) as NNOrTail;
    }
    // unused
    insertNoteJumpUpdater(note: NoteNode): () => void {
        const {previous, next} = note
        return () => {
            if (!previous || !next) return;
            this.jump.updateRange(previous, next)
            this.holdTailJump.updateRange(previous, next)
        }
    }
}

export type NNNOrHead = NNNode | NNNodeLike<NodeType.HEAD>;
export type NNNOrTail = NNNode | NNNodeLike<NodeType.TAIL>;
type AnyNNN = NNNode | NNNodeLike<NodeType.HEAD> | NNNodeLike<NodeType.TAIL>;

export class NNNodeLike<T extends NodeType> {
    previous: NNNOrHead;
    next: NNNOrTail;
    startTime: TimeT;
    constructor(public type: T) {
        if (type === NodeType.HEAD) {
            this.startTime = [0, 0, 1];
        } else if (type === NodeType.TAIL) {
            this.startTime = [Infinity, 0, 1];
        }
    }
}

export class NNNode extends NNNodeLike<NodeType.MIDDLE> {
    readonly noteNodes: NoteNode[];
    readonly holdNodes: NoteNode[];
    override readonly startTime: TimeT;
    noteOfType: [number, number, number, number]
    constructor(time: TimeT) {
        super(NodeType.MIDDLE);
        this.noteNodes = []
        this.holdNodes = [];
        this.startTime = TC.validateIp([...time])
    }
    get endTime() {
        let latest: TimeT = this.startTime;
        for (let index = 0; index < this.holdNodes.length; index++) {
            const element = this.holdNodes[index];
            if (TC.gt(element.endTime, latest)) {
                latest = element.endTime
            }
        }
        return latest
    }
    add(node: NoteNode) {
        if (node.isHold) {
            this.holdNodes.push(node)
        } else {
            
            this.noteNodes.push(node)
        }
        node.totalNode = this;
    }
    
    static connect(note1: NNNOrHead, note2: NNNOrTail) {
        if (note1) {
            note1.next = note2;
        }
        if (note2) {
            note2.previous = note1;
        }
    }
    static insert(note1: NNNOrHead, inserted: NNNode, note2: NNNOrTail) {
        this.connect(note1, inserted);
        this.connect(inserted, note2);
    }
}


/**
 * 二级音符节点链表
 * contains NNNs
 * NNN is the abbreviation of NoteNodeNode, which store note (an element in music game) nodes with same startTime
 * NN is the abbreviation of NoteNode, which stores the notes with the same startTime.
 */
export class NNNList {
    jump: JumpArray<AnyNNN>
    parentChart: Chart;
    head: NNNodeLike<NodeType.HEAD>;
    tail: NNNodeLike<NodeType.TAIL>;
    

    effectiveBeats: number;
    timesWithNotes: number;
    constructor(effectiveBeats: number) {
        this.effectiveBeats = effectiveBeats;
        this.head = new NNNodeLike(NodeType.HEAD);
        this.tail = new NNNodeLike(NodeType.TAIL);
        NNNode.connect(this.head, this.tail)
        this.initJump()
    }
    initJump() {
        const originalListLength = this.timesWithNotes || 512;
        const effectiveBeats: number = this.effectiveBeats;
        this.jump = new JumpArray<AnyNNN>(
            this.head,
            this.tail,
            originalListLength,
            effectiveBeats,
            (node: NNNOrHead | NNNodeLike<NodeType.TAIL>) => {
                if (node.type === NodeType.TAIL) {
                    return [null, null]
                }
                const nextNode = node.next;
                const startTime = node.type === NodeType.HEAD ? 0 : TC.toBeats((node as NNNode).startTime)
                return [startTime, nextNode]
            },
            (node: AnyNNN, beats: number) => {
                // 跳数组只会在MIDDLE节点之间回调，HEAD/TAIL不会进来
                const note = node as NNNode;
                return TC.toBeats(note.startTime) >= beats ? false : <NNNode>note.next; // getNodeAt有guard
            })
    }
    getNodeAt(beats: number, beforeEnd=false): NNNode | NNNodeLike<NodeType.TAIL> {
        return this.jump.getNodeAt(beats) as NNNode | NNNodeLike<NodeType.TAIL>;
    }
    getNode(time: TimeT): NNNode {
        const node = this.getNodeAt(TC.toBeats(time), false).previous;
        if (node.type === NodeType.HEAD || TC.ne((node as NNNode).startTime, time)) {
            const newNode = new NNNode(time);
            const next = node.next
            NNNode.insert(node, newNode, next);
            this.jump.updateRange(node, next)
            return newNode
        } else {
            return node as NNNode;
        }
    }
    addNoteNode(noteNode: NoteNode): void {
        this.getNode(noteNode.startTime).add(noteNode);
    }
}

/// #enddeclaration
