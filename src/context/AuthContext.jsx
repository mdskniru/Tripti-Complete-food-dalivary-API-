import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createUserWithEmailAndPassword, deleteUser, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import { api, getToken, setToken } from '../utils/api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from stored API token on mount
  useEffect(() => {
    let active = true;

    (async () => {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const { user } = await api.me();
        if (active) setCurrentUser(user);
      } catch {
        setToken(null);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  // Listen for Firebase auth state changes (keeps Google login persistent)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // If there's a Firebase user but no API token, auto-sync
      const isGoogleUser = firebaseUser?.providerData.some((provider) => provider.providerId === 'google.com');
      if (firebaseUser && isGoogleUser && !getToken()) {
        try {
          const { token, user } = await api.googleLogin({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || '',
            photoURL: firebaseUser.photoURL || '',
          });
          setToken(token);
          setCurrentUser(user);
        } catch {
          // Silent fail — user can retry manually
        } finally {
          setLoading(false);
        }
      }
    });
    return unsubscribe;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!getToken()) {
      setCurrentUser(null);
      return null;
    }
    const { user } = await api.me();
    setCurrentUser(user);
    return user;
  }, []);

  const signup = async (payload, verificationToken) => {
    const credential = await createUserWithEmailAndPassword(auth, payload.email, payload.password);
    try {
      const { token, user } = await api.signup({
        ...payload,
        firebaseUid: credential.user.uid,
        verificationToken,
      });
      setToken(token);
      setCurrentUser(user);
      return user;
    } catch (error) {
      try {
        await deleteUser(credential.user);
      } catch {
        // The Firebase account is freshly created; cleanup is best effort if the profile save fails.
      }
      try {
        await signOut(auth);
      } catch {
        // Keep the original signup error for the form.
      }
      throw error;
    }
  };

  const login = async (email, password, role) => {
    const { token, user } = await api.login({ email, password, role });
    setToken(token);
    setCurrentUser(user);
    return user;
  };

  const googleLogin = async () => {
    const result = await signInWithPopup(auth, googleProvider);
    const firebaseUser = result.user;
    const { token, user } = await api.googleLogin({
      uid: firebaseUser.uid,
      email: firebaseUser.email,
      displayName: firebaseUser.displayName || '',
      photoURL: firebaseUser.photoURL || '',
    });
    setToken(token);
    setCurrentUser(user);
    return user;
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // Token may already be invalid; clearing locally is enough.
    }
    // Also sign out of Firebase
    try {
      await signOut(auth);
    } catch {
      // Ignore Firebase sign-out errors
    }
    setToken(null);
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider value={{ currentUser, loading, signup, login, googleLogin, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}
