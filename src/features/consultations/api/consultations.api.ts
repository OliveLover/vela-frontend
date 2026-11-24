import apiClient from '../../../api/client.ts'
import type { Consultation, ConsultationStatus, CreateConsultationInput, UpdateConsultationInput } from '../types.ts'

interface ApiResponse<T> {
  success: boolean
  data: T
  error: null | { code: string; message: string }
}

// 백엔드 GET/POST /consultations 응답 형태 (snake_case로 내려옴)
interface ConsultationResponseDto {
  consultation_id: string
  customer_id: string
  customer_name: string
  customer_phone: string
  customer_birth_date?: string | null
  customer_gender?: 'MALE' | 'FEMALE' | null
  shop_user_id?: string | null
  staff_name?: string | null
  staff_role?: 'OWNER' | 'MANAGER' | 'STAFF' | null
  staff_picture_url?: string | null
  date: string
  start_time: string
  end_time: string
  status: ConsultationStatus
  note: string | null
  created_by_name?: string | null
  updated_by_name?: string | null
}

function toShortTime(time: string): string {
  return time.slice(0, 5)
}

function toConsultation(dto: ConsultationResponseDto, shopId: string): Consultation {
  return {
    consultation_id: dto.consultation_id,
    shop_id: shopId,
    date: dto.date,
    start_time: toShortTime(dto.start_time),
    end_time: toShortTime(dto.end_time),
    customer_id: dto.customer_id,
    customer_name: dto.customer_name,
    customer_phone: dto.customer_phone,
    customer_birth_date: dto.customer_birth_date ?? undefined,
    customer_gender: dto.customer_gender ?? undefined,
    staff_id: dto.shop_user_id ?? undefined,
    staff_name: dto.staff_name ?? '',
    staff_role: dto.staff_role ?? undefined,
    staff_picture_url: dto.staff_picture_url ?? null,
    status: dto.status,
    note: dto.note ?? '',
    created_by_name: dto.created_by_name ?? undefined,
    updated_by_name: dto.updated_by_name ?? undefined,
  }
}

export async function getConsultations(shopId: string, from: string, to: string): Promise<Consultation[]> {
  const { data } = await apiClient.get<ApiResponse<ConsultationResponseDto[]>>('/consultations', {
    params: { from, to },
  })
  return data.data.map((dto) => toConsultation(dto, shopId))
}

export async function createConsultation(input: CreateConsultationInput): Promise<Consultation> {
  const { data } = await apiClient.post<ApiResponse<ConsultationResponseDto>>('/consultations', {
    customer_id: input.customer_id,
    shop_user_id: input.staff_id,
    date: input.date,
    start_time: input.start_time,
    end_time: input.end_time,
    note: input.note,
  })
  return toConsultation(data.data, input.shop_id ?? '')
}

export async function updateConsultation(id: string, req: UpdateConsultationInput): Promise<Consultation> {
  const { data } = await apiClient.patch<ApiResponse<ConsultationResponseDto>>(`/consultations/${id}`, {
    shop_user_id: req.staff_id,
    date: req.date,
    start_time: req.start_time,
    end_time: req.end_time,
    status: req.status,
    note: req.note,
  })
  return toConsultation(data.data, '')
}

export async function deleteConsultation(id: string): Promise<void> {
  await apiClient.delete(`/consultations/${id}`)
}
