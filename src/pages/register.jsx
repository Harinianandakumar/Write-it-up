import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../utils/api";

function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "writer",
    writerType: "fiction",
  });
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) setErrors(prev => ({...prev, [name]: ""}));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    const newErrors = {};
    if (!formData.fullName) newErrors.fullName = "Full name is required";
    if (!formData.email) newErrors.email = "Email is required";
    if (!formData.password) newErrors.password = "Password is required";
    if (formData.password.length < 6) newErrors.password = "Password must be at least 6 characters";
    if (formData.password !== formData.confirmPassword) newErrors.confirmPassword = "Passwords do not match";

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      await api.auth.register({
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        role: formData.role || "writer",
        writerType: formData.role === "editor" ? "editor" : formData.writerType
      });
      
      setSuccess(true);
      setTimeout(() => {
        // Redirect to login after success
        navigate("/login");
      }, 2000);
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || "Registration failed";
      setErrors({ email: errMsg });
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-[#faf8f5] relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none opacity-40">
          <div className="absolute top-[-10%] right-[-10%] w-[40vw] h-[40vw] rounded-full bg-[#f3efe9] blur-[120px]"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[35vw] h-[35vw] rounded-full bg-[#eae4d9] blur-[100px]"></div>
        </div>
        <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl p-8 border border-[#e7e1d5] text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-green-50 text-green-700 mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-[#1c1917] mb-2">Welcome to Write It Up!</h2>
          <p className="text-[#6b5a4f] text-sm mb-4">Your account has been created successfully.</p>
          <p className="text-xs text-[#926b47] font-medium animate-pulse">Redirecting to login...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-[#faf8f5] relative overflow-hidden">
      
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
              Create Account
            </h1>
            <p className="text-[#6b5a4f] mt-2 text-sm font-medium">
              Join our community of writers
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Full Name */}
            <div className="mb-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Full Name
              </label>
              <input
                type="text"
                name="fullName"
                placeholder="Your full name"
                value={formData.fullName}
                onChange={handleChange}
                className={`
                  w-full
                  border
                  rounded-xl
                  px-4
                  py-3
                  text-sm
                  focus:outline-none
                  transition
                  ${errors.fullName ? 'border-red-300 bg-red-50/50' : 'border-[#e7e1d5] bg-white hover:border-[#c5bba6]'}
                  focus:ring-2
                  focus:ring-[#926b47]/20
                  focus:border-[#926b47]
                  text-[#1c1917]
                  placeholder-[#a89f91]
                `}
              />
              {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName}</p>}
            </div>

            {/* Email */}
            <div className="mb-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                placeholder="your@email.com"
                value={formData.email}
                onChange={handleChange}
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

            {/* Role Selection */}
            <div className="mb-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                I am registering as a
              </label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setFormData(prev => ({ ...prev, role: "writer" }));
                    if (errors.role) setErrors(prev => ({ ...prev, role: "" }));
                  }}
                  className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    formData.role === "writer"
                      ? "bg-[#785131] text-white border-[#785131]"
                      : "bg-white text-[#6b5a4f] border-[#e7e1d5] hover:border-[#c5bba6]"
                  }`}
                >
                  Writer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormData(prev => ({ ...prev, role: "editor" }));
                    if (errors.role) setErrors(prev => ({ ...prev, role: "" }));
                  }}
                  className={`flex-1 py-3 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                    formData.role === "editor"
                      ? "bg-[#785131] text-white border-[#785131]"
                      : "bg-white text-[#6b5a4f] border-[#e7e1d5] hover:border-[#c5bba6]"
                  }`}
                >
                  Editor
                </button>
              </div>
            </div>

            {/* Writer Type */}
            {formData.role === "writer" && (
              <div className="mb-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                  Writer Type
                </label>
                <select
                  name="writerType"
                  value={formData.writerType}
                  onChange={handleChange}
                  className="
                    w-full
                    border
                    border-[#e7e1d5]
                    bg-white
                    rounded-xl
                    px-4
                    py-3
                    text-sm
                    focus:outline-none
                    focus:ring-2
                    focus:ring-[#926b47]/20
                    focus:border-[#926b47]
                    hover:border-[#c5bba6]
                    text-[#1c1917]
                  "
                >
                  <option value="fiction">Fiction Writer</option>
                  <option value="nonfiction">Non-Fiction Writer</option>
                  <option value="poetry">Poet</option>
                  <option value="technical">Technical Writer</option>
                  <option value="other">Other</option>
                </select>
              </div>
            )}

            {/* Password */}
            <div className="mb-4">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Password
              </label>
              <input
                type="password"
                name="password"
                placeholder="At least 6 characters"
                value={formData.password}
                onChange={handleChange}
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

            {/* Confirm Password */}
            <div className="mb-6">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">
                Confirm Password
              </label>
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className={`
                  w-full
                  border
                  rounded-xl
                  px-4
                  py-3
                  text-sm
                  focus:outline-none
                  transition
                  ${errors.confirmPassword ? 'border-red-300 bg-red-50/50' : 'border-[#e7e1d5] bg-white hover:border-[#c5bba6]'}
                  focus:ring-2
                  focus:ring-[#926b47]/20
                  focus:border-[#926b47]
                  text-[#1c1917]
                  placeholder-[#a89f91]
                `}
              />
              {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword}</p>}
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
              Create My Account
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-[#e7e1d5]">
            <p className="text-center text-[#6b5a4f] text-sm">
              Already have an account?{" "}
              <Link to="/login" className="font-semibold text-[#785131] hover:text-[#5c3e25] underline underline-offset-4">
                Login here
              </Link>
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default Register;
