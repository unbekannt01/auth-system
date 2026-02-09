import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { authAPI } from "../service/api";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(
    localStorage.getItem("accessToken"),
  );
  const [refreshToken, setRefreshToken] = useState(
    localStorage.getItem("refreshToken"),
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Prevent multiple auth checks
  const authCheckDone = useRef(false);

  // Check if user is authenticated on mount (ONLY ONCE)
  useEffect(() => {
    const checkAuth = async () => {
      if (authCheckDone.current) return; // Already checked
      
      if (accessToken) {
        try {
          const response = await authAPI.getCurrentUser();
          setUser(response.data.data);
          authCheckDone.current = true;
        } catch (err) {
          console.error("Auth check failed:", err);
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          setAccessToken(null);
          setRefreshToken(null);
        }
      }
      setLoading(false);
    };

    checkAuth();
  }, []); // Empty dependency array - runs only once

  const register = useCallback(
    async (email, username, password, confirmPassword) => {
      try {
        setLoading(true);
        setError(null);

        const response = await authAPI.register({
          email,
          username,
          password,
          confirmPassword,
        });

        return response.data;
      } catch (err) {
        console.error("Registration error:", err);

        const message = err.response?.data?.message || "Registration failed";

        if (
          err.response?.data?.errors &&
          Array.isArray(err.response.data.errors)
        ) {
          const errorMessages = err.response.data.errors
            .map((e) => e.message || e)
            .join(", ");
          setError(errorMessages);
          throw new Error(errorMessages);
        }

        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const login = useCallback(async (emailOrUsername, password) => {
    try {
      setLoading(true);
      setError(null);

      const response = await authAPI.login({
        emailOrUsername,
        password,
      });

      const {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        user: userData,
      } = response.data.data;

      localStorage.setItem("accessToken", newAccessToken);
      localStorage.setItem("refreshToken", newRefreshToken);

      setAccessToken(newAccessToken);
      setRefreshToken(newRefreshToken);
      setUser(userData);
      authCheckDone.current = true;

      return response.data;
    } catch (err) {
      const message = err.response?.data?.message || "Login failed";
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      localStorage.removeItem("accessToken");
      localStorage.removeItem("refreshToken");
      setAccessToken(null);
      setRefreshToken(null);
      setUser(null);
      setError(null);
      authCheckDone.current = false;
    }
  }, []);

  const completeProfile = useCallback(async (profileData) => {
    try {
      setLoading(true);
      setError(null);

      const response = await authAPI.completeProfile(profileData);
      const updatedUser = response.data.data;
      setUser(updatedUser);

      return response.data;
    } catch (err) {
      const message = err.response?.data?.message || "Failed to complete profile";
      setError(message);
      throw new Error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const updateUser = useCallback((userData) => {
    setUser(userData);
  }, []);

  const isAuthenticated = !!accessToken && !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken,
        loading,
        error,
        isAuthenticated,
        register,
        login,
        logout,
        completeProfile,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

export default AuthContext;