import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const navigateMock = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

const signInMock = vi.fn()
vi.mock('../../hooks/useAuth.ts', () => ({
  useAuth: () => ({ signIn: signInMock }),
}))

import LoginPage from './LoginPage.tsx'

function renderPage() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  )
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.resetAllMocks()
  })

  it('기본 진입 시 "사장님" 탭이 선택돼 있고 매장코드 입력칸이 안 보인다', () => {
    renderPage()

    expect(screen.getByRole('button', { name: '사장님' }).className).toContain('tabActive')
    expect(screen.getByRole('button', { name: '직원' }).className).not.toContain('tabActive')
    expect(screen.queryByPlaceholderText('매장 코드')).not.toBeInTheDocument()
  })

  it('"직원" 탭 클릭 시 매장코드 입력칸이 나타난다', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: '직원' }))

    expect(screen.getByRole('button', { name: '직원' }).className).toContain('tabActive')
    expect(screen.getByPlaceholderText('매장 코드')).toBeInTheDocument()
  })

  it('사장님 탭에서 로그인하면 signIn이 isStaff=false, shopSlug=undefined로 호출된다', async () => {
    signInMock.mockResolvedValue({ role: 'OWNER' })
    const user = userEvent.setup()
    renderPage()

    await user.type(screen.getByPlaceholderText('이메일'), 'owner@vela.com')
    await user.type(screen.getByPlaceholderText('비밀번호'), 'password123')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(1))
    expect(signInMock).toHaveBeenCalledWith('owner@vela.com', 'password123', false, undefined)
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/owner/dashboard', { replace: true }))
  })

  it('직원 탭에서 로그인하면 signIn이 isStaff=true, shopSlug까지 정확히 전달된다 (2026-10-25 회귀 방지)', async () => {
    signInMock.mockResolvedValue({ role: 'STAFF' })
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: '직원' }))
    await user.type(screen.getByPlaceholderText('이메일'), 'staff@vela.com')
    await user.type(screen.getByPlaceholderText('비밀번호'), 'password123')
    await user.type(screen.getByPlaceholderText('매장 코드'), 'shop-abc')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    await waitFor(() => expect(signInMock).toHaveBeenCalledTimes(1))
    expect(signInMock).toHaveBeenCalledWith('staff@vela.com', 'password123', true, 'shop-abc')
    await waitFor(() => expect(navigateMock).toHaveBeenCalledWith('/shop/dashboard', { replace: true }))
  })

  it('직원 탭인데 매장코드가 비어있으면 signIn 호출 자체를 안 하고 에러 메시지를 보여준다', async () => {
    const user = userEvent.setup()
    renderPage()

    await user.click(screen.getByRole('button', { name: '직원' }))
    await user.type(screen.getByPlaceholderText('이메일'), 'staff@vela.com')
    await user.type(screen.getByPlaceholderText('비밀번호'), 'password123')
    await user.click(screen.getByRole('button', { name: '로그인' }))

    expect(await screen.findByText('이메일, 비밀번호, 매장 코드를 입력해주세요.')).toBeInTheDocument()
    expect(signInMock).not.toHaveBeenCalled()
  })
})
