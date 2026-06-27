import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Wallet,
  PlusCircle,
  Search,
} from 'lucide-react'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: '看板' },
  { to: '/holdings', icon: Wallet, label: '持仓' },
  { to: '/add', icon: PlusCircle, label: '添加' },
  { to: '/funds/search', icon: Search, label: '搜索' },
]

export default function MobileNav() {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30 safe-area-bottom">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors ${
                isActive
                  ? 'text-emerald-600'
                  : 'text-slate-400 hover:text-slate-600'
              }`
            }
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[10px] font-medium">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
