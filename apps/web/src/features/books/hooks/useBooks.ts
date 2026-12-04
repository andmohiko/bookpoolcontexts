import type { Book } from '@bookpoolcontexts/common'
import type { DocumentSnapshot } from 'firebase/firestore'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  fetchBooksByGroupOperation,
  fetchBooksByTagOperation,
  fetchBooksOperation,
  subscribeBooksByGroupOperation,
  subscribeBooksByTagOperation,
  subscribeBooksOperation,
} from '@/infrastructure/firestore/books'
import { useFirebaseAuthContext } from '@/providers/FirebaseAuthProvider'
import { errorMessage } from '@/utils/errorMessage'

/** 1ページあたりの取得件数 */
export const BOOKS_PAGE_SIZE = 30

export type UseBooksReturn = {
  books: Array<Book>
  isLoading: boolean
  isLoadingMore: boolean
  hasMore: boolean
  loadMore: () => Promise<void>
}

type UseBooksParams = {
  tag?: string
  group?: string
}

/** bookId の重複を取り除く。1ページ目の購読内容と追加取得分が重なることがある */
const dedupeBooks = (books: Array<Book>): Array<Book> => {
  const seen = new Set<string>()
  return books.filter((book) => {
    if (seen.has(book.bookId)) return false
    seen.add(book.bookId)
    return true
  })
}

/**
 * 本の一覧を取得する。
 *
 * 1ページ目のみ onSnapshot でリアルタイム購読し、2ページ目以降は
 * カーソルベースの getDocs で追加取得する。
 * 本の登録後に Cloud Functions のトリガーが title / coverImageUrl を埋めるが、
 * 新規登録した本は createdAt の降順で必ず1ページ目に入るため購読範囲で反映される。
 *
 * NOTE: 2ページ目以降はリアルタイム同期されないため、スクロールして追加取得した
 * 範囲の本を編集・削除しても一覧には反映されない（再読み込みで解消する）。
 *
 * NOTE: tag / group を切り替えたときは取得済みのページを破棄する必要がある。
 * 呼び出し側でフィルタを key に指定して再マウントさせること（BookList の利用箇所を参照）。
 */
export const useBooks = ({
  tag,
  group,
}: UseBooksParams = {}): UseBooksReturn => {
  const { uid } = useFirebaseAuthContext()
  const [firstPageBooks, setFirstPageBooks] = useState<Array<Book>>([])
  const [additionalBooks, setAdditionalBooks] = useState<Array<Book>>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  // 追加取得の結果。まだ追加取得していない間は null
  const [additionalHasMore, setAdditionalHasMore] = useState<boolean | null>(
    null,
  )
  // 次に取得する位置を指すカーソル
  const cursorRef = useRef<DocumentSnapshot | null>(null)
  // 多重取得を防ぐ。state では loadMore が古い値を掴むため ref で持つ
  const isLoadingMoreRef = useRef(false)
  // 追加取得を始めたあとは購読側でカーソルを動かさないための目印
  const hasLoadedMoreRef = useRef(false)

  useEffect(() => {
    if (!uid) return

    const handleBooks = (
      updatedBooks: Array<Book>,
      lastDoc: DocumentSnapshot | null,
    ): void => {
      setFirstPageBooks(updatedBooks)
      setIsLoading(false)
      // 追加取得済みの場合はカーソルがその先を指しているため上書きしない
      if (!hasLoadedMoreRef.current) {
        cursorRef.current = lastDoc
      }
    }

    // tag と group が同時指定されたら tag を優先
    const unsubscribe = tag
      ? subscribeBooksByTagOperation(uid, tag, BOOKS_PAGE_SIZE, handleBooks)
      : group
        ? subscribeBooksByGroupOperation(
            uid,
            group,
            BOOKS_PAGE_SIZE,
            handleBooks,
          )
        : subscribeBooksOperation(uid, BOOKS_PAGE_SIZE, handleBooks)

    return () => unsubscribe()
  }, [uid, tag, group])

  const loadMore = useCallback(async (): Promise<void> => {
    const cursor = cursorRef.current
    if (!uid || !cursor || isLoadingMoreRef.current) return

    isLoadingMoreRef.current = true
    hasLoadedMoreRef.current = true
    setIsLoadingMore(true)
    try {
      const result = tag
        ? await fetchBooksByTagOperation(uid, tag, BOOKS_PAGE_SIZE, cursor)
        : group
          ? await fetchBooksByGroupOperation(
              uid,
              group,
              BOOKS_PAGE_SIZE,
              cursor,
            )
          : await fetchBooksOperation(uid, BOOKS_PAGE_SIZE, cursor)

      // 取得できなかった場合はカーソルを進めず、同じ位置から再取得できるようにする
      cursorRef.current = result.lastDoc ?? cursor
      setAdditionalBooks((prev) => [...prev, ...result.items])
      setAdditionalHasMore(result.hasMore)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      isLoadingMoreRef.current = false
      setIsLoadingMore(false)
    }
  }, [uid, tag, group])

  const books = useMemo(
    () => dedupeBooks([...firstPageBooks, ...additionalBooks]),
    [firstPageBooks, additionalBooks],
  )

  return {
    books,
    isLoading,
    isLoadingMore,
    // 追加取得前は1ページ目が埋まっているかで判断する
    hasMore: additionalHasMore ?? firstPageBooks.length >= BOOKS_PAGE_SIZE,
    loadMore,
  }
}
