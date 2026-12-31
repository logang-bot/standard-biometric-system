import { useState } from 'react'
import { ForgotPasswordScreen } from './ForgotPasswordScreen'
import { LoginForm } from './LoginForm'
import { useLogin } from './useLogin'

export function LoginScreen() {
  const [hasForgotten, setForgotten] = useState(false)
  const login = useLogin()
  const { username, password } = login

  function forget() {
    password.onWrite('')
    setForgotten(true)
  }

  if (hasForgotten) return <ForgotPasswordScreen username={username.value} onBack={() => setForgotten(false)} />
  return <LoginForm login={login} onForgot={forget} />
}
