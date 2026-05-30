import {
  CognitoUserPool,
  type CognitoUserSession,
} from 'amazon-cognito-identity-js'

const userPool = new CognitoUserPool({
  UserPoolId: import.meta.env.VITE_COGNITO_USER_POOL_ID,
  ClientId: import.meta.env.VITE_COGNITO_CLIENT_ID,
})

export default userPool

export function getSession(): Promise<CognitoUserSession | null> {
  return new Promise((resolve, reject) => {
    const user = userPool.getCurrentUser()
    if (!user) {
      resolve(null)
      return
    }
    user.getSession((err: Error | null, session: CognitoUserSession | null) => {
      if (err) reject(err)
      else resolve(session)
    })
  })
}

export async function getAccessToken(): Promise<string | null> {
  const session = await getSession()
  if (!session || !session.isValid()) return null
  return session.getIdToken().getJwtToken()
}

export async function refreshSession(): Promise<void> {
  const session = await getSession()
  if (!session || !session.isValid()) {
    throw new Error('세션 갱신 실패')
  }
}

export function clearSession(): void {
  const user = userPool.getCurrentUser()
  user?.signOut()
}
