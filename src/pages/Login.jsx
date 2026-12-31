import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { AUTH_TOKEN_KEY, apiUrl } from "../utils/api";
import {
  SUPPORTED_LOGIN_ROLES,
  getLoginErrorMessage,
  normalizeLoginPayload,
} from "../utils/formContracts";

export default function Login() {
  const [loginData, setLoginData] = useState({
    email: "",
    password: "",
    role: "USER",
  });
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleChange = (e) => {
    setErrorMessage("");
    setLoginData({
      ...loginData,
      [e.target.name]: e.target.value,
    });
  };

  const loginUser = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    const validation = normalizeLoginPayload(loginData);
    if (!validation.valid) {
      setErrorMessage(validation.error);
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await axios.post(
        apiUrl("/api/users/login"),
        validation.payload
      );

      const token =
        typeof response?.data?.token === "string"
          ? response.data.token.trim()
          : "";

      if (!token) {
        setErrorMessage("Login failed. Invalid server response.");
        return;
      }

      localStorage.setItem(AUTH_TOKEN_KEY, token);
      navigate(loginData.role === "ADMIN" ? "/admin" : "/");
    } catch (error) {
      setErrorMessage(getLoginErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="store-form-page min-h-screen bg-black flex items-center justify-center px-5">
      {/* Background Glow */}
      <div className="absolute top-0 left-0 w-[400px] h-[400px] bg-yellow-500/20 blur-3xl rounded-full"></div>

      <div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-orange-500/20 blur-3xl rounded-full"></div>

      {/* Login Card */}
      <div className="relative w-full max-w-md bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[35px] p-10 shadow-2xl">
        <Link to="/" className="store-back-link">← Back to Luxora</Link>
        <h1 className="text-5xl font-black text-center mb-3 bg-gradient-to-r from-yellow-300 to-orange-500 bg-clip-text text-transparent">
          LUXORA
        </h1>

        <p className="text-center text-gray-400 mb-10">
          Login to your luxury jewelry account
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <form className="space-y-6" onSubmit={loginUser}>
          <div>
            <label htmlFor="login-email" className="block text-gray-300 mb-2">
              Email
            </label>

            <input
              id="login-email"
              type="email"
              name="email"
              value={loginData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              required
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-yellow-500"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-gray-300 mb-2"
            >
              Password
            </label>

            <input
              id="login-password"
              type="password"
              name="password"
              value={loginData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-yellow-500"
            />
          </div>

          <div>
            <label htmlFor="login-role" className="block text-gray-300 mb-2">
              Role
            </label>

            <select
              id="login-role"
              name="role"
              value={loginData.role}
              onChange={handleChange}
              required
              className="w-full bg-black/40 border border-white/10 rounded-2xl px-5 py-4 text-white outline-none focus:border-yellow-500"
            >
              {SUPPORTED_LOGIN_ROLES.map((role) => (
                <option key={role} value={role} className="bg-black text-white">
                  {role}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 text-black py-4 rounded-2xl text-lg font-bold hover:scale-105 transition duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="text-center text-gray-400 mt-8">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="text-yellow-400 hover:underline"
          >
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
