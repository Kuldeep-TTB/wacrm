'use client'

import { toast } from 'sonner'
import { KeyRound } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'

/**
 * Passwords are owned by TinyTyke `users`. Reset/change them in TinyTyke admin.
 */
export function PasswordForm() {
  const t = useTranslations('Settings.profile')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-4 w-4" />
          {t('passwordTitle')}
        </CardTitle>
        <CardDescription>
          Passwords are managed in TinyTyke. Sign in here with the same
          username and password after updating them there.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          This CRM no longer stores or resets credentials independently.
        </p>
      </CardContent>
    </Card>
  )
}
