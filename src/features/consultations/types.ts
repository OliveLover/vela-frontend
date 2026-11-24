export type ConsultationStatus = 'confirmed' | 'in_progress' | 'cancelled' | 'noshow'

export interface Consultation {
  consultation_id: string
  shop_id: string
  date: string        // YYYY-MM-DD
  start_time: string  // HH:mm
  end_time: string    // HH:mm
  customer_id: string
  customer_name: string
  customer_phone: string
  customer_birth_date?: string
  customer_gender?: 'MALE' | 'FEMALE'
  staff_id?: string
  staff_name: string
  staff_role?: 'OWNER' | 'MANAGER' | 'STAFF'
  staff_picture_url?: string | null
  status: ConsultationStatus
  note: string
  created_by_name?: string
  updated_by_name?: string
}

export interface ConsultationFormData {
  date: string
  start_time: string
  end_time: string
  customer_name: string
  customer_id?: string
  staff_name: string
  staff_id?: string
  status: ConsultationStatus
  note: string
}

export interface CreateConsultationInput extends ConsultationFormData {
  shop_id?: string
}

export interface UpdateConsultationInput {
  date: string
  start_time: string
  end_time: string
  staff_id?: string
  status: ConsultationStatus
  note: string
}
