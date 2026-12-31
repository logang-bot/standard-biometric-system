import { useState } from 'react'
import { ForgotPasswordScreen } from './ForgotPasswordScreen'
import { LoginForm } from './LoginForm'

export function LoginScreen() {
  const [hasForgotten, setForgotten] = useState(false)
  if (hasForgotten) return <ForgotPasswordScreen onBack={() => setForgotten(false)} />
  return <LoginForm onForgot={() => setForgotten(true)} />
}
