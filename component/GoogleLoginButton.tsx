'use client'

import Script from 'next/script'
import { createClient } from '@/utils/supabase/client'
import type { accounts, CredentialResponse } from 'google-one-tap'
import { useRouter } from 'next/navigation'

declare const google: { accounts: accounts }

// generate nonce to use for google id token sign-in
const generateNonce = async (): Promise<string[]> => {
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    const encoder = new TextEncoder()
    const encodedNonce = encoder.encode(nonce)
    const hashBuffer = await crypto.subtle.digest('SHA-256', encodedNonce)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const hashedNonce = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')

    return [nonce, hashedNonce]
}

const GoogleLoginButton = () => {
    const supabase = createClient()
    const router = useRouter()

    const initializeGoogleSignIn = async () => {
        console.log('Initializing Google One Tap')
        const [nonce, hashedNonce] = await generateNonce()
        console.log('Nonce: ', nonce, hashedNonce)

        /* global google */
        google.accounts.id.initialize({
            client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
            callback: async (response: CredentialResponse) => {
                try {
                    // send id token returned in response.credential to supabase
                    const { data, error } = await supabase.auth.signInWithIdToken({
                        provider: 'google',
                        token: response.credential,
                        nonce,
                    })

                    if (error) throw error
                    console.log('Session data: ', data)
                    console.log('Successfully logged in with Google One Tap')

                    // redirect to protected page
                    router.push('/')
                } catch (error) {
                    console.error('Error logging in with Google One Tap', error)
                }
            },
            nonce: hashedNonce,
            // with chrome's removal of third-party cookies, we need to use FedCM instead (https://developers.google.com/identity/gsi/web/guides/fedcm-migration)
            use_fedcm_for_prompt: true,
        })

        // render the google sign-in button
        const buttonDiv = document.getElementById('google-signin-btn')
        if (buttonDiv) {
            google.accounts.id.renderButton(buttonDiv, {
                type: 'standard',
                shape: 'pill',    // pill(丸型), rectangular(四角)
                theme: 'outline',
                text: 'signin_with',
                size: 'large',
                width: 250
            })
        }
    }

    return (
        <>
            <Script
                onReady={() => void initializeGoogleSignIn()}
                src="https://accounts.google.com/gsi/client"
            />
            <div id="google-signin-btn"></div>
        </>
    )
}

export default GoogleLoginButton