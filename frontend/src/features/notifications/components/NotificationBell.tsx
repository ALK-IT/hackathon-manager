import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Spinner } from '../../../components/ui'
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notificationsApi'
import type { Notification } from '../types'

const dateFormatter = new Intl.DateTimeFormat('pl-PL', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function NotificationBell() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const activeController = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true

    async function load() {
      activeController.current?.abort()
      const controller = new AbortController()
      activeController.current = controller
      try {
        const result = await getNotifications(controller.signal)
        if (!active) return
        setNotifications(result.items)
        setUnreadCount(result.unread_count)
        setError(null)
      } catch (requestError) {
        if (
          active &&
          !(requestError instanceof DOMException && requestError.name === 'AbortError')
        ) {
          setError('Nie udało się pobrać powiadomień.')
        }
      } finally {
        if (active && !controller.signal.aborted) setIsLoading(false)
      }
    }

    function handleFocus() {
      setIsLoading(true)
      void load()
    }

    void load()
    window.addEventListener('focus', handleFocus)
    return () => {
      active = false
      activeController.current?.abort()
      window.removeEventListener('focus', handleFocus)
    }
  }, [])

  async function openNotification(notification: Notification) {
    if (!notification.read_at) {
      setNotifications((items) =>
        items.map((item) =>
          item.public_id === notification.public_id
            ? { ...item, read_at: new Date().toISOString() }
            : item,
        ),
      )
      setUnreadCount((count) => Math.max(0, count - 1))
      try {
        await markNotificationRead(notification.public_id)
      } catch {
        setError('Nie udało się oznaczyć powiadomienia jako przeczytane.')
      }
    }

    setIsOpen(false)
    if (notification.target_url) navigate(notification.target_url)
  }

  async function markAllRead() {
    try {
      await markAllNotificationsRead()
      const readAt = new Date().toISOString()
      setNotifications((items) => items.map((item) => ({ ...item, read_at: item.read_at ?? readAt })))
      setUnreadCount(0)
      setError(null)
    } catch {
      setError('Nie udało się oznaczyć wszystkich powiadomień jako przeczytane.')
    }
  }

  return (
    <div className="relative">
      <button
        className="relative grid size-10 place-items-center rounded-full border border-border bg-card p-0 text-lg transition-colors hover:border-primary/40 hover:bg-accent"
        type="button"
        aria-label={`Powiadomienia, nieprzeczytane: ${unreadCount}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-card bg-destructive px-[3px] text-[10px] font-extrabold text-destructive-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          className="absolute right-0 top-[calc(100%+10px)] z-20 box-border max-h-[min(520px,calc(100vh-100px))] w-[min(390px,calc(100vw-32px))] overflow-auto rounded-xl border border-border bg-card shadow-xl"
          aria-label="Powiadomienia"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold">Powiadomienia</h2>
            {unreadCount > 0 && (
              <Button type="button" variant="ghost" onClick={() => void markAllRead()}>
                Oznacz wszystkie
              </Button>
            )}
          </div>
          {isLoading && (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
              <Spinner /> Pobieranie…
            </div>
          )}
          {error && (
            <p className="px-4 py-3 text-sm text-destructive" role="alert">{error}</p>
          )}
          {!isLoading && notifications.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">Nie masz jeszcze powiadomień.</p>
          )}
          <div>
            {notifications.map((notification) => (
              <button
                className={`grid w-full gap-1.5 border-b border-border bg-card px-4 py-4 text-left leading-snug transition-colors hover:bg-accent${notification.read_at ? '' : ' bg-primary/5'}`}
                type="button"
                key={notification.public_id}
                onClick={() => void openNotification(notification)}
              >
                <span className="flex items-center justify-between gap-2">
                  <strong className="text-sm">{notification.title}</strong>
                  {!notification.read_at && (
                    <span
                      className="mt-1.5 size-2 shrink-0 rounded-full bg-primary"
                      aria-label="Nieprzeczytane"
                    />
                  )}
                </span>
                <span className="text-sm text-muted-foreground">{notification.message}</span>
                <time className="text-xs text-muted-foreground" dateTime={notification.created_at}>
                  {dateFormatter.format(new Date(notification.created_at))}
                </time>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
