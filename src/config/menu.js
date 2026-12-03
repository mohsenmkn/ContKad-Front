import {
    LayoutDashboard, Users, ShieldCheck, Wallet, FileText, SquareStack, Clock,
    FolderKanban, Handshake, Warehouse, Package, FolderTree, ArrowLeftRight, GitBranch,
    BarChart3, TrendingDown, UserCog, CalendarCheck, Building2, LibraryBig,Link,
    BookOpen, Bookmark, Book, BookmarkCheck, MessageSquareWarning, PlusCircle,DollarSign,
    ShieldAlert, List, Network, FileSignature, Inbox,User,Activity, AlertTriangle, Eye, Mail, Calendar, Phone, CreditCard,
    Briefcase, Lock, Shield, Settings, Bell, Search, X, Check, Plus, Edit, Trash2,Truck, KeyRound,
    Save,Filter,Download,Upload,RefreshCw,Info,HelpCircle,LogOut, ChevronDown,UsersRound,MapPin, Receipt,
    ChevronLeft, ChevronRight, ArrowLeft, ArrowRight,ClipboardCheck,ClipboardList,FileBarChart,Gauge,Database,Wrench
} from 'lucide-vue-next'

const allMenuItems = [
    // ═══════ داشبورد ═══════
    {
        key: 'dashboard',
        label: 'داشبورد',
        to: '/dashboard',
        access: 'dashboard.view',
        icon: LayoutDashboard,
        badge: null,
    },

    // ═══════ تنظیمات سیستم ═══════
    {
        key: 'system',
        label: 'تنظیمات سیستم',
        icon: Settings,
        access: 'users.read',
        children: [
            {
                key: 'roles',
                label: 'مدیریت نقش‌ها',
                to: '/roles',
                access: 'roles.read',
                icon: ShieldCheck,
            },
            {
                key: 'users',
                label: 'کاربران',
                to: '/users',
                access: 'users.read',
                icon: Users,
                badge: 0, // 🔑 نمونه badge
                badgeColor: 'red',
            },
            {
                key: 'groups',
                label: 'گروه‌های کاربری',
                to: '/groups',
                access: 'groups.read',
                icon: UsersRound,
            },

        ],
    },









];

const retainedPaths = new Set([
    '/dashboard',
    '/users',
    '/roles',
    '/groups',
    '/profile',
    '/settings',
    '/system-settings/database-connections',
    '/contract-workflow/transport',
    '/contract-workflow/safety',
    '/contract-workflow/legal',
    '/contract-workflow/finance',
    '/contract-workflow/hr',
    '/contract-workflow/ceo',
]);

function retainExistingModuleItems(items) {
    return items.flatMap((item) => {
        if (item.to) return retainedPaths.has(item.to) ? [item] : [];

        const children = retainExistingModuleItems(item.children || []);
        return children.length ? [{ ...item, children }] : [];
    });
}

export const menuItems = retainExistingModuleItems(allMenuItems);
menuItems.push(
    { key: 'system-settings-letterhead', label: 'تنظیمات سامانه', to: '/system-settings', access: 'contractworkflow.sites.manage', icon: Settings },
    { key: 'contractworkflow-employer-contracts', label: 'قراردادهای کارفرمایی', to: '/contract-workflow/employer-contracts', access: 'contractworkflow.sites.manage', icon: FileSignature },
    { key: 'contractworkflow-transport', label: 'درخواست‌های همکاری پیمانکاران', to: '/contract-workflow/transport', access: 'contractworkflow.transport.review', icon: ClipboardCheck },
    { key: 'contractworkflow-legal', label: 'حقوقی و قراردادها', to: '/contract-workflow/legal', access: 'contractworkflow.legal.review', icon: ClipboardCheck },
    { key: 'contractworkflow-finance', label: 'بررسی مالی', to: '/contract-workflow/finance', access: 'contractworkflow.finance.review', icon: ClipboardCheck },
    { key: 'contractworkflow-hr', label: 'بررسی منابع انسانی', to: '/contract-workflow/hr', access: 'contractworkflow.hr.review', icon: ClipboardCheck },
    { key: 'contractworkflow-ceo', label: 'امضای مدیرعامل', to: '/contract-workflow/ceo', access: 'contractworkflow.ceo.sign', icon: ClipboardCheck },
    { key: 'contractworkflow-safety', label: 'بازبینی ایمنی خودروها', to: '/contract-workflow/safety', access: 'contractworkflow.safety.review', icon: ShieldCheck },
);
