import { 
  signInWithEmailAndPassword, 
  signInWithPopup,
  GoogleAuthProvider,
  signOut, 
  onAuthStateChanged,
  User 
} from "firebase/auth";
import { auth } from "./firebase";

export const loginWithEmail = async (email: string, password: string) => {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await userCredential.user.getIdToken();
    return { user: userCredential.user, token: idToken, error: null };
  } catch (error: any) {
    let errorMessage = "Failed to sign in";
    
    if (error.code === "auth/invalid-email") {
      errorMessage = "Invalid email address";
    } else if (error.code === "auth/user-disabled") {
      errorMessage = "User account has been disabled";
    } else if (error.code === "auth/user-not-found") {
      errorMessage = "No user found with this email";
    } else if (error.code === "auth/wrong-password") {
      errorMessage = "Incorrect password";
    } else if (error.code === "auth/invalid-credential") {
      errorMessage = "Invalid email or password";
    } else if (error.code === "auth/network-request-failed") {
      errorMessage = "Network error. Please check your connection";
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { user: null, token: null, error: errorMessage };
  }
};

export const loginWithGoogle = async () => {
  try {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    const idToken = await userCredential.user.getIdToken();
    return { user: userCredential.user, token: idToken, error: null };
  } catch (error: any) {
    let errorMessage = "Failed to sign in with Google";
    
    if (error.code === "auth/popup-closed-by-user") {
      errorMessage = "Sign in cancelled";
    } else if (error.code === "auth/popup-blocked") {
      errorMessage = "Popup blocked. Please allow popups for this site.";
    } else if (error.code === "auth/network-request-failed") {
      errorMessage = "Network error. Please check your connection";
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return { user: null, token: null, error: errorMessage };
  }
};

export const getIdToken = async (): Promise<string | null> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return null;
    }
    return await user.getIdToken();
  } catch (error) {
    console.error("Error getting ID token:", error);
    return null;
  }
};

export const getIdTokenForceRefresh = async (): Promise<string | null> => {
  try {
    const user = auth.currentUser;
    if (!user) {
      return null;
    }
    return await user.getIdToken(true);
  } catch (error) {
    console.error("Error refreshing ID token:", error);
    return null;
  }
};

export const logout = async () => {
  try {
    await signOut(auth);
    return { error: null };
  } catch (error: any) {
    return { error: error.message || "Failed to sign out" };
  }
};

export const getCurrentUser = (): Promise<User | null> => {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
};

export const onAuthStateChange = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, callback);
};

