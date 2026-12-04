import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cn } from "cn"
import { GripHorizontalIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"

export interface StickyNoteItem {
  id: string
  x: number
  y: number
  width: number
  height: number
  content: string
  open: boolean
  z: number
}

type ResizeDirection = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw"

const MIN_WIDTH = 220
const MIN_HEIGHT = 160

const DIRECTION_CURSOR: Record<ResizeDirection, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
}

interface FloatingStickyNotesProps {
  notes: StickyNoteItem[]
  onUpdateNote: (id: string, patch: Partial<StickyNoteItem>) => void
  onFocusNote: (id: string) => void
  onAddNote: () => void
  onCloseNote: (id: string) => void
  onDeleteNote: (id: string) => void
}

export function FloatingStickyNotes({
  notes,
  onUpdateNote,
  onFocusNote,
  onAddNote,
  onCloseNote,
  onDeleteNote,
}: FloatingStickyNotesProps) {
  const interactionRef = useRef<{
    mode: "move" | "resize"
    id: string
    dir?: ResizeDirection
    startMouseX: number
    startMouseY: number
    startX: number
    startY: number
    startW: number
    startH: number
  } | null>(null)

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const current = interactionRef.current
      if (!current) return

      const dx = e.clientX - current.startMouseX
      const dy = e.clientY - current.startMouseY

      if (current.mode === "move") {
        const maxX = Math.max(0, window.innerWidth - 64)
        const maxY = Math.max(0, window.innerHeight - 40)
        const nextX = Math.min(maxX, Math.max(-current.startW + 80, current.startX + dx))
        const nextY = Math.min(maxY, Math.max(0, current.startY + dy))
        onUpdateNote(current.id, { x: nextX, y: nextY })
        return
      }

      if (current.mode === "resize" && current.dir) {
        const dir = current.dir
        const rightEdge = current.startX + current.startW
        const bottomEdge = current.startY + current.startH

        let nextW = current.startW
        let nextH = current.startH
        let nextX = current.startX
        let nextY = current.startY

        if (dir.includes("e")) {
          nextW = Math.max(MIN_WIDTH, current.startW + dx)
        }
        if (dir.includes("w")) {
          const clampedLeft = Math.min(
            rightEdge - MIN_WIDTH,
            current.startX + dx
          )
          nextX = clampedLeft
          nextW = rightEdge - clampedLeft
        }
        if (dir.includes("s")) {
          nextH = Math.max(MIN_HEIGHT, current.startH + dy)
        }
        if (dir.includes("n")) {
          const clampedTop = Math.min(
            bottomEdge - MIN_HEIGHT,
            Math.max(0, current.startY + dy)
          )
          nextY = clampedTop
          nextH = bottomEdge - clampedTop
        }

        onUpdateNote(current.id, {
          x: nextX,
          y: nextY,
          width: nextW,
          height: nextH,
        })
      }
    }

    const handlePointerUp = () => {
      if (!interactionRef.current) return
      interactionRef.current = null
      document.body.style.userSelect = ""
      document.body.style.cursor = ""
    }

    window.addEventListener("pointermove", handlePointerMove)
    window.addEventListener("pointerup", handlePointerUp)
    window.addEventListener("pointercancel", handlePointerUp)
    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      window.removeEventListener("pointerup", handlePointerUp)
      window.removeEventListener("pointercancel", handlePointerUp)
    }
  }, [onUpdateNote])

  const openNotes = notes.filter((n) => n.open)
  if (openNotes.length === 0) return null

  const startMove = (e: React.PointerEvent, note: StickyNoteItem) => {
    if (e.button !== 0) return
    e.preventDefault()
    onFocusNote(note.id)
    interactionRef.current = {
      mode: "move",
      id: note.id,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: note.x,
      startY: note.y,
      startW: note.width,
      startH: note.height,
    }
    document.body.style.userSelect = "none"
    document.body.style.cursor = "grabbing"
  }

  const startResize = (
    e: React.PointerEvent,
    note: StickyNoteItem,
    dir: ResizeDirection
  ) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    onFocusNote(note.id)
    interactionRef.current = {
      mode: "resize",
      id: note.id,
      dir,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startX: note.x,
      startY: note.y,
      startW: note.width,
      startH: note.height,
    }
    document.body.style.userSelect = "none"
    document.body.style.cursor = DIRECTION_CURSOR[dir]
  }

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[9999]" data-cat-ignore>
      {openNotes.map((note, idx) => (
        <div
          key={note.id}
          onPointerDown={() => onFocusNote(note.id)}
          style={{
            left: `${note.x}px`,
            top: `${note.y}px`,
            width: `${note.width}px`,
            height: `${note.height}px`,
            zIndex: 9999 + note.z,
          }}
          className={cn(
            "pointer-events-auto fixed flex flex-col rounded-xl border bg-popover text-popover-foreground shadow-2xl ring-1 ring-border/50"
          )}
        >
          {/* 四条边缘拖动缩放热区 (同桌面软件窗口边缘缩放体验) */}
          <div
            onPointerDown={(e) => startResize(e, note, "n")}
            className="absolute -top-1.5 right-2.5 left-2.5 z-20 h-3 cursor-ns-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "s")}
            className="absolute right-2.5 -bottom-1.5 left-2.5 z-20 h-3 cursor-ns-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "w")}
            className="absolute top-2.5 bottom-2.5 -left-1.5 z-20 w-3 cursor-ew-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "e")}
            className="absolute top-2.5 -right-1.5 bottom-2.5 z-20 w-3 cursor-ew-resize"
          />

          {/* 四个角落对角线缩放热区 */}
          <div
            onPointerDown={(e) => startResize(e, note, "nw")}
            className="absolute -top-1.5 -left-1.5 z-30 size-4 cursor-nwse-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "ne")}
            className="absolute -top-1.5 -right-1.5 z-30 size-4 cursor-nesw-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "sw")}
            className="absolute -bottom-1.5 -left-1.5 z-30 size-4 cursor-nesw-resize"
          />
          <div
            onPointerDown={(e) => startResize(e, note, "se")}
            className="absolute -right-1.5 -bottom-1.5 z-30 size-4 cursor-nwse-resize"
          />

          {/* 顶部拖拽标题栏 */}
          <div
            onPointerDown={(e) => startMove(e, note)}
            className="flex shrink-0 cursor-grab items-center justify-between rounded-t-xl border-b bg-muted/60 px-2.5 py-1.5 select-none active:cursor-grabbing"
          >
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <GripHorizontalIcon className="size-3.5" />
              <span>便签 {openNotes.length > 1 ? idx + 1 : ""}</span>
            </div>

            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center gap-0.5"
            >
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={onAddNote}
                aria-label="新建便签"
                title="新建便签"
              >
                <PlusIcon />
              </Button>
              {notes.length > 1 && (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => onDeleteNote(note.id)}
                  aria-label="删除此便签"
                  title="删除此便签"
                >
                  <Trash2Icon />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={() => onCloseNote(note.id)}
                aria-label="关闭便签"
                title="关闭便签"
              >
                <XIcon />
              </Button>
            </div>
          </div>

          {/* 便签自由输入主体 */}
          <textarea
            value={note.content}
            onChange={(e) => onUpdateNote(note.id, { content: e.target.value })}
            placeholder="随手记下待办、灵感或临时备忘..."
            className="min-h-0 w-full flex-1 resize-none bg-transparent p-3.5 text-sm leading-relaxed text-popover-foreground outline-none placeholder:text-muted-foreground"
          />

          {/* 底部轻量状态条 */}
          <div className="flex shrink-0 items-center justify-between px-3 py-1.5 text-xs text-muted-foreground/70 select-none">
            <span>边缘可拖动缩放</span>
            <span className="tabular-nums">{note.content.length} 字</span>
          </div>
        </div>
      ))}
    </div>,
    document.body
  )
}
