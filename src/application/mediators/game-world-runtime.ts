import type { WorldState } from '@simulation/services/world-state'
import type { FinanceService } from '@simulation/services/finance-service'

interface BudgetDayTestHooks {
  rejectSalesPost?: () => string
  afterScheduler?: (world: WorldState, finance: FinanceService) => void
}

const budgetDayHooks = new WeakMap<object, BudgetDayTestHooks>()

// 仅供同步运行时反例使用，配置属于公开实例，不随分支复制或进入存档。
export function setBudgetDayTestHooks(owner: object, hooks?: BudgetDayTestHooks): void {
  if (hooks === undefined) budgetDayHooks.delete(owner)
  else budgetDayHooks.set(owner, hooks)
}

export function getBudgetDayTestHooks(owner: object): BudgetDayTestHooks | undefined {
  return budgetDayHooks.get(owner)
}

export function cloneRuntimeGraph<T>(value: T, seen = new Map<object, unknown>()): T {
  if (value === null || typeof value !== 'object') return value
  const known = seen.get(value as object)
  if (known !== undefined) return known as T
  if (Array.isArray(value)) {
    const copy: unknown[] = []
    seen.set(value, copy)
    for (const item of value) copy.push(cloneRuntimeGraph(item, seen))
    return copy as T
  }
  if (value instanceof Map) {
    const copy = new Map<unknown, unknown>()
    seen.set(value, copy)
    for (const [key, item] of value) copy.set(cloneRuntimeGraph(key, seen), cloneRuntimeGraph(item, seen))
    return copy as T
  }
  if (value instanceof Set) {
    const copy = new Set<unknown>()
    seen.set(value, copy)
    for (const item of value) copy.add(cloneRuntimeGraph(item, seen))
    return copy as T
  }
  const copy = Object.create(Object.getPrototypeOf(value)) as Record<PropertyKey, unknown>
  seen.set(value as object, copy)
  for (const key of Reflect.ownKeys(value as object)) {
    copy[key] = cloneRuntimeGraph((value as Record<PropertyKey, unknown>)[key], seen)
  }
  return copy as T
}

// 服务的实际对象从不代理或复制。公开句柄只做派发，方法和 getter 的 receiver 都是真实实例。
export function createServiceHandle<T extends object>(
  delegate: () => T,
  guard: (name: PropertyKey) => void,
  readProperty: (name: PropertyKey, value: unknown) => unknown,
): T {
  const target = Object.create(Object.getPrototypeOf(delegate())) as T
  const methods = new Map<PropertyKey, (...args: unknown[]) => unknown>()
  const overrides = new Map<PropertyKey, { original: unknown; wrapped: (...args: unknown[]) => unknown }>()
  const write = Symbol('budget-service-write')
  const isMethodOverride = (name: PropertyKey, value: unknown): boolean => {
    const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), name)
    return name !== 'constructor' && typeof original?.value === 'function' && typeof value === 'function'
  }
  return new Proxy(target, {
    get(handle, name, receiver) {
      const descriptor = Object.getOwnPropertyDescriptor(handle, name)
      if (descriptor) {
        const override: unknown = Reflect.get(handle, name, receiver)
        if (typeof override !== 'function') return override
        const cached = overrides.get(name)
        if (cached?.original === override) return cached.wrapped
        const call = (...args: unknown[]) => {
          guard(name)
          return Reflect.apply(override, delegate(), args)
        }
        // Vitest 通过方法属性读取 spy 的控制接口与观测结果。
        const wrapped = new Proxy(call, { get: (_fn, key) => Reflect.get(override, key) })
        overrides.set(name, { original: override, wrapped })
        return wrapped
      }
      const service = delegate()
      const value: unknown = Reflect.get(service, name, service)
      if (typeof value !== 'function') {
        guard(name)
        return readProperty(name, value)
      }
      let method = methods.get(name)
      if (method === undefined) {
        method = (...args: unknown[]) => {
          guard(name)
          const current = delegate()
          const currentMethod: unknown = Reflect.get(current, name, current)
          if (typeof currentMethod !== 'function') throw new TypeError(`Expected service method ${String(name)}`)
          return Reflect.apply(currentMethod, current, args)
        }
        methods.set(name, method)
      }
      return method
    },
    set(handle, name, value) {
      guard(write)
      if (!isMethodOverride(name, value)) return false
      return Reflect.defineProperty(handle, name, { value, configurable: true, enumerable: true, writable: true })
    },
    defineProperty(handle, name, descriptor) {
      guard(write)
      if (!isMethodOverride(name, descriptor.value) || descriptor.configurable !== true) return false
      return Reflect.defineProperty(handle, name, descriptor)
    },
    deleteProperty(handle, name) {
      guard(write)
      return Reflect.deleteProperty(handle, name)
    },
  })
}

export class GameWorldRuntime<T> {
  private committed: T
  private locked = false

  constructor(initial: T) {
    this.committed = initial
  }

  read(): T {
    return this.committed
  }

  isLocked(): boolean {
    return this.locked
  }

  compareAndSwap(base: T, next: T): void {
    if (this.committed !== base) throw new Error('BUDGET_DAY_BASE_CHANGED')
    this.committed = next
  }

  run(fork: (base: T) => T, advance: (draft: T) => void, validate: (draft: T) => void): void {
    if (this.locked) throw new Error('BUDGET_DAY_REENTRANT')
    this.locked = true
    const base = this.committed
    try {
      const draft = fork(base)
      advance(draft)
      validate(draft)
      this.compareAndSwap(base, draft)
    } finally {
      this.locked = false
    }
  }
}
