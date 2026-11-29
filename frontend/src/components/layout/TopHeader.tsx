import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { toast } from '@/hooks/use-toast';


import { Button } from '@/components/ui/button';
import { Bell, Search, User, Settings, LogOut, UserCircle, CalendarDays, Menu } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { fr, enUS } from 'date-fns/locale';
import { LanguageSwitcher } from './LanguageSwitcher';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { NotificationDropdown } from '@/components/notifications/NotificationDropdown';
import { settingsPath } from '@/lib/settings-routes';
import { DEFAULT_LOGO_ICON } from '@/lib/brand';

export const TopHeader = ({ onMenuClick }: { onMenuClick?: () => void }) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { user: authUser, logout } = useAuth();
  const { companyInfo } = useCompany();
  const { unreadCount } = useNotifications();

  const companyLogo = companyInfo.logo;
  // Use auth user data directly
  const displayName = authUser?.name || 'User';
  const displayEmail = authUser?.email || '';
  const displayRole = authUser?.role || '';

  const handleLogout = () => {
    logout();
    toast({
      title: t('auth.loggedOut'),
      description: t('auth.loggedOutDescription'),
      variant: "success",
    });
    navigate('/login', { replace: true });
  };

  return (
    <header className="h-14 sm:h-16 shrink-0 bg-card border-b border-border flex items-center justify-between gap-2 px-3 sm:px-6">
      {/* Welcome Message */}
      <div className="flex items-center gap-2 sm:gap-4 flex-1 min-w-0">
        {/* Phones: opens the menu drawer */}
        <Button variant="ghost" size="icon" className="lg:hidden shrink-0 rounded-xl text-primary hover:bg-primary/10 hover:text-primary" onClick={onMenuClick} aria-label="Menu">
          <Menu className="w-5 h-5" />
        </Button>
        <img src={DEFAULT_LOGO_ICON} alt="" className="lg:hidden w-7 h-7 shrink-0" />
        {/* Page titles carry the "where am I"; the greeting stays light */}
        <p className="hidden sm:block text-sm text-muted-foreground truncate">
          {t('auth.welcomeBackUser', { name: '' })}
          <span className="text-foreground font-semibold ml-1">{displayName}</span>
        </p>
      </div>

      {/* Language Switcher & Date */}
      <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-muted/40 rounded-full border border-border/60">
          <CalendarDays className="w-3.5 h-3.5 text-primary" />
          <span className="text-xs font-medium text-muted-foreground first-letter:uppercase">
            {format(new Date(), 'EEEE d MMMM yyyy', {
              locale: i18n.language === 'fr' ? fr : enUS
            })}
          </span>
        </div>
        <LanguageSwitcher />

        {/* Actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          <NotificationDropdown>
            <Button
              variant="ghost"
              size="icon"
              className="relative rounded-xl text-primary hover:bg-primary/10 hover:text-primary data-[state=open]:bg-primary/10"
              aria-label={t('texts.notifications')}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <Badge
                  variant="destructive"
                  className="absolute -top-1.5 -right-1.5 h-5 min-w-5 px-1 flex items-center justify-center border-2 border-card text-xs p-0"
                >
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Badge>
              )}
            </Button>
          </NotificationDropdown>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground relative rounded-full data-[state=open]:bg-primary data-[state=open]:text-primary-foreground">
                <Avatar className="w-8 h-8 border-2 border-border hover:border-primary/50 transition-colors">
                  <AvatarImage src={companyLogo || DEFAULT_LOGO_ICON} alt={displayName} />
                  <AvatarFallback className="bg-primary/10 text-primary">
                    <User className="w-4 h-4" />
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{displayName}</p>
                  <p className="text-xs leading-none text-muted-foreground capitalize">{displayRole}</p>
                  {displayEmail && (
                    <p className="text-xs leading-none text-muted-foreground">{displayEmail}</p>
                  )}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer" onClick={() => navigate(settingsPath('users'))}>
                <UserCircle className="mr-2 h-4 w-4" />
                <span>{t('texts.profile')}</span>
              </DropdownMenuItem>
              <DropdownMenuItem className="cursor-pointer" onClick={() => navigate(settingsPath('company'))}>
                <Settings className="mr-2 h-4 w-4" />
                <span>{t('texts.settings')}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer text-destructive focus:text-destructive"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>{t('texts.logOut')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
};
