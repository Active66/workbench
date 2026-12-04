export type ViewKey =
  | "tasks"
  | "focus"
  | "stats"
  | "companion"
  | "reflection"
  | "launchpad"

export type EnergyLevel = "deep" | "easy" | "micro"
export type TaskBucket = "top" | "pool"
export type MoodKey = "high" | "steady" | "low" | "stuck"
export type PersonaKey = "warm" | "cheer" | "calm"
export type TimerMode = "pomo" | "custom" | "flow" | "rest"

export interface TaskItem {
  id: number
  text: string
  energy: EnergyLevel
  bucket: TaskBucket
  done: boolean
  isSub?: boolean
  date?: string // YYYY-MM-DD
  focusSeconds?: number // 番茄钟/专注计时器在该任务上真实记录的累计秒数
  completedTime?: string // HH:mm 完成打卡时刻
  grantedGrowth?: number // 完成该任务时实际发放的成长值（用于取消勾选时精确退回）
  pomoBonusCount?: number // 已发放过几次 25 分钟番茄专注加成
}

export interface DailyGrowthLedger {
  date: string // YYYY-MM-DD
  earnedToday: number // 当日已获取总成长值（温和软上限 160）
  pomoBonusToday: number // 当日已获取番茄专注加成（上限 20）
  allClearGranted: number // 当日全清奖已发放分值（0 或 1..15）
}

export interface CompletedTaskLog {
  id: number
  text: string
  energy: EnergyLevel
  focusSeconds: number
  completedTime: string
}

export interface HistoricalDayRecord {
  date: string // YYYY-MM-DD
  totalTasks: number
  completed: CompletedTaskLog[]
}

export interface ChatMessage {
  id: number
  role: "companion" | "me"
  text: string
}

export interface QuickLink {
  id: number
  name: string
  desc: string
  url: string
}

export function formatLocalDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function formatNowHM(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
}

export function formatFocusDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds))
  if (sec === 0) return "0秒"
  if (sec < 60) return `${sec}秒`
  if (sec < 3600) {
    const m = Math.floor(sec / 60)
    const r = sec % 60
    return r > 0 ? `${m}分${String(r).padStart(2, "0")}秒` : `${m}分钟`
  }
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  return m > 0 ? `${h}小时${m}分` : `${h}小时`
}

export const DEFAULT_TASKS: TaskItem[] = [
  {
    id: 1,
    text: "搭建正版 shadcn/ui + OKLCH 个人工作台工程",
    energy: "easy",
    bucket: "top",
    done: true,
    focusSeconds: 25 * 60,
    completedTime: "10:20",
  },
  {
    id: 2,
    text: "梳理本周最重要的推进事项并拆解微步骤",
    energy: "deep",
    bucket: "top",
    done: true,
    focusSeconds: 45 * 60,
    completedTime: "14:45",
  },
  {
    id: 3,
    text: "起身离开屏幕远眺放松 5 分钟，补充温水",
    energy: "micro",
    bucket: "top",
    done: false,
    focusSeconds: 0,
  },
  {
    id: 4,
    text: "将 workbench 仓库提交并推送到 GitHub",
    energy: "easy",
    bucket: "pool",
    done: false,
    focusSeconds: 0,
  },
  {
    id: 5,
    text: "整理近期灵感与知识归档结构",
    energy: "deep",
    bucket: "pool",
    done: false,
    focusSeconds: 0,
  },
]

// 预置部分历史打卡样本（展示 25% / 50% / 75% / 100% 不同深浅梯度，点击任意方块可查看当日饼图与列表）
export function buildSeedHistory(): Record<string, HistoricalDayRecord> {
  const today = new Date()
  const records: Record<string, HistoricalDayRecord> = {}

  const samples: Array<{
    daysAgo: number
    totalTasks: number
    items: Array<[string, EnergyLevel, number, string]>
  }> = [
    {
      daysAgo: 1,
      totalTasks: 4,
      items: [
        ["完成核心模块需求评审与笔记整理", "deep", 50 * 60, "11:15"],
        ["回复重要协作邮件并归档附件", "easy", 25 * 60, "15:30"],
        ["清理桌面与下载文件夹冗余文档", "micro", 15 * 60, "17:50"],
        ["晚间阅读技术专栏一章", "easy", 30 * 60, "21:10"],
      ],
    },
    {
      daysAgo: 2,
      totalTasks: 5,
      items: [
        ["排查前端状态持久化边界问题", "deep", 45 * 60, "10:40"],
        ["更新周度项目进度看板", "easy", 25 * 60, "16:05"],
        ["午后散步拉伸放松", "micro", 15 * 60, "13:30"],
      ],
    },
    {
      daysAgo: 3,
      totalTasks: 4,
      items: [
        ["撰写设计方案初稿框架", "deep", 40 * 60, "14:20"],
        ["备份本地配置文件", "micro", 10 * 60, "18:00"],
      ],
    },
    {
      daysAgo: 5,
      totalTasks: 4,
      items: [["整理待办收件箱", "micro", 15 * 60, "20:15"]],
    },
    {
      daysAgo: 7,
      totalTasks: 3,
      items: [
        ["架构重构与代码走查", "deep", 60 * 60, "11:30"],
        ["补充接口测试用例", "easy", 35 * 60, "15:45"],
        ["记录本周复盘小结", "easy", 20 * 60, "19:30"],
      ],
    },
    {
      daysAgo: 10,
      totalTasks: 4,
      items: [
        ["完善主题配色规范", "deep", 50 * 60, "10:50"],
        ["修复移动端响应式间距", "easy", 25 * 60, "14:15"],
        ["归档灵感书签", "micro", 10 * 60, "17:40"],
      ],
    },
    {
      daysAgo: 14,
      totalTasks: 4,
      items: [
        ["双周目标拆解与排期", "deep", 45 * 60, "09:55"],
        ["同步开发文档", "easy", 25 * 60, "16:20"],
      ],
    },
    {
      daysAgo: 21,
      totalTasks: 3,
      items: [
        ["深度攻克核心交互原型", "deep", 65 * 60, "11:40"],
        ["优化首屏加载体积", "easy", 30 * 60, "15:10"],
        ["桌面环境大扫除", "micro", 15 * 60, "18:05"],
      ],
    },
  ]

  for (const s of samples) {
    const d = new Date(today)
    d.setDate(today.getDate() - s.daysAgo)
    const key = formatLocalDate(d)
    records[key] = {
      date: key,
      totalTasks: s.totalTasks,
      completed: s.items.map(
        ([text, energy, focusSeconds, completedTime], i) => ({
          id: 10000 + s.daysAgo * 10 + i,
          text,
          energy,
          focusSeconds,
          completedTime,
        })
      ),
    }
  }

  return records
}

export const DEFAULT_WINS: string[] = [
  "项目换上了干净克制的正版 shadcn/ui 组件与 OKLCH 配色。",
  "把拖延好几天的小事顺手解决了，心情瞬间清朗。",
  "今天没有苛责自己，按舒服的步调稳稳完成了核心事项。",
]

export const DEFAULT_LINKS: QuickLink[] = [
  {
    id: 1,
    name: "GitHub 仓库",
    desc: "Active66/workbench 代码托管",
    url: "https://github.com/Active66/workbench",
  },
  {
    id: 2,
    name: "shadcn/ui 文档",
    desc: "官方组件与主题定制规范",
    url: "https://ui.shadcn.com",
  },
  {
    id: 3,
    name: "日程日历",
    desc: "查看本周关键时间区块",
    url: "https://calendar.google.com",
  },
  {
    id: 4,
    name: "知识笔记库",
    desc: "沉淀长文档与日常思考",
    url: "https://notion.so",
  },
]

export const VIEW_META: Record<ViewKey, { title: string; desc: string }> = {
  tasks: {
    title: "任务执行",
    desc: "顺应精力状态安排事项，可一键跳转番茄钟为具体任务记录真实耗时。",
  },
  focus: {
    title: "心流专注",
    desc: "支持预设与自定义倒计时，选定任务开启番茄钟后每一秒都会实时计入该任务的完成时长。",
  },
  stats: {
    title: "数据统计",
    desc: "按当日任务完成百分比生成年度打卡热力图，并展示番茄钟在各完成任务上记录的真实耗时饼图与明细。",
  },
  companion: {
    title: "情绪树洞",
    desc: "不评判、不说教，温和承接工作中的疲惫、卡壳与每一次微小推进。",
  },
  reflection: {
    title: "微光与复盘",
    desc: "收纳日常值得开心的小确幸，用已完成清单为一天体面收尾。",
  },
  launchpad: {
    title: "快捷导航",
    desc: "聚合高频工具与工作流入口，一键直达。",
  },
}

export const MOOD_QUOTES: Record<MoodKey, string> = {
  high: "当下精力充沛，适合优先拿下一件「深度烧脑」事项。",
  steady: "按你舒服的步调推进就好，完成比完美更重要。",
  low: "电量偏低时不必勉强，挑一件 5 分钟微事做完就算今日胜利。",
  stuck: "感到卡顿时，点击任务右侧的「拆解」把启动门槛降到最低。",
}

export const PERSONA_REPLIES: Record<
  PersonaKey,
  { praise: string; stuck: string; tired: string; default: string }
> = {
  warm: {
    praise:
      "做得很扎实。很多时候最难的就是克服惯性去启动，你已经稳稳迈出这一步了，值得给自己一点肯定。",
    stuck:
      "卡住非常正常，大脑面对庞大模糊的任务本能会产生抗拒。先不求完美，只花 3 分钟写个最粗糙的开头就好。",
    tired:
      "允许自己体面地休息一会儿吧。不带愧疚感的停顿，才能让精力真正回流。",
    default:
      "我在这里听着。工作只是生活的一部分，不必时刻紧绷，我们可以把眼前的事一件件理顺。",
  },
  cheer: {
    praise:
      "太棒了！又干净利落地拿下一城，今天的推进感非常稳，为你鼓掌！",
    stuck:
      "别慌！遇到硬骨头说明正在走上坡路，我们把它切成三小块，先挑最容易的一块热身！",
    tired:
      "收到身体发出的充电信号啦！现在起身喝口温水歇 10 分钟，满电后再出发！",
    default:
      "不管今天遇到什么小波折，你都在认真面对和行动，随时为你加油撑腰！",
  },
  calm: {
    praise:
      "稳定的正向产出胜过短暂的透支。记录下这次顺畅的执行状态，它会成为你的正向惯性。",
    stuck:
      "卡顿通常源于执行颗粒度过粗。建议将当前目标缩小为单个可在 5 分钟内验证的最小动作。",
    tired:
      "认知带宽是有限的日常资源。建议将剩余高耗能事项顺延至缓冲池，转入休整状态。",
    default:
      "把思绪写下来本身就是一种认知卸载。我们可以一起拆解问题，或者单纯静置片刻。",
  },
}
