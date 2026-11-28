import { forwardRef, type ForwardRefExoticComponent, type ReactNode } from 'react'

/**
 * shadcn/ui bản mới viết component theo React 19 (ref là prop thường).
 * Dự án dùng React 18 → bọc forwardRef để ref đi tới phần tử DOM / Radix primitive
 * (react-hook-form register, Radix asChild, Drawer… đều cần ref).
 */
export function withRef<P extends object>(render: (props: P) => ReactNode): ForwardRefExoticComponent<P> {
  const Component = forwardRef<unknown, P>((props, ref) => render({ ...props, ref } as P))
  Component.displayName = render.name.replace(/Impl$/, '')
  return Component as unknown as ForwardRefExoticComponent<P>
}
