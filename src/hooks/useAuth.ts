import { AuthenticationDetails, CognitoUser } from 'amazon-cognito-identity-js'
import userPool, { clearSession } from '../lib/cognito.ts'
import { logout } from '../lib/auth.ts'
import { useAuthStore } from '../store/authStore.ts'

export const useAuth = () => {
  const { setAuth, clearAuth } = useAuthStore()

  const signIn = (email: string, password: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      const user = new CognitoUser({ Username: email, Pool: userPool })
      const authDetails = new AuthenticationDetails({
        Username: email,
        Password: password,
      })

      user.authenticateUser(authDetails, {
        onSuccess: (result) => {
          const payload = result.getIdToken().decodePayload()
          setAuth({
            userId: payload.sub,
            email: payload.email,
            name: payload.name,
            role: payload['custom:role'],
            shopId: payload['custom:shopId'],
            picture: payload.picture,
          })
          resolve()
        },
        onFailure: (err) => reject(err),
        newPasswordRequired: () => reject(new Error('NEW_PASSWORD_REQUIRED')),
      })
    })
  }

  const signOut = async () => {
    clearSession() // Cognito SDK 세션 + vela-social-tokens 삭제
    clearAuth()    // authStore 초기화
    await logout() // vela_id_token 삭제 + 백엔드 쿠키 삭제 + /login 이동
  }

  return { signIn, signOut }
}
