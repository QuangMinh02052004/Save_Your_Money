import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FormField } from '@/components/common/FormField'
import { PasswordInput } from '@/components/common/PasswordInput'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { vi } from '@/lib/i18n/vi'
import { loginSchema, type LoginInput } from '@/lib/schemas/auth'
import { AuthLayout } from './AuthLayout'
import { useAuth } from './store'

export function LoginPage() {
  const login = useAuth((s) => s.login)
  const expired = useAuth((s) => s.expired)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null)
    try {
      await login(values)
      navigate(from, { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : vi.common.errorGeneric)
    }
  })

  return (
    <AuthLayout
      title={vi.auth.loginTitle}
      subtitle={vi.auth.loginSubtitle}
      footer={
        <>
          {vi.auth.noAccount}{' '}
          <Link to="/register" className="text-primary font-medium hover:underline">
            {vi.auth.goRegister}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        {(serverError || expired) && (
          <p role="alert" className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm">
            {serverError ?? vi.auth.sessionExpired}
          </p>
        )}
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
        <FormField label={vi.auth.password} error={errors.password?.message}>
          <PasswordInput autoComplete="current-password" className="h-11" {...form.register('password')} />
        </FormField>
        <Button type="submit" size="lg" className="mt-2 h-11" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />}
          {vi.auth.submitLogin}
        </Button>
      </form>
    </AuthLayout>
  )
}
