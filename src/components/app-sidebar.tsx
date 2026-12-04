import {
  CheckSquareIcon,
  CompassIcon,
  MessageSquareHeartIcon,
  MoonIcon,
  PieChartIcon,
  SparklesIcon,
  SunIcon,
  TimerIcon,
} from "lucide-react"

import {
  getStageLabel,
  resolvePetProgress,
} from "@/components/CatPet"
import { Progress } from "@/components/ui/progress"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { ViewKey } from "@/types/workbench"

interface AppSidebarProps {
  activeView: ViewKey
  onSelectView: (view: ViewKey) => void
  undoneCount: number
  winCount: number
  growthPoints: number
  quote: string
  onInteractPet: () => void
  theme: "light" | "dark"
  onThemeChange: (mode: "light" | "dark") => void
}

const NAV_ITEMS: Array<{
  key: ViewKey
  label: string
  icon: typeof CheckSquareIcon
}> = [
  { key: "tasks", label: "任务执行", icon: CheckSquareIcon },
  { key: "focus", label: "心流专注", icon: TimerIcon },
  { key: "stats", label: "数据统计", icon: PieChartIcon },
  { key: "companion", label: "情绪树洞", icon: MessageSquareHeartIcon },
  { key: "reflection", label: "微光与复盘", icon: SparklesIcon },
  { key: "launchpad", label: "快捷导航", icon: CompassIcon },
]

export function AppSidebar({
  activeView,
  onSelectView,
  undoneCount,
  winCount,
  growthPoints,
  quote,
  onInteractPet,
  theme,
  onThemeChange,
}: AppSidebarProps) {
  const petProg = resolvePetProgress(growthPoints)
  const levelPct = Math.min(
    100,
    Math.round((petProg.levelProgressExp / petProg.nextLevelNeed) * 100)
  )

  return (
    <Sidebar collapsible="icon" data-cat-ignore>
      <SidebarHeader className="p-3">
        <div className="flex items-center gap-2.5 px-1 py-1">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
            W
          </div>
          <div className="flex flex-col truncate group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold tracking-tight">
              拾光工作台
            </span>
            <span className="truncate text-xs text-muted-foreground">
              效率 · 秩序 · 情绪回响
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>工作空间</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.key}>
                    <SidebarMenuButton
                      isActive={activeView === item.key}
                      tooltip={item.label}
                      onClick={() => onSelectView(item.key)}
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                    {item.key === "tasks" && undoneCount > 0 && (
                      <SidebarMenuBadge>{undoneCount}</SidebarMenuBadge>
                    )}
                    {item.key === "reflection" && winCount > 0 && (
                      <SidebarMenuBadge>{winCount}</SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="flex flex-col gap-2.5 p-3 group-data-[collapsible=icon]:hidden">
        <button
          type="button"
          onClick={onInteractPet}
          title="点击让桌面玩偶打招呼"
          className="flex flex-col gap-2 rounded-xl border bg-card p-3 text-left text-card-foreground transition-colors hover:border-ring"
        >
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-sidebar-primary" />
              Lv.{petProg.level} · {getStageLabel(petProg.stage)}
            </span>
            <span className="text-muted-foreground tabular-nums">
              成长值 {petProg.totalGrowth}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {quote}
          </p>
          <div className="flex flex-col gap-1">
            <Progress value={levelPct} className="h-1.5" />
            <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>本级 {petProg.levelProgressExp} / {petProg.nextLevelNeed}</span>
              {petProg.nextStageTarget ? (
                <span>
                  距{petProg.nextStageTarget.label}差{" "}
                  {petProg.nextStageTarget.remainPoints}
                </span>
              ) : (
                <span>传奇主厨</span>
              )}
            </div>
          </div>
        </button>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={theme}
          onValueChange={(val) => {
            if (val === "light" || val === "dark") onThemeChange(val)
          }}
          className="w-full"
        >
          <ToggleGroupItem value="light" className="flex-1 gap-1.5 text-xs">
            <SunIcon />
            浅色
          </ToggleGroupItem>
          <ToggleGroupItem value="dark" className="flex-1 gap-1.5 text-xs">
            <MoonIcon />
            深色
          </ToggleGroupItem>
        </ToggleGroup>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
