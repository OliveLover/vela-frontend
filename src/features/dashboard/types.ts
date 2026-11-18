export interface MonthlySalesPoint {
  month: string // "2026-05" 형식
  amount: number
}

export interface ServicePopularity {
  service_name: string
  count: number
}

export interface StaffTodayStat {
  shop_user_id: string
  staff_name: string
  completed_count: number
  total_count: number
}

export interface UnpaidCustomer {
  customer_id: string
  name: string
  unpaid_amount: number
  unpaid_count: number
}

export interface StaffTodayBooking {
  booking_id: string
  customer_name: string
  service_name: string | null
  start_time: string
  end_time: string
  status: string
}

export interface StaffTodayConsultation {
  consultation_id: string
  customer_name: string
  start_time: string
  end_time: string
  status: string
}

export interface StaffDashboard {
  today_bookings: StaffTodayBooking[]
  today_consultations: StaffTodayConsultation[]
}

export type DashboardGranularity = 'day' | 'month' | 'year'

export interface DailyStatusCounts {
  confirmed_count: number
  cancelled_count: number
  in_progress_count: number
  paid_count: number
  unpaid_count: number
}

export interface DayRevenuePoint {
  day: number
  this_amount: number | null
  last_amount: number | null
}

export interface MonthRevenuePoint {
  month: number
  this_amount: number
  last_amount: number
}

export interface Dashboard {
  today_booking_count: number
  today_booking_count_yesterday: number
  month_revenue: number
  last_month_revenue: number
  total_unpaid_amount: number
  unpaid_customer_count: number
  new_customer_count_this_month: number
  new_customer_count_last_month: number
  monthly_sales: MonthlySalesPoint[]
  service_popularity: ServicePopularity[]
  staff_today: StaffTodayStat[]
  consultation_today: StaffTodayStat[]
  unpaid_customers: UnpaidCustomer[]
  // 일별/월별/연별 탭용(2026-11-18) — granularity에 해당하는 필드만 값이 있고 나머지는 null
  granularity: DashboardGranularity
  reference_date: string
  daily_status_counts: DailyStatusCounts | null
  daily_progress_percent: number | null
  day_revenue: number | null
  daily_revenue_trend: DayRevenuePoint[] | null
  monthly_revenue_trend: MonthRevenuePoint[] | null
  year_revenue: number | null
}
