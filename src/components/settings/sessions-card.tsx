'use client'

import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import { LogOut } from 'lucide-react'

import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

export function SessionsCard() {
  const t = useTranslations('Settings.profile')
  const { signOut } = useAuth()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('sessionsTitle')}</CardTitle>
        <CardDescription>{t('sessionsDescription')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          onClick={async () => {
            await signOut()
            toast.success(t('signedOut'))
            window.location.assign('/login')
          }}
        >
          <LogOut className="mr-2 h-4 w-4" />
          {t('signOutEverywhere')}
        </Button>
      </CardContent>
    </Card>
  )
}
