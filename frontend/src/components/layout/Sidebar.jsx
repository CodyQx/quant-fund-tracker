import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Wallet,
  PlusCircle,
  Search,
  TrendingUp,
  Bell,
  Settings,
  BarChart3,
} from 'lucide-react'

const navItems = [
  { to: '/', icon: LayoutDashboard, label: '投资看板' },
  { to: '/holdings', icon: Wallet, label: '持仓明细' },
  { to: '/add', icon: PlusCircle, label: '添加持仓' },
  { to: '/funds/search', icon: Search, label: '基金搜索' },
  { to: '/signals', icon: Bell, label: '交易信号' },
  { to: '/strategies', icon: Settings, label: '策略配置' },
  { to: '/trades', icon: BarChart3, label: '交易记录' },
]

export default function Sidebar() {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
      {/* Logo */}
      <div className="flex items-center gap-3 px-6 h-16 border-b border-slate-100">
        <div className="w-9 h-9 bg-emerald-600 rounded-lg flex items-center justify-center">
          <TrendingUp className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900 leading-tight">量化基金助手</h1>
          <p className="text-xs text-slate-400 leading-tight">Portfolio Tracker</p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `nav-link ${isActive ? 'active' : ''}`
            }
          >
            <item.icon className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-slate-100">
        <p className="text-xs text-slate-400 text-center">
          预测结果仅供参考<br />不构成投资建议
        </p>
      </div>
    </aside>
  )
}
