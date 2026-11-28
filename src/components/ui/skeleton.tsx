import { cn } from "@/lib/utils"
import { withRef } from "@/lib/with-ref"

function SkeletonImpl({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-md bg-accent", className)}
      {...props}
    />
  )
}

const Skeleton = withRef(SkeletonImpl)

export { Skeleton }
