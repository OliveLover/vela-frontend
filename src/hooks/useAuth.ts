import { CognitoUser, AuthenticationDetails } from 'amazon-cognito-identity-js'
import userPool from '../lib/cognito.ts'
import { useAuthStore } from '../store/authStore.ts'

export const useAuth = () => {
  const { setAuth, clearAuth } = useAuthStore()

  const signIn = (email: string, password: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      const user = new CognitoUser({
        Username: email,
        Pool: userPool,
      })

      const authDetails = new AuthenticationDetails({
        Username: email,
        Password: password,
      })

      user.authenticateUser(authDetails, {
        onSuccess: (result) => {
          const token = result.getIdToken().getJwtToken()
          const payload = result.getIdToken().decodePayload()

          setAuth(
            {
              userId: payload.sub,
              email: payload.email,
              name: payload.name,
              role: payload['custom:role'],
              brandId: payload['custom:brandId'],
              shopId: payload['custom:shopId'],
            },
            token
          )

          localStorage.setItem('vela-token', token)
          resolve()
        },
        onFailure: (err) => {
          reject(err)
        },
        newPasswordRequired: () => {
          reject(new Error('NEW_PASSWORD_REQUIRED'))
        },
      })
    })
  }

  const signOut = () => {
    const user = userPool.getCurrentUser()
    if (user) user.signOut()
    clearAuth()
    localStorage.removeItem('vela-token')
  }

  return { signIn, signOut }
}
