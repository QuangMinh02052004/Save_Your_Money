/** Toàn bộ chuỗi giao diện tiếng Việt. Thêm key mới ở đây, không hard-code trong component. */
export const vi = {
  app: {
    name: 'Sổ Tiết Kiệm',
    tagline: 'Quản lý chi tiêu & tiết kiệm cá nhân',
  },
  nav: {
    dashboard: 'Tổng quan',
    transactions: 'Giao dịch',
    reports: 'Báo cáo',
    goals: 'Mục tiêu',
    settings: 'Cài đặt',
  },
  common: {
    loading: 'Đang tải…',
    retry: 'Thử lại',
    save: 'Lưu',
    cancel: 'Huỷ',
    delete: 'Xoá',
    edit: 'Sửa',
    add: 'Thêm',
    empty: 'Chưa có dữ liệu',
    errorGeneric: 'Đã có lỗi xảy ra',
    networkError: 'Không kết nối được máy chủ',
    comingSoon: 'Tính năng đang được xây dựng',
    notFound: 'Không tìm thấy trang',
    backHome: 'Về trang chủ',
  },
  theme: {
    light: 'Sáng',
    dark: 'Tối',
    system: 'Theo hệ thống',
    toggle: 'Đổi giao diện sáng/tối',
  },
  health: {
    title: 'Trạng thái hệ thống',
    api: 'API',
    db: 'Cơ sở dữ liệu',
    up: 'Hoạt động',
    down: 'Không phản hồi',
    checking: 'Đang kiểm tra…',
  },
} as const

export type Messages = typeof vi
