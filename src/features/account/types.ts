// 헤더 "내 계정" 드롭다운의 마이페이지에서 쓰는 로그인 사용자 개인 정보 — 매장 설정(ShopSettings)과는
// 별개로 이름/연락처/비밀번호만 다룸
export interface UserMe {
  user_id: string
  email: string
  name: string
  phone?: string
  role: 'OWNER' | 'MANAGER' | 'STAFF'
  picture_url?: string
}

// 기본 제공 프로필 사진(S3 profile-image/default/ 아래 올려둔 것들) — key로 선택을 보냄
export interface AvatarPreset {
  key: string
  url: string
}

export interface UpdateUserMeInput {
  name: string
  phone?: string
}

export interface ChangePasswordInput {
  current_password: string
  new_password: string
}

// 직원(MANAGER/STAFF) 자기 정보 — 2026-10-24부터 User가 아니라 ShopUser 자신의 계정이라
// /staff/me로 따로 조회/수정함. 아바타 개념이 없어서 picture_url이 없음
export interface StaffMe {
  shop_user_id: string
  email: string
  name: string
  phone?: string
  role: 'OWNER' | 'MANAGER' | 'STAFF'
}

export interface UpdateStaffMeInput {
  name: string
  phone?: string
}
