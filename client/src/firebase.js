import { initializeApp }             from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey:            'AIzaSyDtlVqED74HgNRYuAujgT_s-INiYaU7cJo',
  authDomain:        'karaoke-a4144.firebaseapp.com',
  projectId:         'karaoke-a4144',
  storageBucket:     'karaoke-a4144.firebasestorage.app',
  messagingSenderId: '439180697079',
  appId:             '1:439180697079:web:a536cdb42b94d7d61b22f2',
  measurementId:     'G-0T16G719P6',
}

const app      = initializeApp(firebaseConfig)
export const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export const signInWithGoogle = () => signInWithPopup(auth, provider)
export const signOutUser      = () => signOut(auth)
export const onAuth           = (cb) => onAuthStateChanged(auth, cb)
