import { useCallback, useEffect, useRef, useState } from "react"
import { cn } from "cn"
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  ExternalLinkIcon,
  FlameIcon,
  HeartHandshakeIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SendIcon,
  ShuffleIcon,
  SparklesIcon,
  StickyNoteIcon,
  TargetIcon,
  TimerIcon,
  Volume2Icon,
  WandSparklesIcon,
} from "lucide-react"

import { AppSidebar } from "@/components/app-sidebar"
import {
  CatPet,
  DAILY_ALL_CLEAR_BONUS,
  DAILY_ALL_CLEAR_MIN_TASKS,
  DAILY_GROWTH_SOFT_CAP,
  DAILY_POMO_BONUS_CAP,
  dispatchCatDebugAction,
  POMO_BONUS_INTERVAL_SECS,
  POMO_BONUS_POINTS,
  TASK_GROWTH_REWARD,
} from "@/components/CatPet"
import {
  FloatingStickyNotes,
  type StickyNoteItem,
} from "@/components/floating-sticky-notes"
import { StatsView } from "@/components/stats-view"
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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  buildSeedHistory,
  DEFAULT_LINKS,
  DEFAULT_TASKS,
  DEFAULT_WINS,
  formatFocusDuration,
  formatLocalDate,
  formatNowHM,
  MOOD_QUOTES,
  PERSONA_REPLIES,
  VIEW_META,
  type ChatMessage,
  type DailyGrowthLedger,
  type EnergyLevel,
  type HistoricalDayRecord,
  type MoodKey,
  type PersonaKey,
  type QuickLink,
  type TaskBucket,
  type TaskItem,
  type TimerMode,
  type ViewKey,
} from "@/types/workbench"

const ENERGY_LABEL: Record<EnergyLevel, string> = {
  deep: "深度烧脑 +35",
  easy: "常规顺手 +20",
  micro: "5分钟微事 +10",
}

const GENTLE_REMINDERS = [
  "每一次微小的行动都会留下痕迹，不必苛求完美。",
  "累了就停下来深呼吸三次，你的感受永远排在第一位。",
  "把注意力放在眼前这一件小事上就足够了。",
]

const SELF_CARE_HABITS = [
  { id: "water", label: "上午与下午各喝一杯温水" },
  { id: "stretch", label: "久坐 1 小时起身活动肩颈" },
  { id: "breathe", label: "焦虑时做 3 次深长慢呼吸" },
  { id: "wrapup", label: "睡前不看未完成待办，只看已完成成果" },
]

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ViewKey>("tasks")
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    loadStored<"light" | "dark">("wb_theme", "light")
  )
  const [mood, setMood] = useState<MoodKey>("steady")
  const [quote, setQuote] = useState<string>(MOOD_QUOTES.steady)
  const [energyPoints, setEnergyPoints] = useState<number>(() =>
    loadStored<number>("wb_energy", 30)
  )

  // 任务状态与完成任务所得玩偶成长值
  const [tasks, setTasks] = useState<TaskItem[]>(() =>
    loadStored<TaskItem[]>("wb_tasks", DEFAULT_TASKS)
  )
  const [taskGrowthPoints, setTaskGrowthPoints] = useState<number>(() => {
    const initialTasks = loadStored<TaskItem[]>("wb_tasks", DEFAULT_TASKS)
    const fallbackGrowth = initialTasks
      .filter((t) => t.done)
      .reduce((sum, t) => sum + TASK_GROWTH_REWARD[t.energy], 0)
    return loadStored<number>("wb_task_growth", fallbackGrowth)
  })
  const [dailyLedger, setDailyLedger] = useState<DailyGrowthLedger>(() => {
    const today = formatLocalDate(new Date())
    const saved = loadStored<DailyGrowthLedger | null>("wb_growth_ledger", null)
    if (saved && saved.date === today) return saved
    return {
      date: today,
      earnedToday: 0,
      pomoBonusToday: 0,
      allClearGranted: 0,
    }
  })
  const [taskInput, setTaskInput] = useState("")
  const [newTaskEnergy, setNewTaskEnergy] = useState<EnergyLevel>("easy")
  const [newTaskBucket, setNewTaskBucket] = useState<TaskBucket>("top")
  const [energyFilter, setEnergyFilter] = useState<"all" | EnergyLevel>("all")

  // 专注计时器、自定义时长与环境音状态
  const [timerMode, setTimerMode] = useState<TimerMode>("pomo")
  const [customMinutes, setCustomMinutes] = useState<string>(() =>
    String(loadStored<number>("wb_custom_pomo_mins", 45))
  )
  const [customExtraSecs, setCustomExtraSecs] = useState<string>("0")
  const [targetSeconds, setTargetSeconds] = useState<number>(1500)
  const [seconds, setSeconds] = useState(1500)
  const [isRunning, setIsRunning] = useState(false)
  const [focusTaskId, setFocusTaskId] = useState<string>(() => {
    const initialTasks = loadStored<TaskItem[]>("wb_tasks", DEFAULT_TASKS)
    const firstUndone = initialTasks.find((t) => !t.done)
    return firstUndone ? String(firstUndone.id) : "free"
  })
  const [activeSound, setActiveSound] = useState<string | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const noiseSourceRef = useRef<AudioBufferSourceNode | null>(null)

  // 情绪树洞状态
  const [persona, setPersona] = useState<PersonaKey>("warm")
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 1,
      role: "companion",
      text: "欢迎回来。今天不管是推进了重要事项，还是只是在疲惫中稳住了自己的节奏，都值得被看见。随时可以和我聊聊。",
    },
  ])
  const [chatInput, setChatInput] = useState("")
  const chatEndRef = useRef<HTMLDivElement | null>(null)

  // 微光、自我关怀打卡与随手便签状态
  const [wins, setWins] = useState<string[]>(() =>
    loadStored<string[]>("wb_wins", DEFAULT_WINS)
  )
  const [featuredWin, setFeaturedWin] = useState<string>(
    () => loadStored<string[]>("wb_wins", DEFAULT_WINS)[0] ?? DEFAULT_WINS[0]
  )
  const [winInput, setWinInput] = useState("")
  const [checkedHabits, setCheckedHabits] = useState<Record<string, boolean>>(
    () => loadStored<Record<string, boolean>>("wb_habits", { water: true })
  )

  const [links, setLinks] = useState<QuickLink[]>(() =>
    loadStored<QuickLink[]>("wb_links", DEFAULT_LINKS)
  )
  const [linkName, setLinkName] = useState("")
  const [linkUrl, setLinkUrl] = useState("")
  const [scratchpad, setScratchpad] = useState<string>(() =>
    loadStored<string>(
      "wb_scratchpad",
      "随手速记区：\n- 临时灵感、待查资料链接、会议要点都可以直接贴在这里\n- 内容实时自动保存在本地浏览器中"
    )
  )
  const [stickyNotes, setStickyNotes] = useState<StickyNoteItem[]>(() =>
    loadStored<StickyNoteItem[]>("wb_sticky_notes", [])
  )
  const [historyMap] = useState<Record<string, HistoricalDayRecord>>(() =>
    loadStored<Record<string, HistoricalDayRecord>>(
      "wb_history",
      buildSeedHistory()
    )
  )

  // 本地持久化同步
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    localStorage.setItem("wb_theme", JSON.stringify(theme))
  }, [theme])

  useEffect(() => {
    localStorage.setItem("wb_tasks", JSON.stringify(tasks))
  }, [tasks])

  useEffect(() => {
    localStorage.setItem("wb_task_growth", JSON.stringify(taskGrowthPoints))
  }, [taskGrowthPoints])

  useEffect(() => {
    localStorage.setItem("wb_growth_ledger", JSON.stringify(dailyLedger))
  }, [dailyLedger])

  useEffect(() => {
    localStorage.setItem("wb_energy", JSON.stringify(energyPoints))
  }, [energyPoints])

  useEffect(() => {
    localStorage.setItem("wb_wins", JSON.stringify(wins))
  }, [wins])

  useEffect(() => {
    localStorage.setItem("wb_habits", JSON.stringify(checkedHabits))
  }, [checkedHabits])

  useEffect(() => {
    localStorage.setItem("wb_links", JSON.stringify(links))
  }, [links])

  useEffect(() => {
    localStorage.setItem("wb_scratchpad", JSON.stringify(scratchpad))
  }, [scratchpad])

  useEffect(() => {
    localStorage.setItem("wb_sticky_notes", JSON.stringify(stickyNotes))
  }, [stickyNotes])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // 后台计时器（秒级联动：在专注模式下绑定具体任务时，每一秒实时累加到该任务的 focusSeconds）
  useEffect(() => {
    if (!isRunning) return
    const timer = window.setInterval(() => {
      if (timerMode !== "rest" && focusTaskId !== "free") {
        const tid = Number(focusTaskId)
        setTasks((prev) =>
          prev.map((t) =>
            t.id === tid
              ? { ...t, focusSeconds: (t.focusSeconds ?? 0) + 1 }
              : t
          )
        )
      }

      setSeconds((prev) => {
        if (timerMode === "flow") return prev + 1
        if (prev > 1) return prev - 1
        setIsRunning(false)
        setEnergyPoints((pts) => pts + 25)
        setQuote("番茄专注已结束，专注时长已同步计入任务统计。")
        return 0
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [isRunning, timerMode, focusTaskId])

  // 监听绑定任务的番茄钟累计时长：每满 25 分钟自动奖励 +10 成长值（每日专注加成上限 +20，受 160 每日总上限约束）
  useEffect(() => {
    if (focusTaskId === "free") return
    const focused = tasks.find((t) => String(t.id) === focusTaskId)
    if (!focused) return

    const milestonesReached = Math.floor(
      (focused.focusSeconds ?? 0) / POMO_BONUS_INTERVAL_SECS
    )
    const prevMilestones = focused.pomoBonusCount ?? 0
    if (milestonesReached <= prevMilestones) return

    // 先标记该任务的里程碑次数已结算，防止重复触发
    setTasks((prev) =>
      prev.map((t) =>
        t.id === focused.id ? { ...t, pomoBonusCount: milestonesReached } : t
      )
    )

    const today = formatLocalDate(new Date())
    const activeLedger =
      dailyLedger.date === today
        ? dailyLedger
        : { date: today, earnedToday: 0, pomoBonusToday: 0, allClearGranted: 0 }

    const canPomo = Math.max(
      0,
      DAILY_POMO_BONUS_CAP - activeLedger.pomoBonusToday
    )
    const canDaily = Math.max(
      0,
      DAILY_GROWTH_SOFT_CAP - activeLedger.earnedToday
    )
    const grant = Math.min(POMO_BONUS_POINTS, canPomo, canDaily)

    if (grant > 0) {
      setDailyLedger({
        ...activeLedger,
        earnedToday: activeLedger.earnedToday + grant,
        pomoBonusToday: activeLedger.pomoBonusToday + grant,
      })
      setTaskGrowthPoints((pts) => pts + grant)
      setEnergyPoints((pts) => pts + grant)
      setQuote(`专注满 25 分钟！额外奖励玩偶 +${grant} 成长值 ✨`)
    }
  }, [tasks, focusTaskId, dailyLedger])

  const formatTime = (sec: number) => {
    const hrs = Math.floor(sec / 3600)
    const mins = Math.floor((sec % 3600) / 60)
    const rem = sec % 60
    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
    }
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`
  }

  // 任务操作（番茄钟记录的时间即为该任务在统计中的完成耗时）
  const handleAddTask = () => {
    const clean = taskInput.trim()
    if (!clean) return
    const newId = Date.now()
    setTasks((prev) => [
      {
        id: newId,
        text: clean,
        energy: newTaskEnergy,
        bucket: newTaskBucket,
        done: false,
        date: formatLocalDate(new Date()),
        focusSeconds: 0,
      },
      ...prev,
    ])
    if (focusTaskId === "free") {
      setFocusTaskId(String(newId))
    }
    setTaskInput("")
  }

  const handleToggleTask = (id: number) => {
    const target = tasks.find((t) => t.id === id)
    if (!target) return

    const today = formatLocalDate(new Date())
    const nextDone = !target.done
    const baseLedger: DailyGrowthLedger =
      dailyLedger.date === today
        ? dailyLedger
        : { date: today, earnedToday: 0, pomoBonusToday: 0, allClearGranted: 0 }

    let taskGrant = 0
    let growthDelta = 0
    let nextLedger = { ...baseLedger }

    if (nextDone) {
      const rawReward = TASK_GROWTH_REWARD[target.energy]
      const remainCap = Math.max(
        0,
        DAILY_GROWTH_SOFT_CAP - nextLedger.earnedToday
      )
      taskGrant = Math.min(rawReward, remainCap)
      nextLedger.earnedToday += taskGrant
      growthDelta += taskGrant
    } else {
      const refund = target.grantedGrowth ?? TASK_GROWTH_REWARD[target.energy]
      nextLedger.earnedToday = Math.max(0, nextLedger.earnedToday - refund)
      growthDelta -= refund
    }

    const updatedTasks = tasks.map((item) =>
      item.id === id
        ? {
            ...item,
            done: nextDone,
            date: item.date ?? today,
            focusSeconds: item.focusSeconds ?? 0,
            completedTime: nextDone ? formatNowHM() : undefined,
            grantedGrowth: nextDone ? taskGrant : undefined,
          }
        : item
    )

    // 检查「今日全清打卡奖」：当日任务 >= 3 项且 100% 完成时额外 +15 成长值 & +3 小饭团
    const todayTasks = updatedTasks.filter((t) => (t.date ?? today) === today)
    const isAllClear =
      todayTasks.length >= DAILY_ALL_CLEAR_MIN_TASKS &&
      todayTasks.every((t) => t.done)

    if (isAllClear && nextLedger.allClearGranted === 0) {
      const clearGrant = Math.min(
        DAILY_ALL_CLEAR_BONUS,
        Math.max(0, DAILY_GROWTH_SOFT_CAP - nextLedger.earnedToday)
      )
      nextLedger.earnedToday += clearGrant
      nextLedger.allClearGranted = clearGrant
      growthDelta += clearGrant
      dispatchCatDebugAction({ type: "add_coins", amount: 3 })
      setQuote(
        `今日任务 100% 全清打卡达成！获得任务成长值并额外奖励 +${clearGrant} 成长值与 +3🍙！🎉`
      )
    } else if (!isAllClear && nextLedger.allClearGranted > 0) {
      const revoke = nextLedger.allClearGranted
      nextLedger.earnedToday = Math.max(0, nextLedger.earnedToday - revoke)
      nextLedger.allClearGranted = 0
      growthDelta -= revoke
    } else if (nextDone) {
      if (taskGrant > 0) {
        setQuote(
          `已完成「${target.text.slice(0, 14)}」，玩偶成长值 +${taskGrant}（今日累计 ${nextLedger.earnedToday}/${DAILY_GROWTH_SOFT_CAP}）！`
        )
      } else {
        setQuote(
          `已完成事项！今日玩偶成长值已达 ${DAILY_GROWTH_SOFT_CAP} 点上限，好好休息，明日继续积累 ✨`
        )
      }
    }

    setTasks(updatedTasks)
    setDailyLedger(nextLedger)
    if (growthDelta !== 0) {
      setTaskGrowthPoints((pts) => Math.max(0, pts + growthDelta))
      setEnergyPoints((pts) => Math.max(0, pts + growthDelta))
    }
  }

  const handleStartTaskFocus = (taskId: number) => {
    setFocusTaskId(String(taskId))
    setActiveView("focus")
  }

  const handleCompleteFocusedTask = () => {
    if (focusTaskId === "free") return
    const tid = Number(focusTaskId)
    setIsRunning(false)
    handleToggleTask(tid)
  }

  const handleSplitTask = (task: TaskItem) => {
    const today = formatLocalDate(new Date())
    const step1: TaskItem = {
      id: Date.now() + 1,
      text: `[微步 1] 花 3 分钟新建并准备「${task.text.slice(0, 10)}」的基础框架`,
      energy: "micro",
      bucket: "top",
      done: false,
      isSub: true,
      date: today,
      focusSeconds: 0,
    }
    const step2: TaskItem = {
      id: Date.now() + 2,
      text: `[微步 2] 不求完美，先列出 3 个核心要点草稿`,
      energy: "easy",
      bucket: task.bucket,
      done: false,
      isSub: true,
      date: today,
      focusSeconds: 0,
    }
    setTasks((prev) => [step1, step2, ...prev])
    setQuote("已为你拆解出低阻力微步骤，先动手试 3 分钟。")
  }

  const handleMoveToTop = (id: number) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, bucket: "top" } : t))
    )
  }

  const handleGentleRollover = () => {
    setTasks((prev) =>
      prev.map((t) =>
        !t.done && t.bucket === "top" ? { ...t, bucket: "pool" } : t
      )
    )
    setQuote("今日未完事项已平滑收进缓冲池，不留红字焦虑。")
  }

  // 计时器模式切换与自定义时长设置
  const getCustomTotalSeconds = (minsStr = customMinutes, secsStr = customExtraSecs) => {
    const m = Math.max(0, Math.min(360, Number(minsStr) || 0))
    const s = Math.max(0, Math.min(59, Number(secsStr) || 0))
    return Math.max(5, m * 60 + s)
  }

  const handleSwitchTimerMode = (mode: TimerMode) => {
    setIsRunning(false)
    setTimerMode(mode)
    if (mode === "pomo") {
      setTargetSeconds(1500)
      setSeconds(1500)
    } else if (mode === "custom") {
      const total = getCustomTotalSeconds()
      setTargetSeconds(total)
      setSeconds(total)
    } else if (mode === "rest") {
      setTargetSeconds(300)
      setSeconds(300)
    } else {
      setTargetSeconds(1800)
      setSeconds(0)
    }
  }

  const handleApplyCustomTime = (presetMins?: number) => {
    setIsRunning(false)
    setTimerMode("custom")
    if (typeof presetMins === "number") {
      setCustomMinutes(String(presetMins))
      setCustomExtraSecs("0")
      localStorage.setItem("wb_custom_pomo_mins", JSON.stringify(presetMins))
      const total = presetMins * 60
      setTargetSeconds(total)
      setSeconds(total)
      return
    }
    const total = getCustomTotalSeconds()
    const savedMins = Math.max(0, Math.min(360, Number(customMinutes) || 0))
    localStorage.setItem("wb_custom_pomo_mins", JSON.stringify(savedMins))
    setTargetSeconds(total)
    setSeconds(total)
  }

  const handleToggleSound = (type: string) => {
    if (noiseSourceRef.current) {
      try {
        noiseSourceRef.current.stop()
      } catch {
        // ignore
      }
      noiseSourceRef.current = null
    }

    if (activeSound === type) {
      setActiveSound(null)
      return
    }

    setActiveSound(type)
    try {
      const Ctx = window.AudioContext
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx()
      const ctx = audioCtxRef.current
      const buffer = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true

      const filter = ctx.createBiquadFilter()
      filter.type = "lowpass"
      filter.frequency.value =
        type === "rain" ? 760 : type === "fire" ? 320 : 520

      const gain = ctx.createGain()
      gain.gain.value = 0.04

      source.connect(filter)
      filter.connect(gain)
      gain.connect(ctx.destination)
      source.start()
      noiseSourceRef.current = source
    } catch {
      // ignore
    }
  }

  // 树洞聊天操作
  const pushCompanionExchange = (
    userText: string,
    replyType: "praise" | "stuck" | "tired" | "default"
  ) => {
    const userMsg: ChatMessage = { id: Date.now(), role: "me", text: userText }
    const replyMsg: ChatMessage = {
      id: Date.now() + 1,
      role: "companion",
      text: PERSONA_REPLIES[persona][replyType],
    }
    setMessages((prev) => [...prev, userMsg, replyMsg])
  }

  const handleSendChat = () => {
    const clean = chatInput.trim()
    if (!clean) return
    setChatInput("")
    pushCompanionExchange(clean, "default")
  }

  // 微光与快捷导航操作
  const handleAddWin = () => {
    const clean = winInput.trim()
    if (!clean) return
    setWins((prev) => [clean, ...prev])
    setFeaturedWin(clean)
    setEnergyPoints((pts) => pts + 10)
    setWinInput("")
  }

  const handleShuffleWin = () => {
    if (!wins.length) return
    const pick = wins[Math.floor(Math.random() * wins.length)]
    setFeaturedWin(pick)
  }

  const handleAddLink = () => {
    const cleanName = linkName.trim()
    const cleanUrl = linkUrl.trim()
    if (!cleanName || !cleanUrl) return
    setLinks((prev) => [
      ...prev,
      {
        id: Date.now(),
        name: cleanName,
        desc: cleanUrl,
        url: cleanUrl.startsWith("http") ? cleanUrl : `https://${cleanUrl}`,
      },
    ])
    setLinkName("")
    setLinkUrl("")
  }

  // 悬浮便签操作（居中弹出、任意拖拽、边缘缩放、始终置顶）
  const getCenteredCoords = (w = 340, h = 260, offset = 0) => ({
    x: Math.max(24, Math.round((window.innerWidth - w) / 2) + offset),
    y: Math.max(24, Math.round((window.innerHeight - h) / 2) + offset),
  })

  const handleToggleStickyNotes = () => {
    setStickyNotes((prev) => {
      const anyOpen = prev.some((n) => n.open)
      if (anyOpen) {
        return prev.map((n) => ({ ...n, open: false }))
      }
      if (prev.length === 0) {
        const w = 340
        const h = 260
        const { x, y } = getCenteredCoords(w, h)
        return [
          {
            id: String(Date.now()),
            x,
            y,
            width: w,
            height: h,
            content: "",
            open: true,
            z: 1,
          },
        ]
      }
      return prev.map((n, idx) => {
        const { x, y } = getCenteredCoords(n.width, n.height, idx * 24)
        return { ...n, x, y, open: true }
      })
    })
  }

  const handleAddStickyNote = () => {
    setStickyNotes((prev) => {
      const openCount = prev.filter((n) => n.open).length
      const maxZ = prev.reduce((acc, item) => Math.max(acc, item.z), 0)
      const w = 340
      const h = 260
      const offset = (openCount % 5) * 24
      const { x, y } = getCenteredCoords(w, h, offset)
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x,
          y,
          width: w,
          height: h,
          content: "",
          open: true,
          z: maxZ + 1,
        },
      ]
    })
  }

  const handleUpdateStickyNote = useCallback(
    (id: string, patch: Partial<StickyNoteItem>) => {
      setStickyNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
      )
    },
    []
  )

  const handleFocusStickyNote = useCallback((id: string) => {
    setStickyNotes((prev) => {
      const maxZ = prev.reduce((acc, item) => Math.max(acc, item.z), 0)
      const target = prev.find((n) => n.id === id)
      if (!target || target.z === maxZ) return prev
      return prev.map((n) => (n.id === id ? { ...n, z: maxZ + 1 } : n))
    })
  }, [])

  const handleCloseStickyNote = useCallback((id: string) => {
    setStickyNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, open: false } : n))
    )
  }, [])

  const handleDeleteStickyNote = useCallback((id: string) => {
    setStickyNotes((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const hasOpenStickyNote = stickyNotes.some((n) => n.open)

  // 派生统计数据
  const filteredTasks = tasks.filter(
    (t) => energyFilter === "all" || t.energy === energyFilter
  )
  const topUndoneTasks = filteredTasks.filter((t) => t.bucket === "top" && !t.done)
  const poolUndoneTasks = filteredTasks.filter(
    (t) => t.bucket === "pool" && !t.done
  )
  const completedTasks = filteredTasks.filter((t) => t.done)

  const allTopTasks = tasks.filter((t) => t.bucket === "top")
  const doneTopCount = allTopTasks.filter((t) => t.done).length
  const topProgressPct = allTopTasks.length
    ? Math.round((doneTopCount / allTopTasks.length) * 100)
    : 0
  const undonePoolCount = tasks.filter(
    (t) => t.bucket === "pool" && !t.done
  ).length
  const totalUndoneCount = tasks.filter((t) => !t.done).length
  const allDoneTasks = tasks.filter((t) => t.done)

  const timerProgressPct =
    timerMode === "flow"
      ? Math.min(100, Math.round((seconds / 1800) * 100))
      : targetSeconds > 0
        ? Math.round(((targetSeconds - seconds) / targetSeconds) * 100)
        : 0

  const currentBoundTask =
    focusTaskId !== "free"
      ? tasks.find((t) => String(t.id) === focusTaskId)
      : undefined

  return (
    <TooltipProvider>
      <SidebarProvider className="h-svh w-full overflow-hidden">
        <AppSidebar
          activeView={activeView}
          onSelectView={setActiveView}
          undoneCount={totalUndoneCount}
          winCount={wins.length}
          growthPoints={taskGrowthPoints}
          quote={quote}
          onInteractPet={() => {
            const nextQuote =
              GENTLE_REMINDERS[
                Math.floor(Math.random() * GENTLE_REMINDERS.length)
              ]
            setQuote(nextQuote)
            dispatchCatDebugAction({ type: "say", text: nextQuote })
          }}
          theme={theme}
          onThemeChange={setTheme}
        />

        <SidebarInset className="flex h-svh min-w-0 flex-1 flex-col overflow-hidden">
          {/* 顶部全宽状态栏 */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b bg-background px-5 py-3">
            <div className="flex items-center gap-3">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="h-4" />
              <div className="flex flex-col">
                <h1 className="text-base font-semibold tracking-tight">
                  {VIEW_META[activeView].title}
                </h1>
                <p className="hidden text-xs text-muted-foreground sm:block">
                  {VIEW_META[activeView].desc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {isRunning && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveView("focus")}
                  className="tabular-nums"
                >
                  <FlameIcon data-icon="inline-start" />
                  专注中 {formatTime(seconds)}
                </Button>
              )}

              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                value={mood}
                onValueChange={(val) => {
                  if (val) {
                    const m = val as MoodKey
                    setMood(m)
                    setQuote(MOOD_QUOTES[m])
                  }
                }}
              >
                <ToggleGroupItem value="high" className="text-xs">
                  高能专注
                </ToggleGroupItem>
                <ToggleGroupItem value="steady" className="text-xs">
                  平稳日常
                </ToggleGroupItem>
                <ToggleGroupItem value="low" className="text-xs">
                  低电休整
                </ToggleGroupItem>
                <ToggleGroupItem value="stuck" className="text-xs">
                  思绪卡顿
                </ToggleGroupItem>
              </ToggleGroup>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant={hasOpenStickyNote ? "default" : "outline"}
                    size="icon-sm"
                    onClick={handleToggleStickyNotes}
                    aria-label="便签"
                  >
                    <StickyNoteIcon />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">便签</TooltipContent>
              </Tooltip>
            </div>
          </header>

          {/* 右侧全屏自适应主内容区（无 max-width 限制，横向纵向完全铺满） */}
          <main className="flex min-h-0 w-full flex-1 flex-col gap-4 overflow-y-auto p-4 lg:overflow-hidden">
            {/* ================= 视图 1：任务执行（全屏四指标 + 工具条 + 三栏等高看板） ================= */}
            {activeView === "tasks" && (
              <div className="flex min-h-0 flex-1 flex-col gap-4">
                {/* 顶部 4 列全宽指标条 */}
                <div className="grid shrink-0 grid-cols-2 gap-3 xl:grid-cols-4">
                  <Card className="gap-2 py-4">
                    <CardHeader className="px-4 pb-0">
                      <CardDescription>今日聚焦达成</CardDescription>
                      <CardTitle className="text-2xl tabular-nums">
                        {doneTopCount} / {allTopTasks.length || 1}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-4">
                      <Progress value={topProgressPct} className="h-1.5" />
                    </CardContent>
                  </Card>

                  <Card className="gap-2 py-4">
                    <CardHeader className="px-4 pb-0">
                      <CardDescription>缓冲池待处理</CardDescription>
                      <CardTitle className="text-2xl tabular-nums">
                        {undonePoolCount}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-4 text-xs text-muted-foreground">
                      不急于一时，随精力余量调入今日
                    </CardContent>
                  </Card>

                  <Card className="gap-2 py-4">
                    <CardHeader className="px-4 pb-0">
                      <CardDescription>今日已归档成果</CardDescription>
                      <CardTitle className="text-2xl tabular-nums">
                        {allDoneTasks.length}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-4 text-xs text-muted-foreground">
                      每一次勾选都是实打实的推进
                    </CardContent>
                  </Card>

                  <Card className="gap-2 py-4">
                    <CardHeader className="px-4 pb-0">
                      <CardDescription>心流能量趋势</CardDescription>
                      <CardAction>
                        <Badge variant="secondary" className="tabular-nums">
                          {energyPoints} pts
                        </Badge>
                      </CardAction>
                    </CardHeader>
                    <CardContent className="px-4">
                      <div className="flex h-8 items-end gap-1.5">
                        <div className="h-[45%] flex-1 rounded-sm bg-chart-1" />
                        <div className="h-[65%] flex-1 rounded-sm bg-chart-2" />
                        <div className="h-[55%] flex-1 rounded-sm bg-chart-3" />
                        <div className="h-[85%] flex-1 rounded-sm bg-chart-4" />
                        <div className="h-full flex-1 rounded-sm bg-chart-5" />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* 全宽快速创建与筛选栏 */}
                <Card className="shrink-0 gap-3 py-3.5">
                  <CardContent className="flex flex-col gap-3 px-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        value={taskInput}
                        onChange={(e) => setTaskInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddTask()
                        }}
                        placeholder="输入待办事项或闪念，按回车快速创建..."
                        className="min-w-[240px] flex-1"
                      />

                      <Select
                        value={newTaskEnergy}
                        onValueChange={(v) => setNewTaskEnergy(v as EnergyLevel)}
                      >
                        <SelectTrigger className="w-[152px]">
                          <SelectValue placeholder="精力消耗" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="easy">常规顺手 (+20)</SelectItem>
                            <SelectItem value="deep">深度烧脑 (+35)</SelectItem>
                            <SelectItem value="micro">5分钟微事 (+10)</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>

                      <Select
                        value={newTaskBucket}
                        onValueChange={(v) => setNewTaskBucket(v as TaskBucket)}
                      >
                        <SelectTrigger className="w-[140px]">
                          <SelectValue placeholder="归属分组" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="top">今日聚焦</SelectItem>
                            <SelectItem value="pool">待办缓冲池</SelectItem>
                          </SelectGroup>
                        </SelectContent>
                      </Select>

                      <Button onClick={handleAddTask}>
                        <PlusIcon data-icon="inline-start" />
                        新建事项
                      </Button>
                    </div>

                    <Separator />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={energyFilter}
                        onValueChange={(val) => {
                          if (val) setEnergyFilter(val as "all" | EnergyLevel)
                        }}
                      >
                        <ToggleGroupItem value="all" className="text-xs">
                          全部状态
                        </ToggleGroupItem>
                        <ToggleGroupItem value="deep" className="text-xs">
                          深度烧脑
                        </ToggleGroupItem>
                        <ToggleGroupItem value="easy" className="text-xs">
                          常规顺手
                        </ToggleGroupItem>
                        <ToggleGroupItem value="micro" className="text-xs">
                          5分钟微事
                        </ToggleGroupItem>
                      </ToggleGroup>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleGentleRollover}
                      >
                        <RefreshCwIcon data-icon="inline-start" />
                        顺延今日未完项至缓冲池
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* 下方撑满全屏的三栏任务看板 */}
                <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
                  {/* 第 1 栏：今日聚焦 */}
                  <Card className="h-full min-h-0 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">
                        今日聚焦 (Top Focus)
                      </CardTitle>
                      <CardDescription className="text-xs">
                        优先盯紧最重要的 1–3 件事，减少视觉过载
                      </CardDescription>
                      <CardAction>
                        <Badge variant="secondary">{topUndoneTasks.length}</Badge>
                      </CardAction>
                    </CardHeader>

                    <CardContent className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4">
                      {topUndoneTasks.length > 0 ? (
                        topUndoneTasks.map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2.5 transition-colors hover:bg-muted/50"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <Checkbox
                                checked={task.done}
                                onCheckedChange={() => handleToggleTask(task.id)}
                              />
                              <span className="text-sm leading-snug break-words">
                                {task.text}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {(task.focusSeconds ?? 0) > 0 && (
                                <Badge variant="outline" className="tabular-nums">
                                  {formatFocusDuration(task.focusSeconds ?? 0)}
                                </Badge>
                              )}
                              <Badge variant="secondary">
                                {ENERGY_LABEL[task.energy]}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleStartTaskFocus(task.id)}
                              >
                                <TimerIcon data-icon="inline-start" />
                                专注
                              </Button>
                              {!task.isSub && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleSplitTask(task)}
                                >
                                  <WandSparklesIcon data-icon="inline-start" />
                                  拆解
                                </Button>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                          今日聚焦事项已全部清空，可以从右侧缓冲池调入，或安心享受当下。
                        </div>
                      )}
                    </CardContent>

                    <CardFooter className="mt-auto border-t px-4 pt-3 text-xs text-muted-foreground">
                      专注单点突破，做完一件再看下一件
                    </CardFooter>
                  </Card>

                  {/* 第 2 栏：待办缓冲池 */}
                  <Card className="h-full min-h-0 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">
                        待办缓冲池 (Backlog)
                      </CardTitle>
                      <CardDescription className="text-xs">
                        遇到大任务可点「拆解」生成 3 分钟低阻力第一步
                      </CardDescription>
                      <CardAction>
                        <Badge variant="secondary">{poolUndoneTasks.length}</Badge>
                      </CardAction>
                    </CardHeader>

                    <CardContent className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4">
                      {poolUndoneTasks.length > 0 ? (
                        poolUndoneTasks.map((task) => (
                          <div
                            key={task.id}
                            className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2.5 transition-colors hover:bg-muted/50"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              <Checkbox
                                checked={task.done}
                                onCheckedChange={() => handleToggleTask(task.id)}
                              />
                              <span className="text-sm leading-snug break-words">
                                {task.text}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              {(task.focusSeconds ?? 0) > 0 && (
                                <Badge variant="outline" className="tabular-nums">
                                  {formatFocusDuration(task.focusSeconds ?? 0)}
                                </Badge>
                              )}
                              <Badge variant="secondary">
                                {ENERGY_LABEL[task.energy]}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleStartTaskFocus(task.id)}
                              >
                                <TimerIcon data-icon="inline-start" />
                                专注
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleMoveToTop(task.id)}
                              >
                                <ArrowRightIcon data-icon="inline-start" />
                                今日
                              </Button>
                              {!task.isSub && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleSplitTask(task)}
                                >
                                  <WandSparklesIcon data-icon="inline-start" />
                                  拆解
                                </Button>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 p-6 text-center text-xs text-muted-foreground">
                          缓冲池暂无待办事项，随时可在上方输入框记录新灵感。
                        </div>
                      )}
                    </CardContent>

                    <CardFooter className="mt-auto border-t px-4 pt-3 text-xs text-muted-foreground">
                      允许待办暂时静置，不制造红字逾期压力
                    </CardFooter>
                  </Card>

                  {/* 第 3 栏：今日已完成 & 正向回响 */}
                  <Card className="h-full min-h-0 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">
                        今日已完成 (Done & Wins)
                      </CardTitle>
                      <CardDescription className="text-xs">
                        看得见的成果积累，再次勾选可撤回重做
                      </CardDescription>
                      <CardAction>
                        <Badge variant="secondary">{completedTasks.length}</Badge>
                      </CardAction>
                    </CardHeader>

                    <CardContent className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4">
                      {completedTasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2.5 opacity-75 transition-opacity hover:opacity-100"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <Checkbox
                              checked={task.done}
                              onCheckedChange={() => handleToggleTask(task.id)}
                            />
                            <span className="text-sm leading-snug text-muted-foreground line-through break-words">
                              {task.text}
                            </span>
                          </div>
                          <Badge variant="outline" className="tabular-nums">
                            {formatFocusDuration(task.focusSeconds ?? 0)}
                          </Badge>
                        </div>
                      ))}
                    </CardContent>

                    <CardFooter className="mt-auto border-t px-4 pt-3 text-xs text-muted-foreground">
                      <CheckCircle2Icon className="mr-1.5 size-3.5" />
                      {quote}
                    </CardFooter>
                  </Card>
                </div>
              </div>
            )}

            {/* ================= 视图 2：心流专注（支持自定义时间 + 秒级记录任务真实耗时） ================= */}
            {activeView === "focus" && (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="h-full min-h-0 lg:col-span-7">
                  <CardHeader className="flex flex-col items-center gap-3 border-b pb-4">
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      size="sm"
                      value={timerMode}
                      onValueChange={(val) => {
                        if (val) handleSwitchTimerMode(val as TimerMode)
                      }}
                    >
                      <ToggleGroupItem value="pomo">
                        番茄专注 25:00
                      </ToggleGroupItem>
                      <ToggleGroupItem value="custom">
                        自定义倒计时
                      </ToggleGroupItem>
                      <ToggleGroupItem value="flow">
                        正向心流计时
                      </ToggleGroupItem>
                      <ToggleGroupItem value="rest">
                        短暂休整 05:00
                      </ToggleGroupItem>
                    </ToggleGroup>

                    {/* 自定义番茄钟时间设置栏：仅在「自定义倒计时」模式下显示 */}
                    {timerMode === "custom" && (
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {[10, 15, 30, 45, 60, 90].map((preset) => (
                          <Button
                            key={preset}
                            variant={
                              Number(customMinutes) === preset &&
                              Number(customExtraSecs) === 0
                                ? "secondary"
                                : "ghost"
                            }
                            size="xs"
                            onClick={() => handleApplyCustomTime(preset)}
                          >
                            {preset}分钟
                          </Button>
                        ))}

                        <Separator orientation="vertical" className="h-4" />

                        <div className="flex items-center gap-1.5 text-xs">
                          <Input
                            type="number"
                            min={0}
                            max={360}
                            value={customMinutes}
                            onChange={(e) => setCustomMinutes(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleApplyCustomTime()
                            }}
                            className="h-7 w-16 px-2 text-center text-xs tabular-nums"
                          />
                          <span className="text-muted-foreground">分</span>
                          <Input
                            type="number"
                            min={0}
                            max={59}
                            value={customExtraSecs}
                            onChange={(e) => setCustomExtraSecs(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleApplyCustomTime()
                            }}
                            className="h-7 w-14 px-2 text-center text-xs tabular-nums"
                          />
                          <span className="text-muted-foreground">秒</span>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => handleApplyCustomTime()}
                          >
                            应用时长
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
                    <div className="flex w-full max-w-md flex-col items-center gap-2">
                      <Select value={focusTaskId} onValueChange={setFocusTaskId}>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="选择要记录耗时的当前任务" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value="free">
                              自由专注（不绑定具体任务）
                            </SelectItem>
                            {tasks
                              .filter((t) => !t.done)
                              .map((t) => (
                                <SelectItem key={t.id} value={String(t.id)}>
                                  {t.text}
                                </SelectItem>
                              ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>

                      {currentBoundTask ? (
                        <Badge variant="secondary" className="tabular-nums">
                          此任务已累计记录番茄钟时长：
                          {formatFocusDuration(
                            currentBoundTask.focusSeconds ?? 0
                          )}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          提示：选择具体待办任务后再开始计时，时长将自动作为完成该任务的时间计入统计
                        </span>
                      )}
                    </div>

                    <div className="text-7xl font-bold tracking-tight tabular-nums xl:text-8xl">
                      {formatTime(seconds)}
                    </div>

                    <div className="w-full max-w-md">
                      <Progress value={timerProgressPct} className="h-2" />
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <Button
                        size="lg"
                        onClick={() => setIsRunning((prev) => !prev)}
                      >
                        {isRunning ? (
                          <>
                            <PauseIcon data-icon="inline-start" />
                            暂停计时
                          </>
                        ) : (
                          <>
                            <PlayIcon data-icon="inline-start" />
                            开始专注
                          </>
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="lg"
                        onClick={() => handleSwitchTimerMode(timerMode)}
                      >
                        <RotateCcwIcon data-icon="inline-start" />
                        重置
                      </Button>
                      {currentBoundTask && !currentBoundTask.done && (
                        <Button
                          variant="secondary"
                          size="lg"
                          onClick={handleCompleteFocusedTask}
                        >
                          <CheckCircle2Icon data-icon="inline-start" />
                          完成任务并打卡
                        </Button>
                      )}
                    </div>
                  </CardContent>

                  <CardFooter className="mt-auto justify-center border-t text-xs text-muted-foreground">
                    番茄钟在该任务上记录的每一秒，将直接作为该任务的完成时间同步到「数据统计」的饼图与明细列表中。
                  </CardFooter>
                </Card>

                <div className="flex min-h-0 flex-col gap-4 lg:col-span-5">
                  <Card className="shrink-0 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">环境白噪音声场</CardTitle>
                      <CardDescription className="text-xs">
                        原生音频实时合成柔和白噪，点击即可开启或关闭
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 gap-2.5 px-4 sm:grid-cols-3 lg:grid-cols-1">
                      {[
                        {
                          key: "rain",
                          title: "细雨白噪",
                          desc: "柔和中频雨幕，平复浮躁思绪",
                        },
                        {
                          key: "fire",
                          title: "壁炉暖火",
                          desc: "温暖低频包裹，适合夜间沉浸",
                        },
                        {
                          key: "cafe",
                          title: "静谧书咖",
                          desc: "适度环境白噪，激发创作灵感",
                        },
                      ].map((sound) => {
                        const active = activeSound === sound.key
                        return (
                          <Button
                            key={sound.key}
                            variant={active ? "default" : "outline"}
                            className="h-auto flex-col items-start gap-1 p-3 text-left"
                            onClick={() => handleToggleSound(sound.key)}
                          >
                            <span className="flex items-center gap-2 text-xs font-semibold">
                              <Volume2Icon data-icon="inline-start" />
                              {sound.title}
                            </span>
                            <span className="text-xs font-normal whitespace-normal opacity-80">
                              {sound.desc}
                            </span>
                          </Button>
                        )
                      })}
                    </CardContent>
                  </Card>

                  <Card className="min-h-0 flex-1 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">
                        待攻克事项速览队列
                      </CardTitle>
                      <CardDescription className="text-xs">
                        点击可直接设为当前专注目标，完成后直接勾选
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4">
                      {tasks
                        .filter((t) => !t.done)
                        .map((t) => (
                          <div
                            key={t.id}
                            className={cn(
                              "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors",
                              focusTaskId === String(t.id)
                                ? "border-primary bg-muted/60"
                                : "bg-background hover:bg-muted/40"
                            )}
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <Checkbox
                                checked={t.done}
                                onCheckedChange={() => handleToggleTask(t.id)}
                              />
                              <span className="truncate text-xs">{t.text}</span>
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {(t.focusSeconds ?? 0) > 0 && (
                                <Badge variant="secondary" className="tabular-nums">
                                  {formatFocusDuration(t.focusSeconds ?? 0)}
                                </Badge>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setFocusTaskId(String(t.id))}
                              >
                                <TargetIcon data-icon="inline-start" />
                                锁定
                              </Button>
                            </div>
                          </div>
                        ))}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* ================= 视图 2.5：数据统计（GitHub风格打卡百分比热力图 + 当日完成饼图与列表） ================= */}
            {activeView === "stats" && (
              <StatsView
                tasks={tasks}
                historyMap={historyMap}
                onJumpToFocus={() => setActiveView("focus")}
              />
            )}

            {/* ================= 视图 3：情绪树洞（左 8 列全高对话舱 + 右 4 列防内耗急救包） ================= */}
            {activeView === "companion" && (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="h-full min-h-0 gap-3 py-4 lg:col-span-8">
                  <CardHeader className="border-b px-5 pb-3">
                    <CardTitle className="text-sm">
                      情绪树洞与正向反馈
                    </CardTitle>
                    <CardDescription className="text-xs">
                      选择你当下喜欢的沟通语气，随时倾诉或获取鼓励
                    </CardDescription>
                    <CardAction>
                      <ToggleGroup
                        type="single"
                        variant="outline"
                        size="sm"
                        value={persona}
                        onValueChange={(val) => {
                          if (val) setPersona(val as PersonaKey)
                        }}
                      >
                        <ToggleGroupItem value="warm" className="text-xs">
                          温和共情
                        </ToggleGroupItem>
                        <ToggleGroupItem value="cheer" className="text-xs">
                          元气鼓励
                        </ToggleGroupItem>
                        <ToggleGroupItem value="calm" className="text-xs">
                          理性梳理
                        </ToggleGroupItem>
                      </ToggleGroup>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col gap-3 px-5">
                    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-xl border bg-muted/40 p-4">
                      {messages.map((msg) => (
                        <div
                          key={msg.id}
                          className={cn(
                            "max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed",
                            msg.role === "companion"
                              ? "self-start border bg-card text-card-foreground"
                              : "self-end bg-primary text-primary-foreground"
                          )}
                        >
                          {msg.text}
                        </div>
                      ))}
                      <div ref={chatEndRef} />
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          pushCompanionExchange(
                            "刚完成了一件小事，求肯定",
                            "praise"
                          )
                        }
                      >
                        <SparklesIcon data-icon="inline-start" />
                        刚完成了一件小事，求肯定
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          pushCompanionExchange("任务卡壳，有点烦躁", "stuck")
                        }
                      >
                        任务卡壳，有点烦躁
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          pushCompanionExchange(
                            "精力耗尽，完全不想动",
                            "tired"
                          )
                        }
                      >
                        精力耗尽，完全不想动
                      </Button>
                    </div>
                  </CardContent>

                  <CardFooter className="mt-auto gap-2 border-t px-5 pt-3">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSendChat()
                      }}
                      placeholder="写下此刻的想法、烦恼或今天做成的小事..."
                      className="flex-1"
                    />
                    <Button onClick={handleSendChat}>
                      <SendIcon data-icon="inline-start" />
                      发送
                    </Button>
                  </CardFooter>
                </Card>

                <div className="flex min-h-0 flex-col gap-4 lg:col-span-4">
                  <Card className="shrink-0 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">当下能量快照</CardTitle>
                      <CardDescription className="text-xs">
                        接纳自己的精力波动，顺势而为
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3 px-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          今日正向能量积累
                        </span>
                        <span className="font-semibold tabular-nums">
                          {energyPoints} pts
                        </span>
                      </div>
                      <Progress
                        value={Math.min(100, energyPoints)}
                        className="h-2"
                      />
                      <p className="rounded-lg border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                        {quote}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="min-h-0 flex-1 gap-3 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="text-sm">防内耗心理急救箱</CardTitle>
                      <CardDescription className="text-xs">
                        点击触发即时减压引导动作
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-4">
                      {[
                        {
                          title: "启动困难 · 3 分钟破冰法",
                          desc: "告诉自己只做 3 分钟，3 分钟后随时允许停下。",
                          type: "stuck" as const,
                        },
                        {
                          title: "完美主义卡壳 · 粗糙草稿原则",
                          desc: "先写出 60 分的半成品，有东西改远比对着白纸容易。",
                          type: "stuck" as const,
                        },
                        {
                          title: "电量告急 · 无负罪感充电许可",
                          desc: "主动休息是主动掌控节奏，不是偷懒。",
                          type: "tired" as const,
                        },
                        {
                          title: "自我肯定 · 放大今日微小成果",
                          desc: "哪怕只回复了一封消息，也是在向前推进。",
                          type: "praise" as const,
                        },
                      ].map((kit) => (
                        <button
                          key={kit.title}
                          type="button"
                          onClick={() =>
                            pushCompanionExchange(kit.title, kit.type)
                          }
                          className="flex flex-col gap-1 rounded-xl border bg-background p-3 text-left transition-colors hover:bg-muted/60"
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold">
                            <HeartHandshakeIcon className="size-3.5 text-muted-foreground" />
                            {kit.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {kit.desc}
                          </span>
                        </button>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* ================= 视图 4：微光与复盘（全屏三栏等高：微光夹 + 结业单 + 节律与关怀打卡） ================= */}
            {activeView === "reflection" && (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
                {/* 左栏：日常微光收集夹 */}
                <Card className="h-full min-h-0 gap-3 py-4">
                  <CardHeader className="px-4">
                    <CardTitle className="text-sm">日常微光收集夹</CardTitle>
                    <CardDescription className="text-xs">
                      记录微小但确定的快乐，低谷时随机翻阅回血
                    </CardDescription>
                    <CardAction>
                      <Badge variant="secondary">{wins.length}</Badge>
                    </CardAction>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col gap-3 px-4">
                    <div className="flex min-h-24 shrink-0 items-center justify-center rounded-xl border bg-muted/50 p-4 text-center text-sm leading-relaxed">
                      “{featuredWin}”
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <Input
                        value={winInput}
                        onChange={(e) => setWinInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddWin()
                        }}
                        placeholder="记下一件开心或有成就感的小事..."
                        className="flex-1"
                      />
                      <Button onClick={handleAddWin}>存入</Button>
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pt-1">
                      {wins.map((w, idx) => (
                        <div
                          key={`${idx}-${w.slice(0, 6)}`}
                          className="rounded-lg border bg-background px-3 py-2 text-xs leading-relaxed text-muted-foreground"
                        >
                          {w}
                        </div>
                      ))}
                    </div>
                  </CardContent>

                  <CardFooter className="mt-auto border-t px-4 pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={handleShuffleWin}
                    >
                      <ShuffleIcon data-icon="inline-start" />
                      随机抽取一条过往微光
                    </Button>
                  </CardFooter>
                </Card>

                {/* 中栏：今日结业清单 */}
                <Card className="h-full min-h-0 gap-3 py-4">
                  <CardHeader className="px-4">
                    <CardTitle className="text-sm">
                      今日结业清单 (Done List)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      把目光从“还没做完”收回来，看看今天已经做成了这些
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col px-4">
                    <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-xl border border-dashed bg-muted/40 p-4">
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {new Date().toLocaleDateString("zh-CN")} · 今日结业记录
                      </span>
                      <Separator />
                      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto text-sm">
                        {allDoneTasks.length > 0 ? (
                          allDoneTasks.map((t) => (
                            <li key={t.id} className="flex items-start gap-2">
                              <Badge variant="secondary" className="shrink-0">
                                ✓
                              </Badge>
                              <span className="leading-snug">{t.text}</span>
                            </li>
                          ))
                        ) : (
                          <li className="text-muted-foreground">
                            今日稳住了个人情绪与休整节奏
                          </li>
                        )}
                      </ul>
                    </div>
                  </CardContent>

                  <CardFooter className="mt-auto justify-between border-t px-4 pt-3 text-xs font-semibold">
                    <span>累计完成 {allDoneTasks.length} 项事项</span>
                    <span className="tabular-nums">
                      正向能量 {energyPoints} pts
                    </span>
                  </CardFooter>
                </Card>

                {/* 右栏：身心节律与自我关怀微习惯 */}
                <Card className="h-full min-h-0 gap-3 py-4">
                  <CardHeader className="px-4">
                    <CardTitle className="text-sm">
                      身心节律与自我关怀
                    </CardTitle>
                    <CardDescription className="text-xs">
                      效率之外，别忘了照顾好努力工作的自己
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4">
                    <div className="flex flex-col gap-2 rounded-xl border bg-muted/30 p-3.5">
                      <span className="text-xs font-medium text-muted-foreground">
                        本周专注能量分布
                      </span>
                      <div className="flex h-24 items-end gap-2 pt-2">
                        {[
                          { day: "周一", h: "h-[50%]", cls: "bg-chart-1" },
                          { day: "周二", h: "h-[70%]", cls: "bg-chart-2" },
                          { day: "周三", h: "h-[60%]", cls: "bg-chart-3" },
                          { day: "周四", h: "h-[85%]", cls: "bg-chart-4" },
                          { day: "今日", h: "h-full", cls: "bg-chart-5" },
                        ].map((bar) => (
                          <div
                            key={bar.day}
                            className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                          >
                            <div
                              className={cn("w-full rounded-md", bar.h, bar.cls)}
                            />
                            <span className="text-xs text-muted-foreground">
                              {bar.day}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        今日温和自我关怀清单
                      </span>
                      {SELF_CARE_HABITS.map((habit) => {
                        const checked = Boolean(checkedHabits[habit.id])
                        return (
                          <div
                            key={habit.id}
                            className="flex items-center gap-2.5 rounded-lg border bg-background px-3 py-2.5"
                          >
                            <Checkbox
                              checked={checked}
                              onCheckedChange={() =>
                                setCheckedHabits((prev) => ({
                                  ...prev,
                                  [habit.id]: !checked,
                                }))
                              }
                            />
                            <span
                              className={cn(
                                "text-xs",
                                checked && "line-through text-muted-foreground"
                              )}
                            >
                              {habit.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </CardContent>

                  <CardFooter className="mt-auto border-t px-4 pt-3 text-xs text-muted-foreground">
                    规律作息与情绪平稳，是最长久的生产力
                  </CardFooter>
                </Card>
              </div>
            )}

            {/* ================= 视图 5：快捷导航（左 8 列工具矩阵 + 右 4 列全高随手便签板） ================= */}
            {activeView === "launchpad" && (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-12">
                <Card className="h-full min-h-0 gap-3 py-4 lg:col-span-8">
                  <CardHeader className="px-5">
                    <CardTitle className="text-sm">
                      常用工作流快捷入口
                    </CardTitle>
                    <CardDescription className="text-xs">
                      集中收纳高频站点与工具，保持工作流不断裂
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col gap-4 px-5">
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Input
                        value={linkName}
                        onChange={(e) => setLinkName(e.target.value)}
                        placeholder="入口名称 (如 GitHub)"
                        className="w-44"
                      />
                      <Input
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleAddLink()
                        }}
                        placeholder="链接地址 (如 https://github.com)"
                        className="min-w-[200px] flex-1"
                      />
                      <Button onClick={handleAddLink}>
                        <PlusIcon data-icon="inline-start" />
                        添加入口
                      </Button>
                    </div>

                    <div className="grid min-h-0 flex-1 auto-rows-max grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                      {links.map((item) => (
                        <a
                          key={item.id}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-3 rounded-xl border bg-background p-4 transition-colors hover:bg-muted/60"
                        >
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="truncate text-sm font-semibold">
                              {item.name}
                            </span>
                            <span className="truncate text-xs text-muted-foreground">
                              {item.desc}
                            </span>
                          </div>
                          <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
                        </a>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="h-full min-h-0 gap-3 py-4 lg:col-span-4">
                  <CardHeader className="px-4">
                    <CardTitle className="text-sm">
                      随手闪念便签板 (Scratchpad)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      临时草稿、会议纪要或灵感碎片，自动实时保存
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="flex min-h-0 flex-1 flex-col px-4">
                    <textarea
                      value={scratchpad}
                      onChange={(e) => setScratchpad(e.target.value)}
                      placeholder="在这里随手记录任何临时内容..."
                      className="min-h-0 w-full flex-1 resize-none rounded-xl border border-input bg-muted/30 p-3.5 text-sm leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40"
                    />
                  </CardContent>

                  <CardFooter className="mt-auto justify-between border-t px-4 pt-3 text-xs text-muted-foreground">
                    <span>已自动保存至本地</span>
                    <span className="tabular-nums">{scratchpad.length} 字</span>
                  </CardFooter>
                </Card>
              </div>
            )}
          </main>
        </SidebarInset>
      </SidebarProvider>

      <CatPet growthPoints={taskGrowthPoints} />

      <FloatingStickyNotes
        notes={stickyNotes}
        onUpdateNote={handleUpdateStickyNote}
        onFocusNote={handleFocusStickyNote}
        onAddNote={handleAddStickyNote}
        onCloseNote={handleCloseStickyNote}
        onDeleteNote={handleDeleteStickyNote}
      />
    </TooltipProvider>
  )
}
