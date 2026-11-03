import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// vi.mock 팩토리는 파일 맨 위로 호이스팅되므로, 안에서 쓰는 mock 함수들은 vi.hoisted로
// 같이 끌어올려야 "초기화 전 접근" 에러가 안 남
const { signOutMock, ownerMutate, staffMutate, toastError } = vi.hoisted(() => ({
  signOutMock: vi.fn(),
  ownerMutate: vi.fn(),
  staffMutate: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('../../../hooks/useAuth.ts', () => ({
  useAuth: () => ({ signOut: signOutMock }),
}))

vi.mock('../../../features/account/api/useAccount.ts', () => ({
  useChangePassword: () => ({ mutate: ownerMutate, isPending: false }),
  useChangeStaffPassword: () => ({ mutate: staffMutate, isPending: false }),
}))

vi.mock('../../../store/toastStore.ts', () => ({
  toast: { error: toastError, success: vi.fn() },
}))

import ChangePasswordModal from './ChangePasswordModal.tsx'

// 이 모달의 input들은 label에 htmlFor가 없어(이 프로젝트 전역 컨벤션) getByLabelText로 못 찾음 —
// type=password 3개가 현재/새/확인 순서로 항상 고정이라 순서로 접근
function passwordInputs(): HTMLInputElement[] {
  return Array.from(document.querySelectorAll('input[type="password"]'))
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, { current = 'old1234', next = 'new12345', confirm = 'new12345' } = {}) {
  const [currentInput, newInput, confirmInput] = passwordInputs()
  await user.type(currentInput, current)
  await user.type(newInput, next)
  await user.type(confirmInput, confirm)
}

describe('ChangePasswordModal', () => {
  beforeEach(() => {
    ownerMutate.mockReset()
    staffMutate.mockReset()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('새 비밀번호가 8자 미만이면 mutate를 호출하지 않고 에러를 보여준다', async () => {
    const user = userEvent.setup()
    render(<ChangePasswordModal isOpen onClose={vi.fn()} scope="owner" />)

    await fillForm(user, { next: 'short1', confirm: 'short1' })
    await user.click(screen.getByRole('button', { name: '변경' }))

    expect(toastError).toHaveBeenCalledWith('새 비밀번호는 8자 이상이어야 해요')
    expect(ownerMutate).not.toHaveBeenCalled()
  })

  it('새 비밀번호와 확인이 다르면 mutate를 호출하지 않고 에러를 보여준다', async () => {
    const user = userEvent.setup()
    render(<ChangePasswordModal isOpen onClose={vi.fn()} scope="owner" />)

    await fillForm(user, { next: 'new12345', confirm: 'different1' })
    await user.click(screen.getByRole('button', { name: '변경' }))

    expect(toastError).toHaveBeenCalledWith('새 비밀번호가 서로 달라요')
    expect(ownerMutate).not.toHaveBeenCalled()
  })

  it('scope=owner면 useChangePassword의 mutate가 올바른 인자로 호출된다', async () => {
    const user = userEvent.setup()
    render(<ChangePasswordModal isOpen onClose={vi.fn()} scope="owner" />)

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: '변경' }))

    expect(ownerMutate).toHaveBeenCalledWith(
      { current_password: 'old1234', new_password: 'new12345' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    )
    expect(staffMutate).not.toHaveBeenCalled()
  })

  it('scope=staff면 useChangeStaffPassword의 mutate가 호출된다', async () => {
    const user = userEvent.setup()
    render(<ChangePasswordModal isOpen onClose={vi.fn()} scope="staff" />)

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: '변경' }))

    expect(staffMutate).toHaveBeenCalledWith(
      { current_password: 'old1234', new_password: 'new12345' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    )
    expect(ownerMutate).not.toHaveBeenCalled()
  })

  it('변경 성공 시 토스트로 바로 닫히지 않고, 모달 안에서 확인을 눌러야 로그아웃된다', async () => {
    // mutate가 성공한 것처럼 onSuccess 콜백을 즉시 실행하도록 흉내
    ownerMutate.mockImplementation((_data, opts) => opts?.onSuccess?.())
    const onClose = vi.fn()
    const user = userEvent.setup()
    render(<ChangePasswordModal isOpen onClose={onClose} scope="owner" />)

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: '변경' }))

    // 성공 즉시 로그아웃되면 안 됨 — 확인 화면으로만 바뀌어야 함
    expect(await screen.findByText('비밀번호가 변경되었습니다. 다시 로그인해주세요.')).toBeInTheDocument()
    expect(signOutMock).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: '확인' }))

    await waitFor(() => expect(signOutMock).toHaveBeenCalledTimes(1))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
