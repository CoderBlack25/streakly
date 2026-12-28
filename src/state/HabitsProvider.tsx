import {
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react'
import type { HabitStore } from '../storage/habitStore.ts'
import { createCompletionSaver } from './completionSaver.ts'
import { HabitsContext, type HabitsActions } from './HabitsContext.ts'
import { habitsReducer } from './habitsReducer.ts'

interface HabitsProviderProps {
  /** Passed in, so tests can use a store that fails on purpose. */
  store: HabitStore
  children: ReactNode
}

/** Loads the habits once and shares them with every component inside it. */
export function HabitsProvider({ store, children }: HabitsProviderProps) {
  const [state, dispatch] = useReducer(habitsReducer, { status: 'loading' })
  // Changing this number runs the loading effect again.
  const [loadAttempt, setLoadAttempt] = useState(0)

  useEffect(() => {
    // If the component goes away before loading finishes, ignore the result.
    let isCurrent = true

    store.load().then(
      (data) => {
        if (isCurrent) dispatch({ type: 'loaded', data })
      },
      (error: unknown) => {
        if (isCurrent) {
          dispatch({ type: 'loadFailed', message: toMessage(error) })
        }
      },
    )

    return () => {
      isCurrent = false
    }
  }, [store, loadAttempt])

  // Created once per store. The functions stay the same between renders, so a
  // memoized row doesn't re-render just because it was given new ones.
  const actions = useMemo<HabitsActions>(() => {
    const saveCompletion = createCompletionSaver(
      store,
      (completion, savedAsDone, error) => {
        dispatch({ type: 'dayChanged', completion, done: savedAsDone })
        dispatch({
          type: 'saveFailed',
          habitId: completion.habitId,
          message: toMessage(error),
        })
      },
    )

    return {
      retryLoading() {
        dispatch({ type: 'loadStarted' })
        setLoadAttempt((attempt) => attempt + 1)
      },
      async saveHabit(habit) {
        await store.saveHabit(habit)
        dispatch({ type: 'habitSaved', habit })
      },
      async setArchived(habit, archived) {
        const changed = { ...habit, archived }
        try {
          await store.saveHabit(changed)
        } catch (error) {
          dispatch({
            type: 'saveFailed',
            habitId: habit.id,
            message: toMessage(error),
          })
          return false
        }
        dispatch({ type: 'habitSaved', habit: changed })
        return true
      },
      toggleDay(habitId, date, wasDone) {
        const completion = { habitId, date }
        dispatch({ type: 'dayChanged', completion, done: !wasDone })
        void saveCompletion(completion, !wasDone)
      },
    }
  }, [store])

  const value = useMemo(() => ({ state, actions }), [state, actions])

  return <HabitsContext value={value}>{children}</HabitsContext>
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}
