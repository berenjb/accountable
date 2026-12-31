import { QueryClient, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ApiError } from './api'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // The backend is on this computer, so requests work without an internet connection
      queries: {
        networkMode: 'always',
        retry: (failures, error) =>
          failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
        retryDelay: 300,
      },
      mutations: { networkMode: 'always' },
    },
  })
}

type SaveOptions<Input, Output> = {
  save: (input: Input) => Promise<Output>
  message: string | ((output: Output, input: Input) => string)
  onSaved?: (output: Output) => void
  /** The record being deleted, which must not be fetched again */
  gone?: QueryKey
  /** Forms show their own errors. Anything else shows a short message. */
  showsErrors?: boolean
}

/** Saves a change, confirms it, and refreshes whatever is on the screen. */
export function useSave<Input, Output>({ save, message, onSaved, gone, showsErrors }: SaveOptions<Input, Output>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: save,
    onSuccess: (output, input) => {
      onSaved?.(output)
      toast.success(typeof message === 'string' ? message : message(output, input))
      void queryClient.invalidateQueries({
        predicate: ({ queryKey }) => !gone || gone.some((part, index) => queryKey[index] !== part),
      })
    },
    onError: (error) => {
      if (!showsErrors) toast.error(error.message)
    },
  })
}
