import { createFileRoute, Link } from '@tanstack/react-router'
import { FolderOpen, Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { z } from 'zod'
import type { Book } from '@bookpoolcontexts/common'
import { Button } from '@/components/ui/button'
import { BookEditModal } from '@/features/books/components/BookEditModal'
import { BookList } from '@/features/books/components/BookList'
import { BookRegistrationModal } from '@/features/books/components/BookRegistrationModal'
import { ShareGroupButton } from '@/features/groups/components/ShareGroupButton'
import { useGroups } from '@/features/groups/hooks/useGroups'
import { useTags } from '@/features/tags/hooks/useTags'
import { useDisclosure } from '@/hooks/useDisclosure'
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut'

export const Route = createFileRoute('/_authed/')({
  validateSearch: z.object({ tag: z.string().optional(), group: z.string().optional() }),
  component: HomePage,
})

function HomePage() {
  const { tag, group } = Route.useSearch()
  const { tags } = useTags()
  const { groups } = useGroups()
  const { isOpen: isCreateOpen, open: openCreate, close: closeCreate } = useDisclosure()
  const { isOpen: isEditOpen, open: openEdit, close: closeEdit } = useDisclosure()
  const [selectedBook, setSelectedBook] = useState<Book | null>(null)

  // search param は label のみを持つため、Group entity を label 一致で引き直す。
  // 同名 label のグループが複数ある場合は最初の 1 件を使う。
  const selectedGroup = group ? (groups.find((g) => g.label === group) ?? null) : null

  useKeyboardShortcut(
    'c',
    useCallback(
      (e) => {
        if (isCreateOpen) return
        e.preventDefault()
        openCreate()
      },
      [isCreateOpen, openCreate],
    ),
  )

  const handleClickBook = (book: Book): void => {
    setSelectedBook(book)
    openEdit()
  }

  const handleCreateSuccess = (): void => {
    closeCreate()
  }

  const handleEditSuccess = (): void => {
    closeEdit()
    setSelectedBook(null)
  }

  const handleEditClose = (): void => {
    closeEdit()
    setSelectedBook(null)
  }

  return (
    <main className="pb-8 pt-4">
      {group ? (
        <header className="mb-4 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <FolderOpen className="h-5 w-5 shrink-0 text-muted-foreground" />
            <h1 className="truncate text-lg font-semibold">{group}</h1>
          </div>
          {selectedGroup && <ShareGroupButton group={selectedGroup} />}
        </header>
      ) : (
        <nav className="mb-4 flex gap-2 overflow-x-auto">
          <Link
            to="/"
            search={{}}
            className={`shrink-0 rounded-full border px-3 py-1 text-sm transition-colors ${
              !tag
                ? 'bg-primary text-primary-foreground'
                : 'bg-background text-muted-foreground hover:bg-accent'
            }`}
          >
            すべて
          </Link>
          {tags.map((t) => (
            <Link
              key={t.tagId}
              to="/"
              search={{ tag: t.label }}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-3 pr-1.5 text-sm transition-colors ${
                tag === t.label
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background text-muted-foreground hover:bg-accent'
              }`}
            >
              #{t.label}
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-medium ${
                  tag === t.label
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {t.count > 99 ? '99+' : t.count}
              </span>
            </Link>
          ))}
        </nav>
      )}

      {/* フィルタを切り替えたら取得件数を初期化するため key で再マウントさせる */}
      <BookList
        key={tag ? `tag:${tag}` : group ? `group:${group}` : 'all'}
        tag={tag}
        group={group}
        onClickBook={handleClickBook}
      />

      <Button
        className="fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full shadow-lg"
        onClick={openCreate}
      >
        <Plus className="h-6 w-6" />
      </Button>

      <BookRegistrationModal
        isOpen={isCreateOpen}
        onClose={closeCreate}
        onSuccess={handleCreateSuccess}
      />

      {selectedBook && (
        <BookEditModal
          isOpen={isEditOpen}
          onClose={handleEditClose}
          onSuccess={handleEditSuccess}
          book={selectedBook}
        />
      )}
    </main>
  )
}
