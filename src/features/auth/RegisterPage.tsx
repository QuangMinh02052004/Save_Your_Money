import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PasswordInput } from '@/components/common/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { vi } from '@/lib/i18n/vi'
import { registerSchema, type RegisterInput } from '@/lib/schemas/auth'
import { AuthLayout } from './AuthLayout'
import { useAuth } from './store'

export function RegisterPage() {
  const register = useAuth((s) => s.register)
  const navigate = useNavigate()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      await register(values)
      toast.success(vi.auth.welcome(values.name))
      navigate('/', { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  })

  return (
    <AuthLayout
      title={vi.auth.registerTitle}
      subtitle={vi.auth.registerSubtitle}
      footer={
        <>
          {vi.auth.hasAccount}{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">
            {vi.auth.goLogin}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        {serverError && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
            {serverError}
          </p>
        )}
        <FormField label={vi.auth.name} error={errors.name?.message}>
          <Input
            autoComplete="name"
            placeholder={vi.auth.namePlaceholder}
            className="h-11"
            {...form.register('name')}
          />
        </FormField>
        <FormField label={vi.auth.email} error={errors.email?.message}>
          <Input
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={vi.auth.emailPlaceholder}
            className="h-11"
            {...form.register('email')}
          />
        </FormField>
        <FormField label={vi.auth.password} error={errors.password?.message} hint={vi.auth.passwordHint}>
          <PasswordInput autoComplete="new-password" className="h-11" {...form.register('password')} />
        </FormField>
        <Button type="submit" size="lg" className="mt-2 h-11" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {vi.auth.submitRegister}
        </Button>
      </form>
    </AuthLayout>
  )
}
