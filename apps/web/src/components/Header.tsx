import { Link } from '@tanstack/react-router'
import { Settings } from 'lucide-react'
import AppLogo from '@/components/AppLogo'
import { Button } from '@/components/ui/button'
import { SidebarTrigger } from '@/components/ui/sidebar'

export default function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-[var(--header-bg)] backdrop-blur-sm">
      <div className="flex items-center gap-4 px-4 py-3">
        <SidebarTrigger />
        <Link to="/" className="flex shrink-0 items-center gap-2 text-sm font-semibold text-foreground no-underline hover:text-foreground">
          <AppLogo className="size-6" />
          BookPoolContexts
        </Link>
        <div className="flex-1" />
        <Button variant="ghost" size="icon" asChild>
          <Link to="/settings">
            <Settings className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  )
}
