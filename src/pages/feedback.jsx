import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../utils/api";

function Feedback() {
  const navigate = useNavigate();
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [showComments, setShowComments] = useState(false);

  useEffect(() => {
    // Load submissions from SQLite Database via API
    async function loadFeedback() {
      try {
        const dbSubmissions = await api.submissions.getAll();
        setSubmissions(dbSubmissions);
      } catch (err) {
        console.error("Failed to load feedback from database:", err);
      }
    }
    loadFeedback();
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const downloadCorrectedFile = (submission, format) => {
    let content = "";
    let filename = "";

    if (format === "text") {
      content = submission.correctedContent || submission.content;
      filename = `${submission.title}-corrected.txt`;
    } else if (format === "pdf") {
      // Simple text-to-PDF (in production, use a library like jsPDF)
      content = submission.correctedContent || submission.content;
      filename = `${submission.title}-corrected.pdf`;
    }

    const element = document.createElement("a");
    element.setAttribute(
      "href",
      "data:text/plain;charset=utf-8," + encodeURIComponent(content)
    );
    element.setAttribute("download", filename);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const downloadOriginalFile = (file) => {
    const element = document.createElement("a");
    element.setAttribute("href", file.url || "#");
    element.setAttribute("download", file.name);
    element.style.display = "none";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#1c1917]">
      {/* Header */}
      <div className="bg-white border-b border-[#e7e1d5] sticky top-0 z-40 backdrop-blur-md bg-white/95">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#f3efe9] text-[#785131]">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 3.75H6.912a2.25 2.25 0 0 0-2.152 1.624L3 13.5v6.525c0 .621.504 1.125 1.125 1.125h15.75c.621 0 1.125-.504 1.125-1.125V13.5l-1.76-8.126a2.25 2.25 0 0 0-2.152-1.624H15" />
                </svg>
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#1c1917]">Feedback & Corrections</h1>
                <p className="text-[#6b5a4f] text-xs font-medium">Editor Comments & Changes</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => navigate("/dashboard")}
                className="bg-[#f3efe9] hover:bg-[#eae4d9] text-[#785131] px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 cursor-pointer">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                </svg>
                Back to Dashboard
              </button>
              <button 
                onClick={handleLogout}
                className="border border-[#e7e1d5] hover:bg-[#faf8f5] text-[#1c1917] px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer">
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Submissions List */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
              <h2 className="text-lg font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 3.75H6.912a2.25 2.25 0 0 0-2.152 1.624L3 13.5v6.525c0 .621.504 1.125 1.125 1.125h15.75c.621 0 1.125-.504 1.125-1.125V13.5l-1.76-8.126a2.25 2.25 0 0 0-2.152-1.624H15" />
                </svg>
                Submissions
              </h2>
              
              {submissions.length === 0 ? (
                <p className="text-[#6b5a4f] text-sm text-center py-8">No submissions yet</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {submissions.map(submission => (
                    <div
                      key={submission.id}
                      onClick={() => {
                        setSelectedSubmission(submission);
                        setShowComments(false);
                      }}
                      className={`
                        p-4
                        rounded-xl
                        cursor-pointer
                        transition-all
                        border
                        ${selectedSubmission?.id === submission.id
                          ? 'bg-[#faf8f5] border-[#785131]'
                          : 'bg-white border-[#e7e1d5] hover:border-[#c5bba6]'
                        }
                      `}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-semibold text-[#1c1917] text-sm">{submission.title}</p>
                          <p className="text-xs text-[#6b5a4f] mt-1">{submission.submittedAt}</p>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                          submission.status === "reviewed" 
                            ? (submission.decision === "approved"
                               ? "bg-green-50 border-green-200 text-green-700"
                               : submission.decision === "rejected"
                               ? "bg-red-50 border-red-200 text-red-700"
                               : "bg-green-50 border-green-200 text-green-700")
                            : submission.status === "pending"
                            ? "bg-yellow-50 border-yellow-200 text-yellow-700"
                            : "bg-gray-50 border-gray-200 text-gray-700"
                        }`}>
                          {submission.status === "reviewed" 
                            ? (submission.decision === "approved" ? "Approved" : submission.decision === "rejected" ? "Rejected" : "Reviewed") 
                            : submission.status === "pending" ? "Pending" : "Sent"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Detailed View */}
          <div className="lg:col-span-2">
            {selectedSubmission ? (
              <div className="space-y-6">
                {/* Work Details */}
                <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-[#1c1917]">{selectedSubmission.title}</h2>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold text-white ${
                      selectedSubmission.status === "reviewed" 
                        ? (selectedSubmission.decision === "rejected" ? "bg-red-700" : "bg-[#785131]")
                        : selectedSubmission.status === "pending"
                        ? "bg-yellow-600"
                        : "bg-gray-600"
                    }`}>
                      {selectedSubmission.status === "reviewed" 
                        ? (selectedSubmission.decision === "approved" ? "Approved by Editor" : selectedSubmission.decision === "rejected" ? "Changes Requested" : "Reviewed by Editor") 
                        : selectedSubmission.status === "pending" ? "Awaiting Review" : "Submitted"}
                    </span>
                  </div>

                  <div className="mb-6 pb-6 border-b border-[#e7e1d5] grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-[#6b5a4f] uppercase tracking-wider font-semibold">Submitted At</p>
                      <p className="text-sm text-[#1c1917] font-medium mt-0.5">{selectedSubmission.submittedAt}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#6b5a4f] uppercase tracking-wider font-semibold">Word Count</p>
                      <p className="text-sm text-[#1c1917] font-medium mt-0.5">{selectedSubmission.content.split(/\s+/).filter(w => w).length} words</p>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-[#6b5a4f] mb-3">Your Work</h3>
                    <div className="bg-[#faf8f5] p-6 rounded-xl border border-[#e7e1d5] max-h-64 overflow-y-auto">
                      <p className="text-[#1c1917] font-serif leading-relaxed whitespace-pre-wrap">
                        {selectedSubmission.content}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Writer's Notes */}
                <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-[#6b5a4f] mb-3">Your Notes for Editor</h3>
                  <div className="bg-[#faf8f5] p-5 rounded-xl border border-[#e7e1d5]">
                    <p className="text-[#1c1917] text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedSubmission.notes}
                    </p>
                  </div>
                </div>

                {/* Editor Comments & Corrections */}
                {selectedSubmission.status === "reviewed" && (
                  <div className="space-y-6">
                    {/* Approval Decision Banner */}
                    <div className={`p-4 rounded-xl border flex items-center gap-3 text-left ${
                      selectedSubmission.decision === "approved"
                        ? "bg-green-50 border-green-200 text-green-800"
                        : selectedSubmission.decision === "rejected"
                        ? "bg-red-50 border-red-200 text-red-800"
                        : "bg-[#faf8f5] border-[#e7e1d5] text-[#6b5a4f]"
                    }`}>
                      {selectedSubmission.decision === "approved" ? (
                        <>
                          <div className="w-8 h-8 rounded-full bg-green-100 text-green-700 flex items-center justify-center shrink-0 font-bold">
                            ✓
                          </div>
                          <div>
                            <p className="text-sm font-bold">Work Approved by Editor</p>
                            <p className="text-xs text-green-700 mt-0.5">The editor approved this submission. Check the corrected version and comments below.</p>
                          </div>
                        </>
                      ) : selectedSubmission.decision === "rejected" ? (
                        <>
                          <div className="w-8 h-8 rounded-full bg-red-100 text-red-700 flex items-center justify-center shrink-0 font-bold">
                            ✗
                          </div>
                          <div>
                            <p className="text-sm font-bold">Work Rejected / Changes Requested</p>
                            <p className="text-xs text-red-700 mt-0.5">The editor requested revisions on this submission. Please review the feedback below.</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="w-8 h-8 rounded-full bg-[#f3efe9] text-[#785131] flex items-center justify-center shrink-0">
                            📝
                          </div>
                          <div>
                            <p className="text-sm font-bold">Review Completed</p>
                            <p className="text-xs text-[#8c7a6b] mt-0.5">The editor completed the review for this submission. See feedback below.</p>
                          </div>
                        </>
                      )}
                    </div>
                    {/* Corrected Content */}
                    <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                        </svg>
                        Corrected Version
                      </h3>
                      <div className="bg-[#faf8f5] p-6 rounded-xl border border-[#e7e1d5] max-h-64 overflow-y-auto mb-6">
                        <p className="text-[#1c1917] font-serif leading-relaxed whitespace-pre-wrap">
                          {selectedSubmission.correctedContent || selectedSubmission.content}
                        </p>
                      </div>

                      <div className="space-y-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#6b5a4f]">Download corrected version</p>
                        <div className="flex gap-3">
                          <button
                            onClick={() => downloadCorrectedFile(selectedSubmission, "text")}
                            className="flex-1 border border-[#e7e1d5] hover:bg-[#faf8f5] text-[#1c1917] py-2.5 rounded-xl font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Download as Text
                          </button>
                          <button
                            onClick={() => downloadCorrectedFile(selectedSubmission, "pdf")}
                            className="flex-1 bg-[#785131] hover:bg-[#5c3e25] text-white py-2.5 rounded-xl font-semibold transition flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            Download as PDF
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Editor Comments */}
                    <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
                      <h3 className="text-lg font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25Z" />
                        </svg>
                        Editor Comments
                      </h3>
                      <div className="space-y-4">
                        <div className="bg-[#faf8f5] p-4 rounded-xl border border-[#e7e1d5]">
                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-8 h-8 rounded-full bg-[#f3efe9] text-[#785131] flex items-center justify-center font-bold text-xs">
                              ED
                            </div>
                            <div className="flex-1">
                              <p className="font-semibold text-sm text-[#1c1917]">Editor Feedback</p>
                              <p className="text-[10px] text-[#6b5a4f]">{selectedSubmission.submittedAt}</p>
                            </div>
                          </div>
                          <p className="text-sm text-[#1c1917] leading-relaxed whitespace-pre-wrap">
                            {selectedSubmission.editorComments || "No overall comments provided."}
                          </p>
                        </div>

                        {selectedSubmission.suggestions && selectedSubmission.suggestions.length > 0 ? (
                          <div className="bg-[#faf8f5] p-4 rounded-xl border border-[#e7e1d5]">
                            <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-[#1c1917]">
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-[#785131]">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a3 3 0 1 0-2.243-5.01c-.2.204-.33.76H7.5A3 3 0 0 1 12 4.5" />
                              </svg>
                              Suggestions
                            </div>
                            <ul className="text-xs text-[#6b5a4f] space-y-2 mt-2 leading-relaxed">
                              {selectedSubmission.suggestions.map((sug, idx) => (
                                <li key={idx}>{sug}</li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <div className="bg-[#faf8f5] p-4 rounded-xl border border-[#e7e1d5] text-center text-xs text-[#8c7a6b] italic">
                            No line suggestions provided.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Uploaded Files */}
                    {selectedSubmission.uploadedFiles.length > 0 && (
                      <div className="bg-white rounded-2xl border border-[#e7e1d5] p-6 shadow-sm">
                        <h3 className="text-lg font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739a3.125 3.125 0 0 1-3.125 3.125H12v-9h3.25a3.125 3.125 0 0 1 3.125 3.125v2.75Z" />
                          </svg>
                          Original Uploaded Files
                        </h3>
                        <div className="space-y-3">
                          {selectedSubmission.uploadedFiles.map(file => (
                            <div key={file.id} className="flex items-center justify-between bg-[#faf8f5] p-4 rounded-xl border border-[#e7e1d5]">
                              <div className="flex items-center gap-3">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                                </svg>
                                <div>
                                  <p className="text-sm font-semibold text-[#1c1917]">{file.name}</p>
                                  <p className="text-xs text-[#6b5a4f]">{file.size} KB</p>
                                </div>
                              </div>
                              <button
                                onClick={() => downloadOriginalFile(file)}
                                className="bg-[#785131] hover:bg-[#5c3e25] text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                              >
                                Download
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {selectedSubmission.status === "pending" && (
                  <div className="bg-yellow-50/50 rounded-2xl border border-yellow-200 p-6 shadow-sm">
                    <div className="flex items-start gap-4">
                      <div className="p-2 bg-yellow-100/50 rounded-xl text-yellow-700">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-yellow-900">Awaiting Review</h3>
                        <p className="text-sm text-yellow-800 mt-1 leading-relaxed">
                          Your work is in the editor's queue. You'll receive feedback soon!
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-[#e7e1d5] p-12 shadow-sm text-center">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-12 h-12 text-[#a89f91] mx-auto mb-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                </svg>
                <p className="text-[#6b5a4f] text-sm">Select a submission to view feedback</p>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

export default Feedback;
