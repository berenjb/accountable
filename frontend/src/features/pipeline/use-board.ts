import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { isoDayFromToday } from '@/lib/format'
import { applyMove, type Board, type Move } from './board'

const KEY = ['pipeline']

/**
 * The saved board, with the moves still being saved applied on top. Moves are sent one at a time, in order.
 * When one fails it is simply dropped, which puts the card back.
 */
export function useBoard() {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<Move[]>([])
  const query = useQuery({ queryKey: KEY, queryFn: () => api.get<Board>('/pipeline') })

  const { mutate } = useMutation({
    mutationFn: ({ id, ...to }: Move) => api.post<Board>(`/deals/${id}/move`, to),
    scope: { id: 'board' },
    // A board fetched before the move was saved would undo it on the screen
    onMutate: () => queryClient.cancelQueries({ queryKey: KEY }),
    onSuccess: async (board) => {
      // A refresh can have started since, such as after a failed move, and this board is newer
      await queryClient.cancelQueries({ queryKey: KEY })
      queryClient.setQueryData(KEY, board)
      void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== KEY[0] })
    },
    onError: (error) => {
      toast.error(`The deal wasn't moved. ${error.message}`)
      void queryClient.invalidateQueries({ queryKey: KEY })
    },
    onSettled: (_board, _error, move) => setPending((moves) => moves.filter((other) => other !== move)),
  })

  const saved = query.data
  const board = useMemo(() => {
    const today = isoDayFromToday()
    return saved && pending.reduce((current, move) => applyMove(current, move, today), saved)
  }, [saved, pending])

  function move(to: Move) {
    setPending((moves) => [...moves, to])
    mutate(to)
  }

  return { board, move, error: query.error, refetch: query.refetch }
}
