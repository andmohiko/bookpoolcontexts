import type { Book } from '@bookpoolcontexts/common'
import { useCallback, useRef } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { BookCard } from '@/features/books/components/BookCard'
import { useBooks } from '@/features/books/hooks/useBooks'
import { useHideReadBooks } from '@/hooks/useHideReadBooks'

const GRID_CLASS_NAME =
  'grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'

type BookListProps = {
  tag?: string
  group?: string
  onClickBook: (book: Book) => void
}

export const BookList = ({ tag, group, onClickBook }: BookListProps) => {
  const { books, isLoading, hasMore, loadMore } = useBooks({ tag, group })
  const { hideReadBooks } = useHideReadBooks()
  const observerRef = useRef<IntersectionObserver | null>(null)

  /**
   * 一覧末尾の目印が画面に入ったら次のページを取得する。
   *
   * 目印はローディング中や打ち切り後には描画されないため、
   * useEffect ではなく ref コールバックで要素の出入りに合わせて監視を張り替える。
   */
  const sentinelRef = useCallback(
    (node: HTMLDivElement | null): void => {
      observerRef.current?.disconnect()
      if (!node) return

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) void loadMore()
        },
        // 画面に入り切る手前で取得を始めて読み込みの待ちを減らす
        { rootMargin: '200px' },
      )
      observer.observe(node)
      observerRef.current = observer
    },
    [loadMore],
  )

  const visibleBooks = hideReadBooks
    ? books.filter((b) => !b.isRead)
    : books

  if (isLoading) {
    return (
      <div className={GRID_CLASS_NAME}>
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton
            key={`skeleton-${i.toString()}`}
            className="aspect-[4/5] w-full rounded-lg"
          />
        ))}
      </div>
    )
  }

  // 読了済みを隠して 0 件になった場合は続きを読み進めるため、空表示は打ち切り後のみ
  if (visibleBooks.length === 0 && !hasMore) {
    return (
      <p className="py-12 text-center text-sm text-muted-foreground">
        本が登録されていません
      </p>
    )
  }

  return (
    <>
      <div className={GRID_CLASS_NAME}>
        {visibleBooks.map((book) => (
          <BookCard key={book.bookId} book={book} onClick={onClickBook} />
        ))}
      </div>

      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center py-8">
          <Spinner className="size-6 text-muted-foreground" />
        </div>
      )}
    </>
  )
}
