import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical, X } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { useWidgets } from '../../../state/widgets'
import type { WidgetConfigs } from '../defs'
import type { WidgetProps } from '../registry'
import { addTask, clearDone, editTask, moveTask, removeTask, toggleTask } from './tasks'

type Tasks = WidgetConfigs['tasks']

/** The small size has room for three rows; the larger ones scroll. */
const VISIBLE = { small: 3, medium: Infinity, large: Infinity }

const SAMPLE: Tasks = {
  title: 'Tasks',
  items: [
    { id: 's1', text: 'Plan the week', done: true },
    { id: 's2', text: 'Reply to emails', done: false },
    { id: 's3', text: 'Book flights', done: false },
    { id: 's4', text: 'Buy groceries', done: false },
  ],
}

const nameOf = (c: Tasks, id: unknown) => c.items.find((item) => item.id === id)?.text ?? 'task'

function Row({
  item,
  editing,
  onToggle,
  onEdit,
  onCommit,
  onDelete,
}: {
  item: Tasks['items'][number]
  editing: boolean
  onToggle: () => void
  onEdit: () => void
  onCommit: (text: string | null) => void
  onDelete: () => void
}) {
  const discard = useRef(false)
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id })
  const onTextKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault()
      onEdit()
    }
  }
  const onRowKey = (event: KeyboardEvent) => {
    if (event.repeat) return
    if ((event.key === 'Delete' || event.key === 'Backspace') && !(event.target as Element).closest('input')) {
      event.preventDefault()
      onDelete()
    }
  }
  return (
    <li
      ref={setNodeRef}
      className="tasks-row"
      data-task-id={item.id}
      onKeyDown={onRowKey}
      data-done={item.done ? '' : undefined}
      data-dragging={isDragging ? '' : undefined}
      // Rows only move up and down the list.
      style={{ transform: CSS.Transform.toString(transform && { ...transform, x: 0 }), transition }}
    >
      <input type="checkbox" className="tasks-check" data-no-drag checked={item.done} onChange={onToggle} aria-label={item.text} />
      {editing ? (
        <input
          className="tasks-input"
          data-no-drag
          autoFocus
          aria-label={`Edit ${item.text}`}
          defaultValue={item.text}
          maxLength={200}
          onFocus={(e) => {
            discard.current = false
            e.currentTarget.select()
          }}
          onBlur={(e) => onCommit(discard.current ? null : e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
            else if (e.key === 'Escape') {
              discard.current = true
              e.currentTarget.blur()
            }
          }}
        />
      ) : (
        <button type="button" className="tasks-text" data-no-drag onDoubleClick={onEdit} onKeyDown={onTextKey} aria-label={`${item.text}, press Enter to edit`}>
          {item.text}
        </button>
      )}
      <button type="button" className="tasks-delete" data-no-drag onClick={onDelete} aria-label={`Delete ${item.text}`}>
        <X aria-hidden />
      </button>
      <button type="button" className="tasks-grip" data-no-drag aria-label={`Reorder ${item.text}`} {...attributes} {...listeners}>
        <GripVertical aria-hidden />
      </button>
    </li>
  )
}

export function TasksWidget({ widget, size, preview }: WidgetProps<'tasks'>) {
  const config = preview ? SAMPLE : widget.config
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [status, setStatus] = useState('')
  const listRef = useRef<HTMLUListElement>(null)
  const addRef = useRef<HTMLInputElement>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // The span does not depend on the tasks, so skip configureWidget's refit.
  const save = (next: Tasks) => {
    if (!preview && next !== config) useWidgets.getState().update(widget.id, { config: next })
  }

  const shown = config.items.slice(0, VISIBLE[size])
  const left = config.items.filter((item) => !item.done).length
  const hidden = config.items.length - shown.length

  const deleteTask = (id: string) => {
    const at = shown.findIndex((item) => item.id === id)
    const next = shown[at + 1] ?? shown[at - 1]
    save(removeTask(config, id))
    const message = `Deleted ${nameOf(config, id)}`
    setStatus('')
    requestAnimationFrame(() => {
      setStatus(message)
      const row = next && listRef.current?.querySelector(`[data-task-id="${next.id}"] .tasks-check`)
      ;((row as HTMLElement | null) ?? addRef.current)?.focus()
    })
  }

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return
    save(
      moveTask(
        config,
        config.items.findIndex((item) => item.id === active.id),
        config.items.findIndex((item) => item.id === over.id),
      ),
    )
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(config, active.id)}. Use the arrow keys to move it, Space to drop.`,
    onDragOver: ({ active, over }) => (over ? `${nameOf(config, active.id)} is over position ${config.items.findIndex((item) => item.id === over.id) + 1} of ${config.items.length}.` : undefined),
    onDragEnd: ({ active, over }) => (over ? `${nameOf(config, active.id)} moved to position ${config.items.findIndex((item) => item.id === over.id) + 1} of ${config.items.length}.` : `${nameOf(config, active.id)} dropped.`),
    onDragCancel: ({ active }) => `Move of ${nameOf(config, active.id)} cancelled.`,
  }

  return (
    <div className="tasks" data-size={size} role="group" aria-label={`${config.title}, ${left} remaining`} inert={preview}>
      <header className="tasks-head">
        <input
          className="tasks-title"
          data-no-drag
          aria-label="List title"
          value={config.title}
          maxLength={80}
          readOnly={preview}
          onChange={(e) => save({ ...config, title: e.target.value })}
        />
        {config.items.some((item) => item.done) && !preview && (
          <button type="button" className="tasks-clear" data-no-drag onClick={() => save(clearDone(config))} aria-label="Clear Completed">
            Clear
          </button>
        )}
        <span className="tasks-count" aria-hidden>
          {left}
        </span>
      </header>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements, screenReaderInstructions: { draggable: 'Press Space on the grip to pick up a task, the arrow keys to move it, and Space to drop it.' } }}
      >
        <SortableContext items={shown.map((item) => item.id)} strategy={verticalListSortingStrategy}>
          <ul ref={listRef} className="tasks-list" data-no-drag>
            {shown.map((item) => (
              <Row
                key={item.id}
                item={item}
                editing={editing === item.id}
                onToggle={() => save(toggleTask(config, item.id))}
                onEdit={() => setEditing(item.id)}
                onDelete={() => deleteTask(item.id)}
                onCommit={(text) => {
                  setEditing(null)
                  if (text !== null) save(editTask(config, item.id, text))
                }}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <span className="sr-only" role="status">
        {status}
      </span>
      {hidden > 0 && <div className="tasks-more">+{hidden} more</div>}
      {!preview && (
        <input
          ref={addRef}
          className="tasks-add"
          data-no-drag
          aria-label="Add task"
          placeholder="Add task"
          value={draft}
          maxLength={200}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing || !draft.trim()) return
            save(addTask(config, draft))
            setDraft('')
          }}
        />
      )}
    </div>
  )
}
