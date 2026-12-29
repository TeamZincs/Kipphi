import type { Chart, JudgeLineGroup } from "./chart";
import { EventType, EventValueESType, EventValueType, JudgeLineDataKPA2, NoteType, type EventDataRPELike, type EventLayerDataKPA, type JudgeLineDataKPA, type JudgeLineDataRPE, type NNListDataKPA, type NoteDataRPE, type RGB, type TimeT, type ValueTypeOfEventType } from "./chartTypes";
import type { TemplateEasingLib } from "./easing";
import { EventEndNode, EventNode, EventNodeLike, EventNodeSequence, EventStartNode, Monotonicity, SpeedENS } from "./event";
import { HNList, NNList, Note, NoteNode, NNNList } from "./note";
import { type TimeCalculator } from "./bpm";
import TC from "./time";
import { NodeType } from "./util";
import Environment, { err } from "./env";
/// #declaration:global

export interface EventLayer {
    moveX?: EventNodeSequence;
    moveY?: EventNodeSequence;
    rotate?: EventNodeSequence;
    alpha?: EventNodeSequence;
}

export interface ExtendedLayer {
    scaleX?: EventNodeSequence;
    scaleY?: EventNodeSequence;
    text?: EventNodeSequence<string>;
    color?: EventNodeSequence<RGB>;
}


/**
 * 奇谱发生器使用中心来表示一个NNList的y值偏移范围，这个函数根据yOffset算出对应中心值
 * @param yOffset 
 * @returns 
 */
const getRangeMedian = (yOffset: number) => {
    const NNLIST_Y_OFFSET_HALF_SPAN = Environment.NNLIST_Y_OFFSET_HALF_SPAN
    return (Math.floor((Math.abs(yOffset) - NNLIST_Y_OFFSET_HALF_SPAN) / NNLIST_Y_OFFSET_HALF_SPAN / 2) * (NNLIST_Y_OFFSET_HALF_SPAN * 2) + NNLIST_Y_OFFSET_HALF_SPAN * 2) * Math.sign(yOffset);
}



export class JudgeLine {
    texture: string;
    group: JudgeLineGroup;
    cover: boolean;
    hnLists = new Map<string, HNList>();
    nnLists = new Map<string, NNList>();
    eventLayers: EventLayer[] = [];
    speedSequence: SpeedENS;
    extendedLayer: ExtendedLayer = {};
    // notePosition: Float64Array;
    // noteSpeeds: NoteSpeeds;
    /** 父判定线，为null表示游离 */
    father: JudgeLine | null;
    children: Set<JudgeLine> = new Set();



    zOrder: number = 0;

    /**
     * 对象自身的 Z 轴索引。
     *
     * 设置后覆盖 {@linkcode zOrder}，把判定线放到指定的层级上（可以是浮点数，
     * 比如 3.5 表示夹在两个音符层之间）。未设置时为 `undefined`，仍然按
     * `zOrder` 排序。
     */
    zIndex: number | undefined = undefined;

    /**
     * `scaleX` 事件如何影响这条线上的音符（PZP 扩展）
     *
     * - `0`：无影响
     * - `1`：缩放 —— 音符的横向位置与宽度都跟着 `scaleX` 一起放缩
     * - `2`：裁剪 —— 音符位置不动，超出线自身（放缩后）宽度的部分被裁掉
     *
     * 默认 `0`，与 Phigros 原版一致。
     */
    scaleOnNotes: 0 | 1 | 2 = 0;

    /**
     * 视频 / UI 附加到这条线上时，线自身怎么显示（PZP 扩展）
     *
     * - `0`：隐藏
     * - `1`：白色
     * - `2`：FC/AP 指示器颜色（播放器里画成默认的金黄色）
     *
     * 颜色事件会覆盖这里定义的颜色。默认 `0`。
     */
    appearanceOnAttach: 0 | 1 | 2 = 0;

    anchor: [number, number] = [0.5, 0.5];

    hasAttachUI: boolean = false;

    /**
     * 每帧渲染时所用的变换矩阵，缓存下来用于之后的UI绑定渲染
     * 
     * 已移除，谱面NPM包不需要这个，播放器侧如要使用，可以用同名接口扩展此类
     * @removed since 2.0.1
     */
    // renderMatrix: Matrix;

    /**
     * 是否随父线旋转
     */
    rotatesWithFather: boolean = false;

    id: number;
    name: string = "Untitled";
    readonly chart: Chart;
    constructor(chart: Chart) {
        this.chart = chart;
        this.texture = "line.png";
        this.cover = true;
    }
    static fromRPEJSON(chart: Chart, id: number, data: JudgeLineDataRPE, templates: TemplateEasingLib, timeCalculator: TimeCalculator) {
        const line = new JudgeLine(chart)
        line.id = id;
        line.name = data.Name;
        chart.judgeLineGroups[data.Group].add(line);
        line.cover = Boolean(data.isCover);
        line.rotatesWithFather = data.rotateWithFather ?? false;
        line.anchor = data.anchor ?? [0.5, 0.5];
        line.texture = data.Texture || "line.png";
        line.zOrder = data.zOrder ?? 0;
        line.zIndex = data.zIndex;
        line.scaleOnNotes = data.scaleOnNotes ?? 0;
        line.appearanceOnAttach = data.appearanceOnAttach ?? 0;

        // Process UI
        if (data.attachUI) {
            // Must use template string, otherwise TypeScript would not recognize it as `keyof Chart`
            // because the type is broadened to `string`
            // And you cannot assign it to a variable
            chart[`${data.attachUI}Attach` satisfies keyof Chart] = line;
            line.hasAttachUI = true;
        }

        const noteNodeTree = chart.nnnList;
        if (data.notes) {
            const holdLists = line.hnLists;
            const noteLists = line.nnLists;
            const notes = data.notes;
            notes.sort((n1: NoteDataRPE, n2: NoteDataRPE) => {
                if (TC.ne(n1.startTime, n2.startTime)) {
                    return TC.gt(n1.startTime, n2.startTime) ? 1 : -1
                }
                return TC.gt(n1.endTime, n2.endTime) ? -1 : 1 // 这里曾经排反了（
            })
            const len = notes.length;
            for (let i = 0; i < len; i++) {
                const note: Note = new Note(notes[i]);
                note.computeVisibleBeats(timeCalculator);
                const tree = line.getNNList(note.speed, note.yOffset, note.type === NoteType.hold, false)
                const cur = tree.currentPoint
                const lastHoldTime: TimeT = cur.type === NodeType.HEAD ? [-1, 0, 1] : cur.startTime
                if (TC.eq(lastHoldTime, note.startTime)) {
                    (tree.currentPoint as NoteNode).add(note)
                } else {
                    const node = new NoteNode(note.startTime)
                    node.add(note); // 这里之前没写，特此留念！
                    NoteNode.connect(tree.currentPoint, node)
                    tree.currentPoint = node;
                    noteNodeTree.addNoteNode(node);
                }
                tree.timesWithNotes++
            }
            for (const lists of [holdLists, noteLists]) {
                for (const [_, list] of lists) {
                    NoteNode.connect(list.currentPoint, list.tail)
                    list.initJump();
                    // tree.initPointers()
                }
            }
        }
        const eventLayers = data.eventLayers;
        const length = eventLayers.length;
        const createSequence = (type: EventType, events: EventDataRPELike[] | undefined, index: number) =>  {
            if (events) {
                const seqId = `#${id}.${index}.${EventType[type]}`;
                const sequence = EventNodeSequence.fromRPEJSON(type, events, chart, seqId);
                sequence.id = seqId
                chart.sequenceMap.set(sequence.id, sequence);
                return sequence;
            }
        }
        const createExtendedSequence = <T extends EventType>(type: T, events: EventDataRPELike<ValueTypeOfEventType<T>>[] | undefined) =>  {
            if (events) {
                const seqId = `#${id}.ex.${EventType[type]}`;
                const sequence = EventNodeSequence.fromRPEJSON(type, events, chart, seqId);
                sequence.id = seqId;
                chart.sequenceMap.set(sequence.id, sequence);
                return sequence;
            }
        }
        const speedSequences: SpeedENS[] = [];
        for (let index = 0; index < length; index++) {
            const layerData = eventLayers[index];
            if (!layerData) {
                continue;
            }
            const layer: EventLayer = {
                moveX: createSequence(EventType.moveX, layerData.moveXEvents, index),
                moveY: createSequence(EventType.moveY, layerData.moveYEvents, index),
                rotate: createSequence(EventType.rotate, layerData.rotateEvents, index),
                alpha: createSequence(EventType.alpha, layerData.alphaEvents, index)
            };
            // 空数组（`speedEvents: []`）和缺字段一样，代表这一层没有速度事件
            if (layerData.speedEvents && layerData.speedEvents.length > 0) {
                const seq = createSequence(EventType.speed, layerData.speedEvents, index);
                speedSequences.push(seq as SpeedENS);
            }
            line.eventLayers[index] = layer;
        }
        if (speedSequences.length > 1) {
            line.speedSequence = EventNodeSequence.mergeSequences(speedSequences) as SpeedENS;
            line.speedSequence.updateFloorPositionAfter(line.speedSequence.head.next!, timeCalculator);
        } else if (speedSequences.length === 1) {
            line.speedSequence = speedSequences[0]
            chart.registerEventNodeSequence(EventType.speed, `#${id}.speed`, speedSequences[0]);
        } else {
            const sequence = EventNodeSequence.newSeq(EventType.speed, chart.effectiveBeats) as SpeedENS;
            line.speedSequence = sequence;
            chart.registerEventNodeSequence(EventType.speed, `#${id}.speed`, sequence);
        }
        
        if (data.extended?.scaleXEvents) {
            line.extendedLayer.scaleX = createExtendedSequence(EventType.scaleX, data.extended.scaleXEvents);
        } else {
            line.extendedLayer.scaleX = chart.createEventNodeSequence(EventType.scaleX, `#${id}.ex.scaleX`);
        }
        if (data.extended?.scaleYEvents) {
            line.extendedLayer.scaleY = createExtendedSequence(EventType.scaleY, data.extended.scaleYEvents);
        } else {
            line.extendedLayer.scaleY = chart.createEventNodeSequence(EventType.scaleY, `#${id}.ex.scaleY`);
        }
        if (data.extended) {
            if (data.extended.textEvents) {
                line.extendedLayer.text = createExtendedSequence(EventType.text, data.extended.textEvents);
            }
            if (data.extended.colorEvents) {
                line.extendedLayer.color = createExtendedSequence(EventType.color, data.extended.colorEvents);
            }
        }
        // line.updateNoteSpeeds();
        // line.computeNotePositionY(timeCalculator);
        return line;
    }
    static fromKPAJSON(
        version: number,
        chart: Chart,
        id: number,
        data: JudgeLineDataKPA | JudgeLineDataKPA2,
        templates: TemplateEasingLib, 
        timeCalculator: TimeCalculator
    )
    {
        const withNewEventStructure = version >= 150;
        const independentSpeedENS = version >= 201;
        const lowerCaseNameAndTexture = version >= 201;

        const line = new JudgeLine(chart)
        line.id = id;
        line.name = lowerCaseNameAndTexture ? (data as JudgeLineDataKPA2).name : (data as JudgeLineDataKPA).Name;
        line.rotatesWithFather = data.rotatesWithFather ?? false;
        line.anchor = data.anchor ?? [0.5, 0.5];
        line.texture = (lowerCaseNameAndTexture ? (data as JudgeLineDataKPA2).texture : (data as JudgeLineDataKPA).Texture)  ?? "line.png";
        line.cover = data.cover ?? true;
        line.zOrder = data.zOrder ?? 0;
        line.zIndex = data.zIndex;
        line.scaleOnNotes = (data as JudgeLineDataKPA2).scaleOnNotes ?? 0;
        line.appearanceOnAttach = (data as JudgeLineDataKPA2).appearanceOnAttach ?? 0;



        chart.judgeLineGroups[data.group].add(line);
        const nnnList = chart.nnnList;
        for (const isHold of [false, true]) {
            const key: "hnLists" | "nnLists" = `${isHold ? "hn" : "nn"}Lists`
            const listsData: Record<string, NNListDataKPA>= data[key];
            for (const name in listsData) {
                const listData = listsData[name];
                if (withNewEventStructure) {
                        
                    const list = NNList.fromKPAJSON(isHold, chart.effectiveBeats, listData, nnnList, chart, `#${line.id}.${name}`);
                    list.parentLine = line;
                    list.id = name;
                    // isHold为真则lists为Map<string, HNList>，且list为HNList，能够匹配
                    // @ts-expect-error 这里我也不知道怎么让它知道这里是匹配的
                    line[key].set(name, list);
                } else {
                    line.getNNListFromOldKPAJSON(line[key], name, isHold, chart.effectiveBeats, listData, nnnList, timeCalculator);
                }
            }
        }
        for (const child of data.children) {
            const childLine = JudgeLine.fromKPAJSON(version, chart, child.id, child, templates, timeCalculator)
            childLine.father = line;
            line.children.add(childLine);
        }
        const unwrap = <VT extends EventValueESType>(seqId: string, predicate: (value: unknown) => boolean, typeStr: keyof typeof EventValueType, pos: string) => {
            const sequence = chart.sequenceMap.get(seqId);
            if (!sequence) {
                throw err.EVENT_NODE_SEQUENCE_NOT_FOUND(seqId, pos);
            }
            const value = sequence.head.next!.value
            if (!predicate(value)) {
                throw err.EXPECTED_TYPED_ENS(typeStr, sequence.id, value);
            }
            return sequence as unknown as EventNodeSequence<VT>;
        }
        // 解析期间速度序列会临时挂在事件层上，稍后合并到speedSequence
        type EventLayerWithSpeed = EventLayer & { speed?: EventNodeSequence };
        for (const rawLayerData of data.eventLayers) {
            const eventLayer: EventLayerWithSpeed = {};
            const eventLayerData = rawLayerData as EventLayerDataKPA;
            for (const key of Object.keys(eventLayerData) as (keyof EventLayerDataKPA)[]) {
                const seqId = eventLayerData[key];
                if (!seqId) continue;
                // use "fromRPEJSON" for they have the same logic
                eventLayer[key] = unwrap(seqId, v => typeof v === "number", "numeric", `${line.id}.eventLayers[${key}]`);
            }
            line.eventLayers.push(eventLayer);
        }
        if (independentSpeedENS) {
            const seq = unwrap(
                (data as JudgeLineDataKPA2).speedEventNodeSeq,
                v => typeof v === "number",
                "numeric",
                `${line.id}.speedEventNodeSeq`
            );
            line.speedSequence = seq as SpeedENS;
        } else {
            // 合并多个层级上的速度序列，合并完以后置空
            const oldSequences: SpeedENS[] = [];
            for (const layer of line.eventLayers) {
                const ly = layer as {speed: SpeedENS | null};
                if (ly.speed) {
                    oldSequences.push(ly.speed);
                    ly.speed = null;
                }
            }
            let seq: SpeedENS;
            if (oldSequences.length > 1) {
                
                seq = EventNodeSequence.mergeSequences(
                    oldSequences
                ) as SpeedENS;
                seq.updateFloorPositionAfter((seq as SpeedENS).head.next!, timeCalculator);
            } else if (oldSequences.length === 1) {
                chart.registerEventNodeSequence(EventType.speed, `#${line.id}.speed`, oldSequences[0]);
                seq = oldSequences[0];
                seq.updateFloorPositionAfter(seq.head.next!, timeCalculator);
            } else {
                seq = chart.createEventNodeSequence(EventType.speed, `#${line.id}.speed`) as SpeedENS;
            }
            line.speedSequence = seq as SpeedENS;
        }
        line.extendedLayer.scaleX = data.extended?.scaleXEvents
                                ? unwrap(
                                    data.extended.scaleXEvents,
                                    v => typeof v === "number",
                                    "numeric",
                                    `${line.id}.extended.scaleXEvents`
                                )
                                : chart.createEventNodeSequence(EventType.scaleX, `#${line.id}.ex.scaleX`);
        line.extendedLayer.scaleY = data.extended?.scaleYEvents
                                ? unwrap(
                                    data.extended.scaleYEvents,
                                    v => typeof v === "number",
                                    "numeric",
                                    `${line.id}.extended.scaleYEvents`
                                )
                                : chart.createEventNodeSequence(EventType.scaleY, `#${line.id}.ex.scaleY`);
        if (data.extended) {
            if (data.extended.textEvents) {
                line.extendedLayer.text = unwrap(data.extended.textEvents, v => typeof v === "string", "text", `${line.id}.extended.textEvents`);
            }
            if (data.extended.colorEvents) {
                line.extendedLayer.color = unwrap(data.extended.colorEvents, v => Array.isArray(v), "color", `${line.id}.extended.colorEvents`);
            }
        }
        
        chart.judgeLines.push(line);
        return line;
    }
    getNNListFromOldKPAJSON(lists: Map<string, NNList>, namePrefix: string, isHold: boolean, effectiveBeats: number, listData: NNListDataKPA, nnnList: NNNList, timeCalculator: TimeCalculator) {
        const speed = listData.speed;
        const constructor = isHold ? HNList : NNList;
        const createdLists = new Set<NNList>();
        const getOrCreateNNList = (median: number, name: string) => {
            if (lists.has(name)) {
                return lists.get(name);
            }
            const list: NNList = new constructor(speed, median, effectiveBeats);
            list.id = name;
            list.parentLine = this;
            lists.set(name, list);
            createdLists.add(list);
            return list;
        };
        const nns = listData.noteNodes;
        const len = nns.length;
        for (let i = 0; i < len; i++) {
            const nodeData = nns[i];
            const l = nodeData.notes.length;
            for (let j = 0; j < l; j++) {
                const noteData = nodeData.notes[j];
                const note = new Note(noteData);
                const median = getRangeMedian(note.yOffset)
                const list = getOrCreateNNList(median, namePrefix + "o" + median)!;
                const cur = list.currentPoint;
                if (!note.visibleBeats) {
                    note.computeVisibleBeats(timeCalculator)
                }
                if (!(cur.type === NodeType.HEAD) && TC.eq(noteData.startTime, cur.startTime)) {
                    cur.add(note);
                } else {
                    const node = new NoteNode(noteData.startTime);
                    node.add(note);
                    NoteNode.connect(cur, node);
                    nnnList.addNoteNode(node);
                    list.currentPoint = node;
                }
            }
        }
        for (const list of createdLists) {
            NoteNode.connect(list.currentPoint, list.tail);
            list.initJump();
        }
    }
    getLayer(index: "0" | "1" | "2" | "3" | "ex") {
        if (index === "ex") {
            return this.extendedLayer;
        } else {
            return this.eventLayers[index];
        }
    }
    /**
     * 判定线当前所在的FloorPosition
     * 
     * 可以理解为：有一个假想的充满音符的瀑布流，判定线在其中或前进或后退
     */
    currentFloorPosition: number;
    cachedFloorPositions: Float64Array;
    computeCurrentFloorPosition(beats: number, timeCalculator: TimeCalculator) {
        this.currentFloorPosition = this.speedSequence.getFloorPositionAt(beats, timeCalculator);
    }
    getRelativeFloorPositionAt(beats: number, timeCalculator: TimeCalculator) {
        return this.speedSequence.getFloorPositionAt(beats, timeCalculator) - this.currentFloorPosition;
    }
   /**
     * 通过速度序列的FloorPosition反解出一个时间范围。
     * 
     * KPA内核代码中最大的一坨史山，没有之一。
     * 
     * 谜面渲染时最耗时的函数
     * 
     * 调用此方法前需要先更新判定线当前的FP。
     * 
     * startY and endY must not be negative
     * @param beats 
     * @param timeCalculator 
     * @param startY 
     * @param endY 
     * @returns 
     */
    computeTimeRange(beats: number, timeCalculator: TimeCalculator, startY: number, endY: number): [number, number][] {
        //return [[0, Infinity]]
        //*
        const result: [number, number][] = [];
        
        // 直接使用speedSequence，不再遍历所有事件层
        if (!this.speedSequence) {
            return result;
        }
        const speedSequence = this.speedSequence;
        const lineMonotonicity = speedSequence.monotonicity ?? Monotonicity.swinging;

        const currentJudgeLineFloorPos = this.currentFloorPosition;
        
        // 获取起始节点
        let startNode: EventStartNode<number> = this.speedSequence.getNodeAt(beats);
        let range = [undefined, undefined] as unknown as [number, number];
        // 启用遮罩时，两个Y边界都是正数，直接返回空数组
        if (lineMonotonicity === Monotonicity.increasing && startY >= 0 && endY > 0) {

            return result;
        }

        
        const computeTime = (speed: number, currentPos: number, fore: number) => 
            speed * currentPos <= 0 ? fore : timeCalculator.secondsToBeats(currentPos / (speed * 120) + timeCalculator.toSeconds(fore));
        
                        
        // 遍历所有事件节点直到结尾
        while (true) {
            const thisTime = TC.toBeats(startNode.time);
            const endNode = startNode.next;
            const nextStart = endNode.next;
            if (endNode.type === NodeType.TAIL) {
                // 处理最后一个节点到无穷大的情况
                const thisPosY = startNode.floorPosition - currentJudgeLineFloorPos;
                const thisSpeed = startNode.value;
                
                
                if (range[0] === undefined) {
                    /*
                    有交集
                    ******* +INF ******

                    ------ endY -------
                    |
                    |
                    |
                    ----- thisPosY ----

                    */
                    if (thisSpeed > 0 && endY > thisPosY) {
                        range[0] = computeTime(
                            thisSpeed,
                            startY - thisPosY,
                            thisTime)
                    /*
                    有交集
                    ----- thisPosY ----
                    |
                    |
                    |
                    ------ startY -------

                    ******* -INF ******
                    */
                    } else if (thisSpeed < 0 && startY < thisPosY) {
                        range[0] = computeTime(
                            thisSpeed,
                            endY - thisPosY,
                            thisTime)
                    } else if (thisSpeed === 0 && startY <= thisPosY && thisPosY <= endY) {
                        range[0] = thisTime;
                    }
                }
                
                if (range[0] !== undefined) {
                    /*
                    ********** +INF **********

                    ---------- endY ----------

                    -------- thisPosY --------
                    */
                    if (thisSpeed > 0 && endY > thisPosY) {
                        range[1] = computeTime(
                            thisSpeed,
                            endY - thisPosY,
                            thisTime);
                        result.push(range);
                    } else if (thisSpeed < 0 && startY < thisPosY) {
                        range[1] = computeTime(
                            thisSpeed,
                            startY - thisPosY,
                            thisTime)
                        result.push(range)
                    } else if (thisSpeed === 0) {
                        range[1] = Infinity;
                        result.push(range)
                    }
                }
                break;
            }
        
            
            const nextTime = TC.toBeats(nextStart!.time);
            
            const thisPosY = startNode.floorPosition - currentJudgeLineFloorPos;
            const nextPosY = nextStart!.floorPosition - currentJudgeLineFloorPos;
            
            let thisSpeed = startNode.value;
            let nextSpeed = endNode.value;
            
            if (Math.abs(thisSpeed) < 1e-8) {
                thisSpeed = 0;
            }
            
            if (Math.abs(nextSpeed) < 1e-8) {
                nextSpeed = 0;
            }
            
            // 处理速度变号的情况
            if (thisSpeed * nextSpeed < 0) {
                // 计算速度为0的时间点
                const zeroTime = (nextTime - thisTime) * (0 - thisSpeed) / (nextSpeed - thisSpeed) + thisTime;
                const zeroPosY = speedSequence.getFloorPositionAt(zeroTime, timeCalculator) - currentJudgeLineFloorPos;
                const zeroSpeed = 0;
                
                // 处理第一段(开始到零点)
                if (range[0] === undefined) {
                    if (thisSpeed > 0 && endY >= thisPosY || thisSpeed < 0 && startY <= thisPosY) {
                        range[0] = thisTime;
                    }
                }
                
                if (range[0] !== undefined) {
                    if (thisSpeed > 0 && endY <= zeroPosY || thisSpeed < 0 && startY >= zeroPosY) {
                        range[1] = zeroTime;
                        result.push(range);
                        if (lineMonotonicity !== Monotonicity.swinging) {
                            // 单调的FloorPosition函数只能产生一个符合条件的区间，可以提前返回达到优化目的
                            return result;
                        }
                        range = [undefined, undefined] as unknown as [number, number];
                    }
                }
                
                // 处理第二段(零点到结束)
                if (range[0] === undefined) {
                    if (nextSpeed > 0 && endY >= zeroPosY || nextSpeed < 0 && startY <= zeroPosY) {
                        range[0] = zeroTime;
                    }
                }
                
                if (range[0] !== undefined) {
                    if (nextSpeed > 0 && endY <= nextPosY || nextSpeed < 0 && startY >= nextPosY) {
                        range[1] = nextTime
                        result.push(range)
                        if (lineMonotonicity !== Monotonicity.swinging) {
                            // 单调的FloorPosition函数只能产生一个符合条件的区间，可以提前返回达到优化目的
                            return result;
                        }
                        range = [undefined, undefined] as unknown as [number, number];
                    }
                }
            } else {
                // 正常情况处理
                if (range[0] === undefined) {
                    if ((thisSpeed > 0 || nextSpeed > 0) && endY >= thisPosY && startY < nextPosY) {
                        range[0] = thisSpeed !== nextSpeed ? thisTime : computeTime(
                            thisSpeed,
                            startY - thisPosY, thisTime)
                    } else if ((thisSpeed < 0 || nextSpeed < 0) && startY <= thisPosY && endY > nextPosY) {
                        range[0] = thisSpeed !== nextSpeed ? thisTime : computeTime(
                            thisSpeed,
                            endY - thisPosY, thisTime)
                    } else if (startY <= thisPosY && thisPosY <= endY) {
                        range[0] = thisTime;
                    }
                    // else if (startY <= thisPosY && thisPosY <= endY) {
                    //     range[0] = thisTime;
                    // }
                }
                
                if (range[0] !== undefined) {
                    if ((thisSpeed > 0 || nextSpeed > 0) && endY <= nextPosY) {
                        range[1] = thisSpeed !== nextSpeed ? nextTime : computeTime(
                            thisSpeed,
                            endY - thisPosY, thisTime)
                        result.push(range);
                        if (lineMonotonicity !== Monotonicity.swinging) {
                            // 单调的FloorPosition函数只能产生一个符合条件的区间，可以提前返回达到优化目的
                            return result;
                        }
                        range = [undefined, undefined] as unknown as [number, number];
                    } else if ((thisSpeed < 0 || nextSpeed < 0) && startY >= thisPosY) {
                        range[1] = thisSpeed !== nextSpeed ? nextTime : computeTime(
                            thisSpeed,
                            startY - thisPosY, thisTime)
                        result.push(range);
                        if (lineMonotonicity !== Monotonicity.swinging) {
                            // 单调的FloorPosition函数只能产生一个符合条件的区间，可以提前返回达到优化目的
                            return result;
                        }
                        range = [undefined, undefined] as unknown as [number, number];
                    }
                }
                // 我挺希望能够显式内联上面的……复用性也太低了
            }
            
            // 移动到下一个节点
            startNode = nextStart!;
        }
        
        return result;
        //*/
    }

    /**
     * 
     * @deprecated 1.7.0
     * @param beats 
     * @param usePrev 如果取到节点，将使用EndNode的值。默认为FALSE
     * @returns 
     */
    getValues(beats: number, usePrev: boolean=false): [x: number, y: number, theta: number, alpha: number] {
        return [
            this.getStackedValue("moveX", beats, usePrev),
            this.getStackedValue("moveY", beats, usePrev),
            this.getStackedValue("rotate", beats, usePrev) / 180 * Math.PI, // 转换为弧度制
            this.getStackedValue("alpha", beats, usePrev),
        ]
    }
    getStackedValue(type: keyof EventLayer, beats: number, usePrev: boolean = false) {
        const length = this.eventLayers.length;
        let current = 0;
        for (let index = 0; index < length; index++) {
            const layer = this.eventLayers[index];
            // 各层按值叠加（和 PZP 一致）：某一层没有这类事件就是贡献 0，继续看后面的层
            if (!layer || !layer[type]) {
                continue;
            }
            current += layer[type].getValueAt(beats, usePrev);
        }
        return current
    }
    getStackedValueBySeconds(type: keyof EventLayer, beats: number, seconds: number, timeCalculator: TimeCalculator, usePrev: boolean = false) {
        
        const length = this.eventLayers.length;
        let current = 0;
        for (let index = 0; index < length; index++) {
            const layer = this.eventLayers[index];
            if (!layer || !layer[type]) {
                continue;
            }
            current += layer[type].getValueAtBySecs(beats, seconds, timeCalculator, usePrev);
        }
        return current
    }
    /**
     * 获取指定时间点的FloorPosition。
     * 
     * <del>为了向后兼容，保留了多层速度事件的机制。</del>
     * 
     * 已经删除了多层速度事件
     * @param beats 
     * @param timeCalculator 
     * @returns 
     * /
    getStackedFloorPosition(beats: number, timeCalculator: TimeCalculator) {
        
        const length = this.eventLayers.length;
        let current = 0;
        for (let index = 0; index < length; index++) {
            const layer = this.eventLayers[index];
            if (!layer || !layer.speed) {
                break;
            }
            current += layer.speed.getFloorPositionAt(beats, timeCalculator);
        }
        return current;
    }//*/
    /**
     * 获取对应速度和类型的Note树,没有则创建
     */
    getNNList(speed: number, yOffset: number, isHold: boolean, initsJump: boolean) {
        const lists = isHold ? this.hnLists : this.nnLists;
        const medianYOffset = getRangeMedian(yOffset);
        for (const [_, list] of lists) {
            if (list.speed === speed && list.medianYOffset === medianYOffset) {
                return list;
            }
        }
        const list = isHold ? new HNList(speed, medianYOffset, this.chart.effectiveBeats) : new NNList(speed, medianYOffset, this.chart.effectiveBeats)
        list.parentLine = this;
        NoteNode.connect(list.head, list.tail)
        if (initsJump) list.initJump();
        const id = (isHold ? "$" : "#") + speed + "o" + medianYOffset;
        lists.set(id, list);
        list.id = id;
        return list;
    }
    getNode(note: Note, initsJump: boolean) {
        const speed = note.speed;
        const yOffset = note.yOffset;
        const isHold = note.type === NoteType.hold;
        const tree = this.getNNList(speed, yOffset, isHold, initsJump);
        return tree.getNodeOf(note.startTime);
    }
    /**
     * 
     * @param eventNodeSequences To Collect the sequences used in this line
     * @returns 
     */
    dumpKPA(eventNodeSequences: Set<EventNodeSequence<any>>, judgeLineGroups: JudgeLineGroup[]): JudgeLineDataKPA2 {
        const children: JudgeLineDataKPA2[] = [];
        for (const line of this.children) {
            children.push(line.dumpKPA(eventNodeSequences, judgeLineGroups))
        }
        const eventLayers: EventLayerDataKPA[] = [];
        for (let i = 0; i < this.eventLayers.length; i++) {
            const layer = this.eventLayers[i];
            if (!layer) continue;
            const layerData: Partial<Record<keyof EventLayer, string>> = {};
            for (const type of Object.keys(layer) as (keyof EventLayer)[]) {
                const sequence = layer[type];
                if (!sequence) continue;
                eventNodeSequences.add(sequence);
                layerData[type] = sequence.id;
            }
            eventLayers.push(layerData as EventLayerDataKPA);
        }
        const hnListsData: { [id: string]: NNListDataKPA } = {};
        const nnListsData: { [id: string]: NNListDataKPA } = {};
        for (const [id, list] of this.hnLists) {
            hnListsData[id] = list.dumpKPA();
        }
        for (const [id, list] of this.nnLists) {
            nnListsData[id] = list.dumpKPA();
        }
        const extended = {
            scaleXEvents: this.extendedLayer.scaleX?.id,
            scaleYEvents: this.extendedLayer.scaleY?.id,
            textEvents: this.extendedLayer.text?.id,
            colorEvents: this.extendedLayer.color?.id,
        };
        if (this.extendedLayer.scaleX) {
            eventNodeSequences.add(this.extendedLayer.scaleX)
        }
        if (this.extendedLayer.scaleY) {
            eventNodeSequences.add(this.extendedLayer.scaleY)
        }
        
        if (this.extendedLayer.color) {
            eventNodeSequences.add(this.extendedLayer.color);
        }
        if (this.extendedLayer.text) {
            eventNodeSequences.add(this.extendedLayer.text);
        }
        eventNodeSequences.add(this.speedSequence); // 忘了这个，特此留念（
        return {
            group: judgeLineGroups.indexOf(this.group),
            id: this.id,
            name: this.name,
            texture: this.texture,
            anchor: this.anchor,
            rotatesWithFather: this.rotatesWithFather,
            children: children,
            eventLayers: eventLayers,
            speedEventNodeSeq: this.speedSequence?.id,
            hnLists: hnListsData,
            nnLists: nnListsData,
            cover: this.cover,
            extended: extended,
            zOrder: this.zOrder === 0 ? undefined : this.zOrder,
            zIndex: this.zIndex,
            scaleOnNotes: this.scaleOnNotes === 0 ? undefined : this.scaleOnNotes,
            appearanceOnAttach: this.appearanceOnAttach === 0 ? undefined : this.appearanceOnAttach

        }
    }

    updateEffectiveBeats(EB: number) {
        for (let i = 0; i < this.eventLayers.length; i++) {
            const layer = this.eventLayers[i];
            for (const type in layer) {
                const sequence = layer[type as keyof EventLayer];
                // 某个事件类型可以没有序列（层里只写了部分事件），跳过即可
                if (!sequence) continue;
                sequence.effectiveBeats = EB;
            }
        }
        for (const lists of [this.nnLists, this.hnLists]) {
            for (const [_, list] of lists) {
                list.effectiveBeats = EB;
            }
        }
    }
    static checkinterdependency(judgeLine: JudgeLine, toBeFather: JudgeLine | null) { 
        const descendantsAndSelf = new Set<JudgeLine>();
        const add = (line: JudgeLine) => {
            descendantsAndSelf.add(line);
            for (const child of line.children) {
                add(child);
            }
        }
        add(judgeLine);
        return !!toBeFather && descendantsAndSelf.has(toBeFather);
    }
}
/// #enddeclaration
