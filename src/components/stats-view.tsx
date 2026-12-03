import { useMemo, useState } from "react"
import { cn } from "cn"
import {
  CalendarCheck2Icon,
  ClockIcon,
  RotateCcwIcon,
  TimerIcon,
} from "lucide-react"
import { Cell, Label, Pie, PieChart } from "recharts"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  formatFocusDuration,
  formatLocalDate,
  type CompletedTaskLog,
  type EnergyLevel,
  type HistoricalDayRecord,
  type TaskItem,
} from "@/types/workbench"

const ENERGY_LABEL: Record<EnergyLevel, string> = {
  deep: "深度烧脑",
  easy: "常规顺手",
  micro: "5分钟微事",
}

const SLICE_COLORS = [
  "var(--chart-5)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-2)",
  "var(--chart-1)",
  "var(--checkin-3)",
]

const MONTH_NAMES = [
  "1月",
  "2月",
  "3月",
  "4月",
  "5月",
  "6月",
  "7月",
  "8月",
  "9月",
  "10月",
  "11月",
  "12月",
]

type RangeMode = "rolling" | "2026" | "2025"

interface DayCellInfo {
  dateStr: string
  dateObj: Date
  inRange: boolean
  totalCount: number
  doneCount: number
  pct: number
  level: 0 | 1 | 2 | 3 | 4
  completedItems: CompletedTaskLog[]
  totalFocusSeconds: number
}

function getShadeLevel(pct: number, doneCount: number): 0 | 1 | 2 | 3 | 4 {
  if (doneCount <= 0 || pct <= 0) return 0
  if (pct <= 25) return 1
  if (pct <= 50) return 2
  if (pct <= 75) return 3
  return 4
}

const LEVEL_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-checkin-0",
  1: "bg-checkin-1",
  2: "bg-checkin-2",
  3: "bg-checkin-3",
  4: "bg-checkin-4",
}

// 兼容旧版 localStorage 可能遗留的 durationMinutes 字段
function extractTaskFocusSeconds(t: TaskItem): number {
  if (typeof t.focusSeconds === "number") return t.focusSeconds
  const legacyMins = (t as unknown as { durationMinutes?: number }).durationMinutes
  if (typeof legacyMins === "number" && t.done) return legacyMins * 60
  return 0
}

interface StatsViewProps {
  tasks: TaskItem[]
  historyMap: Record<string, HistoricalDayRecord>
  onJumpToFocus: () => void
}

export function StatsView({
  tasks,
  historyMap,
  onJumpToFocus,
}: StatsViewProps) {
  const todayStr = useMemo(() => formatLocalDate(new Date()), [])
  const [rangeMode, setRangeMode] = useState<RangeMode>("rolling")
  const [selectedDate, setSelectedDate] = useState<string>(todayStr)

  // 合并实时任务与历史记录，任务耗时完全取自番茄钟真实记录秒数 (focusSeconds)
  const dayDataMap = useMemo(() => {
    const map: Record<
      string,
      {
        totalCount: number
        completedItems: CompletedTaskLog[]
        isLiveToday: boolean
      }
    > = {}

    for (const [dateKey, rec] of Object.entries(historyMap)) {
      map[dateKey] = {
        totalCount: rec.totalTasks,
        completedItems: rec.completed.map((item) => ({
          ...item,
          focusSeconds:
            typeof item.focusSeconds === "number"
              ? item.focusSeconds
              : ((item as unknown as { durationMinutes?: number })
                  .durationMinutes ?? 0) * 60,
        })),
        isLiveToday: false,
      }
    }

    const groupedLive: Record<string, TaskItem[]> = {}
    for (const t of tasks) {
      const dKey = t.date ?? todayStr
      if (!groupedLive[dKey]) groupedLive[dKey] = []
      groupedLive[dKey].push(t)
    }

    for (const [dKey, list] of Object.entries(groupedLive)) {
      const doneList: CompletedTaskLog[] = list
        .filter((t) => t.done)
        .map((t) => ({
          id: t.id,
          text: t.text,
          energy: t.energy,
          focusSeconds: extractTaskFocusSeconds(t),
          completedTime: t.completedTime ?? "10:30",
        }))

      map[dKey] = {
        totalCount: list.length,
        completedItems: doneList,
        isLiveToday: dKey === todayStr,
      }
    }

    return map
  }, [tasks, historyMap, todayStr])

  // 生成 GitHub 风格 53周×7天 矩阵数据
  const { weeks, monthLabels, totalDoneInPeriod, activeDaysInPeriod } =
    useMemo(() => {
      let rangeStart: Date
      let rangeEnd: Date

      if (rangeMode === "rolling") {
        rangeEnd = new Date()
        rangeEnd.setHours(0, 0, 0, 0)
        rangeStart = new Date(rangeEnd)
        rangeStart.setDate(rangeEnd.getDate() - 364)
      } else {
        const yr = Number(rangeMode)
        rangeStart = new Date(yr, 0, 1)
        rangeEnd = new Date(yr, 11, 31)
      }

      const gridStart = new Date(rangeStart)
      gridStart.setDate(rangeStart.getDate() - rangeStart.getDay())

      const gridEnd = new Date(rangeEnd)
      gridEnd.setDate(rangeEnd.getDate() + (6 - rangeEnd.getDay()))

      const weekCols: DayCellInfo[][] = []
      const mLabels: Array<{ colIndex: number; label: string }> = []

      const cursor = new Date(gridStart)
      let colIdx = 0
      let lastMonth = -1
      let sumDone = 0
      let sumDays = 0

      while (cursor <= gridEnd) {
        const col: DayCellInfo[] = []
        for (let dow = 0; dow < 7; dow++) {
          const dObj = new Date(cursor)
          const dStr = formatLocalDate(dObj)
          const inRange = dObj >= rangeStart && dObj <= rangeEnd

          if (inRange && dObj.getDate() <= 7 && dObj.getMonth() !== lastMonth) {
            if (
              mLabels.length === 0 ||
              colIdx - mLabels[mLabels.length - 1].colIndex >= 3
            ) {
              mLabels.push({
                colIndex: colIdx,
                label: MONTH_NAMES[dObj.getMonth()],
              })
            }
            lastMonth = dObj.getMonth()
          }

          const entry = dayDataMap[dStr]
          const totalCount = inRange && entry ? entry.totalCount : 0
          const completedItems = inRange && entry ? entry.completedItems : []
          const doneCount = completedItems.length
          const pct =
            totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
          const level = inRange ? getShadeLevel(pct, doneCount) : 0
          const totalFocusSeconds = completedItems.reduce(
            (acc, item) => acc + item.focusSeconds,
            0
          )

          if (inRange && doneCount > 0) {
            sumDone += doneCount
            sumDays += 1
          }

          col.push({
            dateStr: dStr,
            dateObj: dObj,
            inRange,
            totalCount,
            doneCount,
            pct,
            level,
            completedItems,
            totalFocusSeconds,
          })

          cursor.setDate(cursor.getDate() + 1)
        }
        weekCols.push(col)
        colIdx += 1
      }

      return {
        weeks: weekCols,
        monthLabels: mLabels,
        totalDoneInPeriod: sumDone,
        activeDaysInPeriod: sumDays,
      }
    }, [rangeMode, dayDataMap])

  const selectedDayInfo = useMemo(() => {
    const entry = dayDataMap[selectedDate]
    const completedItems = entry?.completedItems ?? []
    const totalCount = entry?.totalCount ?? 0
    const doneCount = completedItems.length
    const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
    const totalFocusSeconds = completedItems.reduce(
      (acc, i) => acc + i.focusSeconds,
      0
    )
    const isLiveToday = selectedDate === todayStr

    return {
      totalCount,
      doneCount,
      pct,
      totalFocusSeconds,
      completedItems,
      isLiveToday,
    }
  }, [dayDataMap, selectedDate, todayStr])

  // 饼图仅统计有番茄钟真实记录时长 (focusSeconds > 0) 的完成任务
  const { pieData, chartConfig, colorByTaskId } = useMemo(() => {
    const timedItems = selectedDayInfo.completedItems.filter(
      (i) => i.focusSeconds > 0
    )
    const cfg: ChartConfig = {
      seconds: { label: "番茄钟记录时长" },
    }
    const colorMap: Record<number, string> = {}

    const data = timedItems.map((item, idx) => {
      const key = `task_${item.id}`
      const color = SLICE_COLORS[idx % SLICE_COLORS.length]
      colorMap[item.id] = color
      cfg[key] = {
        label: item.text,
        color,
      }
      return {
        key,
        id: item.id,
        name:
          item.text.length > 16 ? `${item.text.slice(0, 16)}...` : item.text,
        fullName: item.text,
        seconds: item.focusSeconds,
        durationLabel: formatFocusDuration(item.focusSeconds),
        completedTime: item.completedTime,
        fill: color,
      }
    })
    return { pieData: data, chartConfig: cfg, colorByTaskId: colorMap }
  }, [selectedDayInfo.completedItems])

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {/* ================= 上部：GitHub 风格年度每日打卡百分比热力图 ================= */}
      <Card className="shrink-0 gap-3 py-4">
        <CardHeader className="px-5 pb-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2 text-sm">
                <CalendarCheck2Icon className="size-4 text-muted-foreground" />
                <span>
                  {rangeMode === "rolling"
                    ? `过去一年内累计完成 ${totalDoneInPeriod} 项任务（打卡 ${activeDaysInPeriod} 天）`
                    : `${rangeMode} 年累计完成 ${totalDoneInPeriod} 项任务（打卡 ${activeDaysInPeriod} 天）`}
                </span>
              </CardTitle>
              <CardDescription className="text-xs">
                颜色深浅按「当日完成任务数 ÷ 当日总任务数」百分比自动分级；点击任意方块可查看该日番茄钟记录的完成耗时饼图与列表
              </CardDescription>
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { key: "rolling", label: "近一年" },
                  { key: "2026", label: "2026" },
                  { key: "2025", label: "2025" },
                ] as const
              ).map((opt) => (
                <Button
                  key={opt.key}
                  variant={rangeMode === opt.key ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setRangeMode(opt.key)}
                  className="h-7 px-3 text-xs"
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-2.5 overflow-x-auto px-5 pt-1">
          <div className="min-w-[680px]">
            <div className="mb-1.5 flex pl-9">
              <div
                className="relative grid h-4 flex-1"
                style={{
                  gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
                }}
              >
                {monthLabels.map((m) => (
                  <span
                    key={`${m.colIndex}-${m.label}`}
                    style={{ gridColumnStart: m.colIndex + 1 }}
                    className="text-xs whitespace-nowrap text-muted-foreground"
                  >
                    {m.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-stretch gap-2">
              <div className="grid w-7 shrink-0 grid-rows-7 text-xs text-muted-foreground">
                <span />
                <span className="flex items-center leading-none">周一</span>
                <span />
                <span className="flex items-center leading-none">周三</span>
                <span />
                <span className="flex items-center leading-none">周五</span>
                <span />
              </div>

              <div
                className="grid flex-1 gap-[3px]"
                style={{
                  gridTemplateColumns: `repeat(${weeks.length}, minmax(0, 1fr))`,
                }}
              >
                {weeks.map((col, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {col.map((cell) => {
                      if (!cell.inRange) {
                        return (
                          <div
                            key={cell.dateStr}
                            className="aspect-square w-full rounded-[3px] opacity-0"
                          />
                        )
                      }
                      const isSelected = cell.dateStr === selectedDate
                      return (
                        <Tooltip key={cell.dateStr}>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={() => setSelectedDate(cell.dateStr)}
                              aria-label={cell.dateStr}
                              className={cn(
                                "aspect-square w-full rounded-[3px] transition-transform hover:scale-110 focus:outline-none",
                                LEVEL_CLASS[cell.level],
                                isSelected &&
                                  "ring-2 ring-primary ring-offset-1 ring-offset-background"
                              )}
                            />
                          </TooltipTrigger>
                          <TooltipContent side="top" className="text-xs">
                            <div className="font-semibold">
                              {cell.dateStr}
                              {cell.dateStr === todayStr ? " (今日)" : ""}
                            </div>
                            <div>
                              {cell.totalCount > 0
                                ? `完成 ${cell.doneCount} / ${cell.totalCount} 项 (${cell.pct}%) · 番茄钟记录 ${formatFocusDuration(cell.totalFocusSeconds)}`
                                : "当日暂无任务记录 (0%)"}
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
            <span>
              百分比分级：0% 未打卡 · 1–25% 浅绿 · 26–50% 中浅 · 51–75% 中深 · 76–100% 满格深绿
            </span>
            <div className="flex items-center gap-1.5">
              <span>更少</span>
              <span className="size-3 rounded-[3px] bg-checkin-0" title="0%" />
              <span
                className="size-3 rounded-[3px] bg-checkin-1"
                title="1% - 25%"
              />
              <span
                className="size-3 rounded-[3px] bg-checkin-2"
                title="26% - 50%"
              />
              <span
                className="size-3 rounded-[3px] bg-checkin-3"
                title="51% - 75%"
              />
              <span
                className="size-3 rounded-[3px] bg-checkin-4"
                title="76% - 100%"
              />
              <span>更多</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ================= 下部撑满全屏：左 5 列番茄钟记录耗时饼图 + 右 7 列明细列表 ================= */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左卡：当日完成任务番茄钟记录时间饼图 */}
        <Card className="h-full min-h-0 gap-3 py-4 lg:col-span-5">
          <CardHeader className="px-5">
            <CardTitle className="text-sm">完成任务番茄钟耗时饼图</CardTitle>
            <CardDescription className="text-xs">
              {selectedDate}
              {selectedDayInfo.isLiveToday
                ? "（与番茄钟实时同步）"
                : "（历史打卡记录）"}
              各完成任务的专注时间占比
            </CardDescription>
            <CardAction>
              <Badge variant="secondary" className="tabular-nums">
                达成率 {selectedDayInfo.pct}%
              </Badge>
            </CardAction>
          </CardHeader>

          <CardContent className="flex min-h-0 flex-1 flex-col items-center justify-center px-5">
            {pieData.length > 0 ? (
              <ChartContainer
                config={chartConfig}
                className="mx-auto aspect-square max-h-[230px] w-full"
              >
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null
                      const row = payload[0].payload as {
                        fullName: string
                        durationLabel: string
                        fill: string
                      }
                      return (
                        <div className="flex flex-col gap-1 rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
                          <div className="flex items-center gap-1.5 font-medium">
                            <span
                              style={{ backgroundColor: row.fill }}
                              className="size-2.5 shrink-0 rounded-full"
                            />
                            <span>{row.fullName}</span>
                          </div>
                          <div className="text-muted-foreground tabular-nums">
                            番茄钟记录时长：{row.durationLabel}
                          </div>
                        </div>
                      )
                    }}
                  />
                  <Pie
                    data={pieData}
                    dataKey="seconds"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={88}
                    strokeWidth={2}
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.key} fill={entry.fill} />
                    ))}
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                          return (
                            <text
                              x={viewBox.cx}
                              y={viewBox.cy}
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              <tspan
                                x={viewBox.cx}
                                y={viewBox.cy}
                                className="fill-foreground text-base font-bold"
                              >
                                {formatFocusDuration(
                                  selectedDayInfo.totalFocusSeconds
                                )}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) + 20}
                                className="fill-muted-foreground text-xs"
                              >
                                番茄钟总耗时
                              </tspan>
                            </text>
                          )
                        }
                      }}
                    />
                  </Pie>
                </PieChart>
              </ChartContainer>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                <span>
                  {selectedDayInfo.doneCount > 0
                    ? `当日已完成 ${selectedDayInfo.doneCount} 项任务，但尚未通过番茄钟记录专注时长。`
                    : "该日暂无番茄钟记录的完成任务。"}
                </span>
                {selectedDayInfo.isLiveToday && (
                  <Button variant="outline" size="sm" onClick={onJumpToFocus}>
                    <TimerIcon data-icon="inline-start" />
                    前往番茄钟选择任务开始计时
                  </Button>
                )}
              </div>
            )}
          </CardContent>

          <CardFooter className="mt-auto justify-between border-t px-5 pt-3 text-xs text-muted-foreground">
            <span>
              已完成 {selectedDayInfo.doneCount} / {selectedDayInfo.totalCount}{" "}
              项
            </span>
            <span className="tabular-nums">
              番茄钟总计{" "}
              {formatFocusDuration(selectedDayInfo.totalFocusSeconds)}
            </span>
          </CardFooter>
        </Card>

        {/* 右卡：当日完成任务及番茄钟记录时间列表 */}
        <Card className="h-full min-h-0 gap-3 py-4 lg:col-span-7">
          <CardHeader className="px-5">
            <CardTitle className="text-sm">
              每日完成任务与番茄钟耗时列表
            </CardTitle>
            <CardDescription className="text-xs">
              任务耗时完全由番茄钟在该任务上记录的真实专注时间自动生成
            </CardDescription>
            {selectedDate !== todayStr && (
              <CardAction>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => setSelectedDate(todayStr)}
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  回到今日
                </Button>
              </CardAction>
            )}
          </CardHeader>

          <CardContent className="min-h-0 flex-1 overflow-y-auto px-5">
            {selectedDayInfo.completedItems.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>已完成任务</TableHead>
                    <TableHead className="w-24">精力类型</TableHead>
                    <TableHead className="w-24">完成时刻</TableHead>
                    <TableHead className="w-36">番茄钟记录时间</TableHead>
                    <TableHead className="w-20 text-right">时间占比</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedDayInfo.completedItems.map((item) => {
                    const share =
                      selectedDayInfo.totalFocusSeconds > 0
                        ? Math.round(
                            (item.focusSeconds /
                              selectedDayInfo.totalFocusSeconds) *
                              100
                          )
                        : 0
                    const dotColor =
                      colorByTaskId[item.id] ?? "var(--muted-foreground)"
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span
                              style={{ backgroundColor: dotColor }}
                              className="size-2.5 shrink-0 rounded-full"
                            />
                            <span className="whitespace-normal break-words">
                              {item.text}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {ENERGY_LABEL[item.energy]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="size-3" />
                            {item.completedTime}
                          </span>
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">
                          {item.focusSeconds > 0 ? (
                            formatFocusDuration(item.focusSeconds)
                          ) : (
                            <span className="text-xs font-normal text-muted-foreground">
                              0秒 (未开番茄钟)
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {share}%
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            ) : (
              <div className="flex h-full min-h-40 flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                {selectedDate} 尚未记录已完成任务。在番茄钟绑定任务专注并勾选完成后，将在此展示精确耗时。
              </div>
            )}
          </CardContent>

          <CardFooter className="mt-auto justify-between border-t px-5 pt-3 text-xs text-muted-foreground">
            <span>
              联动规则：番茄钟在此任务上运行的每一秒，即为该任务的完成耗时
            </span>
            <span className="font-semibold text-foreground tabular-nums">
              当日任务完成度 {selectedDayInfo.pct}%
            </span>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
