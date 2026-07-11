import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../utils/api";

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Basic validation
    const newErrors = {};
    if (!email) newErrors.email = "Email is required";
    if (!password) newErrors.password = "Password is required";
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      const user = await api.auth.login(email, password);
      localStorage.setItem("user", JSON.stringify(user));
      
      // Redirect to dashboard
      navigate("/dashboard");
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || "Incorrect email or password";
      setErrors({ email: errMsg });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-[#faf8f5] relative overflow-hidden">
      
      {/* Decorative background elements */}
      <div className="absolute inset-0 pointer-events-none opacity-40">
        <div className="absolute top-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-[#f3efe9] blur-[120px]"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[35vw] h-[35vw] rounded-full bg-[#eae4d9] blur-[100px]"></div>
      </div>

      <div className="relative w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-[#e7e1d5]">

          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#f3efe9] text-[#785131] mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-7 h-7">
                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[#1c1917]">
              Write It Up
            </h1>
            <p className="text-[#6b5a4f] mt-2 text-sm font-medium">
              Your Creative Writing Companion
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="mb-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Email Address
              </label>
              <input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors({...errors, email: ""});
                }}
                className={`
                  w-full
                  border
                  rounded-xl
                  px-4
                  py-3
                  text-sm
                  focus:outline-none
                  transition
                  ${errors.email ? 'border-red-300 bg-red-50/50' : 'border-[#e7e1d5] bg-white hover:border-[#c5bba6]'}
                  focus:ring-2
                  focus:ring-[#926b47]/20
                  focus:border-[#926b47]
                  text-[#1c1917]
                  placeholder-[#a89f91]
                `}
              />
              {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
            </div>

            <div className="mb-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Password
              </label>
              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) setErrors({...errors, password: ""});
                }}
                className={`
                  w-full
                  border
                  rounded-xl
                  px-4
                  py-3
                  text-sm
                  focus:outline-none
                  transition
                  ${errors.password ? 'border-red-300 bg-red-50/50' : 'border-[#e7e1d5] bg-white hover:border-[#c5bba6]'}
                  focus:ring-2
                  focus:ring-[#926b47]/20
                  focus:border-[#926b47]
                  text-[#1c1917]
                  placeholder-[#a89f91]
                `}
              />
              {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password}</p>}
            </div>

            <button
              type="submit"
              className="
                w-full
                bg-[#785131]
                hover:bg-[#5c3e25]
                text-white
                py-3
                rounded-xl
                font-semibold
                transition-all
                duration-200
                shadow-sm
                hover:shadow-md
                cursor-pointer
              "
            >
              Login to Your Work
            </button>
          </form>

          {/* Test Credentials Box */}
          <div className="mt-6 p-4 bg-[#faf8f5] border border-[#e7e1d5] rounded-xl text-xs text-[#6b5a4f] space-y-1">
            <p className="font-bold text-[#785131] uppercase tracking-wider mb-1.5 text-[10px]">Demo Profiles (Password: password)</p>
            <div className="flex justify-between items-center pb-1 border-b border-[#f3efe9]">
              <span>✍️ Writer Jane</span>
              <span className="font-mono text-[10px] text-[#785131] bg-[#f3efe9] px-1.5 py-0.5 rounded">writer@example.com</span>
            </div>
            <div className="flex justify-between items-center">
              <span>👓 Editor John</span>
              <span className="font-mono text-[10px] text-[#785131] bg-[#f3efe9] px-1.5 py-0.5 rounded">editor@example.com</span>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-[#e7e1d5]">
            <p className="text-center text-[#6b5a4f] text-sm">
              Don't have an account?{" "}
              <Link to="/register" className="font-semibold text-[#785131] hover:text-[#5c3e25] underline underline-offset-4">
                Create one
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default Login;