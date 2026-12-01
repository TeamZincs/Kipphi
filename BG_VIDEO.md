# 背景视频：`BgVideo` 结构变更说明

> 给编辑器（KPA）侧的对接说明。3.0.0 起 `chart.video.name`（视频序列）**已删除**，
> 换成 `chart.videos: BgVideo[]`（列表）。

## 1. 为什么要改

旧模型把视频当成「阶梯序列」：每个视频持续到**下一个视频开始**为止。这和 Phira / PZP
的真实实现都不同：

- Phira（`prpr/src/core/video.rs`）：`self.extra.videos` 是个 `Vec`，每帧遍历**全部**条目，
  `render` 的门槛是 `0 <= t - start_time < duration`（**媒体自身时长**）。
- PZP（`src/lib/player/objects/Video.ts`）：
  `endTimeSec = startTimeSec + video.getDuration()`，
  `_shouldPlay = timeSec >= startTimeSec && timeSec < endTimeSec`。

两个参考实现一致：**每个视频从自己的 `time` 开始，播到媒体时长结束；时间窗可以重叠，
多个视频可以同时播放**。旧模型会提前掐断前一个视频，并且同一时刻只能有一个。

## 2. 新结构

```ts
class BgVideo {
    id: string;                                // 稳定标识符
    path: string;                              // 视频路径（非空）
    time: TimeT;                               // 起始时间
    scale: VideoScale;                         // cropCenter / inside / fit
    zIndex: number | null;                     // PZP 扩展，null = 背景视频层(1)
    attach: VideoAttachData | null;            // PZP 扩展，null = 整屏铺
    alpha: EventNodeSequence<number> | null;   // 视频局部时间，null = 恒 1
    dim: EventNodeSequence<number> | null;     // 视频局部时间，null = 恒 0

    get startBeats(): number;
    toLocalBeats(beats: number): number;
    evalAlpha(beats: number): number;          // 传谱面拍数，内部减起点
    evalDim(beats: number): number;
    startedAt(beats: number): boolean;         // 只判断起点
    clone(): BgVideo;
    dumpKPA(): BgVideoDataKPA2;
    static fromKPA2JSON(data, chart?, pos?): BgVideo | null;
    static sort(videos: BgVideo[]): BgVideo[];
}
```

`chart.videos: BgVideo[]`（**不保证有序**，`BgVideo.sort()` 可按起点稳定排序）。

**时长不在数据里**：结束时刻 = 起点 + 媒体时长，由播放器从视频源取
（`VideoRenderingSource.duration`）。数据层无法判断两个视频是否重叠。

**alpha / dim 是视频局部时间**（0 = 该视频的 `time`），和着色器那边一致。
序列本体住在根部 `eventNodeSequences`，ID 为 `#video.<id>.alpha` / `#video.<id>.dim`。

## 3. KPA JSON 形状

`ChartDataKPA2` 里 `video` 字段被 `videos` 取代（旧 `video` 仍然可读，见第 5 节）：

```json
{
  "videos": [
    {
      "id": "bga_mp4#0",
      "path": "bga.mp4",
      "time": [0, 0, 1],
      "scale": 0,
      "alpha": "#video.bga_mp4#0.alpha",
      "dim": "#video.bga_mp4#0.dim",
      "zIndex": 1.5,
      "attach": { "line": 2, "positionXFactor": 1, "scaleXMode": 2 }
    }
  ],
  "eventNodeSequences": [ { "id": "#video.bga_mp4#0.alpha", "type": 15, "events": [] } ]
}
```

- `id` / `path` / `time` 必填；`scale` 缺省 0；`alpha`/`dim` 缺省表示常量 1 / 0；
- `zIndex` 缺省 = 1（背景视频层）；`attach` 缺省 = 整屏铺；
- `id` 缺失时会按路径自动生成，**往返后保持稳定**（编辑器应保留已有 id）。

## 4. 可用的操作（`Op.*`）

| 操作 | 用途 | 备注 |
|---|---|---|
| `BgVideoAddOperation(chart, init, index?)` | 新增视频 | `index` 缺省追加到末尾；`path` 不能为空（构造即抛错） |
| `BgVideoRemoveOperation(chart, video)` | 删除视频 | 撤销会回到原位置 |
| `BgVideoTimeChangeOperation(chart, video, time)` | 改起始时间 | 会重算变量序列长度 |
| `BgVideoPathChangeOperation(video, path)` | 改路径 | 空串抛错 |
| `BgVideoScaleChangeOperation(video, scale)` | 改缩放模式 | |
| `BgVideoZIndexChangeOperation(video, zIndex)` | 改 Z 轴索引 | `null` = 背景视频层 |
| `BgVideoAttachChangeOperation(video, attach)` | 改附加参数 | `null` = 整屏铺 |
| `BgVideoVarChangeOperation(chart, video, "alpha"\|"dim", seq\|null)` | 换 alpha/dim 序列 | 会重新登记序列 ID |

所有操作都支持 `do` / `undo` / `redo`，并带 `updatesEditor = true`。
`path` 的改变可以通过 `onOperation(BgVideoPathChangeOperation, …)` 监听后重新装载媒体。

## 5. 旧数据迁移

- 旧 `video.name.events[]`（阶梯序列）读入时按「每条从自己的 time 开始」转成 `videos[]`；
- 旧 `video.name.events[]` 里**空 path 的条目会被丢弃并告警**（`VIDEO_PATH_EMPTY`，
  错误码 `KP1020`）——旧格式用它表达「该时刻起没有视频」，新模型没有这个语义；
- 更旧的 `video.alpha` / `video.dim`（谱面级整条序列）仍会按每个视频的起点切片成局部序列；
- 导出时只写新字段，`video` 不再出现。

## 6. 播放器契约

1. 遍历 `chart.videos`，对每条判断 `beats >= startBeats`，媒体局部时间
   `local = t - toSeconds(startBeats)`；
2. `0 <= local < source.duration` 才画（结束由媒体时长决定，**不要**看下一段起点）；
3. `alpha` / `dim` 用 `video.evalAlpha(beats)` / `evalDim(beats)`（内部处理局部时间）；
4. 层级用 `video.zIndex ?? 1`；
5. `attach` 语义见 PZP：位置/旋转按因子乘线的世界变换、`tintFactor` 从白往线色插值、
   `scaleXMode` 2/3 与 `scaleYMode` 2 是裁剪；
6. 被附着的判定线按 `appearanceOnAttach`（0 隐藏 / 1 白 / 2 FC·AP 色）绘制自己。
