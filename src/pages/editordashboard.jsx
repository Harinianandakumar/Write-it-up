import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../utils/api";

function EditorDashboard() {
  const navigate = useNavigate();
  
  // State variables
  const [submissions, setSubmissions] = useState([]);
  const [activeFolder, setActiveFolder] = useState("inbox"); // inbox, working, reviewed, starred, all
  const [selectedSub, setSelectedSub] = useState(null);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState(null);
  const [editorUser, setEditorUser] = useState({ fullName: "Editor John", email: "editor@example.com" });

  // Workspace Edit States
  const [editText, setEditText] = useState("");
  const [editorComments, setEditorComments] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [newSuggestion, setNewSuggestion] = useState("");

  // Editor Pad Typography Settings
  const [fontFamily, setFontFamily] = useState("font-serif");
  const [fontSize, setFontSize] = useState(16);
  const [lineHeight, setLineHeight] = useState(1.5);
  const [alignment, setAlignment] = useState("left");

  // Floating panel open state
  const [isOpen, setIsOpen] = useState(false);

  // Highlighting and selection states
  const [highlights, setHighlights] = useState([]);
  const [selectionInfo, setSelectionInfo] = useState(null);
  const [newHighlightSuggestion, setNewHighlightSuggestion] = useState("");
  const [showDecisionModal, setShowDecisionModal] = useState(false);


  // Sync isOpen when selectedSub is updated
  useEffect(() => {
    if (selectedSub) {
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, [selectedSub]);

  // Close preview with animation
  const handleClosePreview = () => {
    setIsOpen(false);
    setTimeout(() => {
      setSelectedSub(null);
      setIsFocusMode(false);
    }, 300); // matches duration-300
  };

  // Change sidebar folders smoothly with animation
  const handleFolderClick = (folder) => {
    if (selectedSub) {
      handleClosePreview();
      setTimeout(() => {
        setActiveFolder(folder);
      }, 300);
    } else {
      setActiveFolder(folder);
    }
  };

  // Get text character offset of browser selection relative to parent element
  const getSelectionOffset = (parent, selection) => {
    try {
      const range = selection.getRangeAt(0);
      const preCaretRange = range.cloneRange();
      preCaretRange.selectNodeContents(parent);
      preCaretRange.setEnd(range.startContainer, range.startOffset);
      return preCaretRange.toString().length;
    } catch (e) {
      return 0;
    }
  };

  // Render text with interactive highlights and tooltip overlays
  const renderContentWithHighlights = (content, highlightsList) => {
    if (!content) return "";
    if (!highlightsList || highlightsList.length === 0) return content;

    const validHighlights = highlightsList.filter(
      hl => hl.start !== undefined && hl.end !== undefined && hl.start !== hl.end
    );

    if (validHighlights.length === 0) return content;

    const sorted = [...validHighlights].sort((a, b) => a.start - b.start);
    
    const elements = [];
    let lastIndex = 0;

    sorted.forEach((hl, index) => {
      if (hl.start < lastIndex || hl.end > content.length || hl.start > content.length) return;

      if (hl.start > lastIndex) {
        elements.push(content.substring(lastIndex, hl.start));
      }

      elements.push(
        <span 
          key={`hl-${index}-${hl.start}`} 
          className="bg-red-50 text-red-700 border-b-2 border-red-400 px-1 rounded font-bold cursor-pointer hover:bg-red-100 transition-colors relative group inline"
        >
          {content.substring(hl.start, hl.end)}
          
          <span className="invisible group-hover:visible absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-[#785131] text-white text-xs px-2.5 py-1.5 rounded-lg shadow-xl z-50 min-w-48 max-w-xs text-center border border-[#8e623d] pointer-events-none select-none font-sans normal-case whitespace-normal font-medium">
            <span className="font-bold block text-[10px] uppercase text-amber-200 mb-0.5 tracking-wider">Suggestions</span>
            {hl.suggestion}
          </span>
        </span>
      );

      lastIndex = hl.end;
    });

    if (lastIndex < content.length) {
      elements.push(content.substring(lastIndex));
    }

    return elements;
  };

  // Handle selection in Editor Mode Textarea
  const handleTextareaSelect = (e) => {
    const target = e.target;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    if (start !== end) {
      const selectedText = target.value.substring(start, end).trim();
      if (!selectedText) return;

      const textBefore = target.value.substring(0, start);
      const lineNo = textBefore.split("\n").length;

      setSelectionInfo({
        text: selectedText,
        start,
        end,
        lineNo
      });
    }
  };

  // Add highlighted suggestion
  const handleAddHighlightSuggestion = async () => {
    if (!selectionInfo || !newHighlightSuggestion.trim()) return;

    const formattedSug = `Line ${selectionInfo.lineNo}: '${selectionInfo.text}' -> ${newHighlightSuggestion.trim()}`;
    const updatedSuggestions = [...suggestions, formattedSug];
    setSuggestions(updatedSuggestions);

    const newHighlight = {
      start: selectionInfo.start,
      end: selectionInfo.end,
      text: selectionInfo.text,
      suggestion: newHighlightSuggestion.trim(),
      lineNo: selectionInfo.lineNo
    };
    const updatedHighlights = [...highlights, newHighlight];
    setHighlights(updatedHighlights);

    try {
      await api.submissions.update(selectedSub.id, {
        suggestions: updatedSuggestions,
        highlights: updatedHighlights
      });

      const updatedSubmissions = submissions.map(sub => {
        if (sub.id === selectedSub.id) {
          return {
            ...sub,
            suggestions: updatedSuggestions,
            highlights: updatedHighlights
          };
        }
        return sub;
      });
      setSubmissions(updatedSubmissions);

      setSelectedSub(prev => ({
        ...prev,
        suggestions: updatedSuggestions,
        highlights: updatedHighlights
      }));

      setSelectionInfo(null);
      setNewHighlightSuggestion("");
      showToast(`Added suggestion for Line ${selectionInfo.lineNo}`);
    } catch (err) {
      console.error("Failed to add highlight suggestion", err);
      showToast("Failed to save suggestion to database.");
    }
  };

  // Load submissions and user metadata on mount
  useEffect(() => {
    // 1. Get logged in editor user
    const savedUser = JSON.parse(localStorage.getItem("user") || "{}");
    if (savedUser && savedUser.role === "editor") {
      setEditorUser(savedUser);
    }

    // 2. Load submissions from SQLite Database via API
    async function fetchSubmissions() {
      try {
        const subs = await api.submissions.getAll();
        setSubmissions(subs);
      } catch (err) {
        console.error("Failed to load submissions from database:", err);
      }
    }
    fetchSubmissions();
  }, []);

  // Show visual Toast notification
  const showToast = (message) => {
    setToast(message);
    setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const handleLogout = () => {
    localStorage.removeItem("user");
    navigate("/login");
  };

  // Star / unstar a submission
  const handleToggleStar = async (subId, e) => {
    if (e) e.stopPropagation();
    const sub = submissions.find(s => s.id === subId);
    if (!sub) return;
    const nextStarred = !sub.isStarred;

    try {
      // 1. Send update to API
      await api.submissions.update(subId, { isStarred: nextStarred });

      // 2. Update local state
      const updated = submissions.map(s => {
        if (s.id === subId) {
          return { ...s, isStarred: nextStarred };
        }
        return s;
      });
      setSubmissions(updated);
      showToast("Starred status updated");

      // Sync selected item state if currently open
      if (selectedSub && selectedSub.id === subId) {
        setSelectedSub(prev => ({ ...prev, isStarred: nextStarred }));
      }
    } catch (err) {
      console.error("Failed to toggle star status", err);
      showToast("Failed to update star status");
    }
  };

  // Mark submission as selected
  const handleSelectSubmission = (sub) => {
    setSelectedSub(sub);
    setEditText(sub.correctedContent || sub.content);
    setEditorComments(sub.editorComments || "");
    setSuggestions(sub.suggestions || []);
    setNewSuggestion("");
    setHighlights(sub.highlights || []);
    setSelectionInfo(null);
    setNewHighlightSuggestion("");
    setIsFocusMode(false);
  };

  // Mark submission as selected in Focus Mode (Double Click)
  const handleDoubleClickSubmission = (sub) => {
    setSelectedSub(sub);
    setEditText(sub.correctedContent || sub.content);
    setEditorComments(sub.editorComments || "");
    setSuggestions(sub.suggestions || []);
    setNewSuggestion("");
    setHighlights(sub.highlights || []);
    setSelectionInfo(null);
    setNewHighlightSuggestion("");
    setIsFocusMode(true);
  };

  // Add suggestion bullet
  const handleAddSuggestion = async () => {
    if (!newSuggestion.trim()) return;
    const updatedSuggestions = [...suggestions, newSuggestion.trim()];
    setSuggestions(updatedSuggestions);
    setNewSuggestion("");
    
    if (selectedSub) {
      try {
        await api.submissions.update(selectedSub.id, {
          suggestions: updatedSuggestions
        });
        
        const updatedSubmissions = submissions.map(sub => {
          if (sub.id === selectedSub.id) {
            return { ...sub, suggestions: updatedSuggestions };
          }
          return sub;
        });
        setSubmissions(updatedSubmissions);
        
        setSelectedSub(prev => ({ ...prev, suggestions: updatedSuggestions }));
      } catch (err) {
        console.error("Failed to add suggestion to DB", err);
      }
    }
  };

  // Remove suggestion bullet
  const handleRemoveSuggestion = async (index) => {
    const deletedSug = suggestions[index];
    const updatedSuggestions = suggestions.filter((_, i) => i !== index);
    setSuggestions(updatedSuggestions);

    let updatedHighlights = highlights;
    if (deletedSug) {
      updatedHighlights = highlights.filter(hl => {
        const matchText = deletedSug.includes(hl.text);
        const matchSug = deletedSug.includes(hl.suggestion);
        return !(matchText && matchSug);
      });
      setHighlights(updatedHighlights);
    }

    try {
      await api.submissions.update(selectedSub.id, {
        suggestions: updatedSuggestions,
        highlights: updatedHighlights
      });

      const updatedSubmissions = submissions.map(sub => {
        if (sub.id === selectedSub.id) {
          return {
            ...sub,
            suggestions: updatedSuggestions,
            highlights: updatedHighlights
          };
        }
        return sub;
      });
      setSubmissions(updatedSubmissions);

      setSelectedSub(prev => ({
        ...prev,
        suggestions: updatedSuggestions,
        highlights: updatedHighlights
      }));
    } catch (err) {
      console.error("Failed to remove suggestion from DB", err);
    }
  };

  // Save Progress (Currently Working status)
  const handleSaveProgress = async () => {
    if (!selectedSub) return;
    const nextStatus = selectedSub.status === "pending" ? "in-progress" : selectedSub.status;

    try {
      // 1. Save to SQLite via API
      const updatedSub = await api.submissions.update(selectedSub.id, {
        status: nextStatus,
        correctedContent: editText,
        editorComments,
        suggestions,
        highlights
      });

      // 2. Update local state
      const updated = submissions.map(sub => {
        if (sub.id === selectedSub.id) {
          return updatedSub;
        }
        return sub;
      });
      setSubmissions(updated);
      setSelectedSub(updatedSub);
      showToast("Progress saved to 'Currently Working' list");
    } catch (err) {
      console.error("Failed to save progress", err);
      showToast("Failed to save progress to database.");
    }
  };

  // Complete Review
  const handleCompleteReview = async (decision) => {
    if (!selectedSub) return;

    try {
      // 1. Save to SQLite via API
      const updatedSub = await api.submissions.update(selectedSub.id, {
        status: "reviewed",
        decision: decision, // "approved" or "rejected"
        correctedContent: editText,
        editorComments,
        suggestions,
        highlights
      });

      // 2. Update local state
      const updated = submissions.map(sub => {
        if (sub.id === selectedSub.id) {
          return updatedSub;
        }
        return sub;
      });
      setSubmissions(updated);
      showToast(`Review completed! Work was ${decision === "approved" ? "Approved" : "Rejected"}.`);
      setShowDecisionModal(false);
      handleClosePreview(); // Back to list with animation
    } catch (err) {
      console.error("Failed to complete review", err);
      showToast("Failed to complete review in database.");
    }
  };

  const getWordCount = (text) => {
    if (!text || typeof text !== "string") return 0;
    const cleanText = text.trim();
    if (!cleanText) return 0;
    return cleanText.split(/\s+/).length;
  };

  // Count items for sidebar badges
  const pendingCount = submissions.filter(s => s.status === "pending").length;
  const workingCount = submissions.filter(s => s.status === "in-progress").length;
  const reviewedCount = submissions.filter(s => s.status === "reviewed").length;
  const starredCount = submissions.filter(s => s.isStarred).length;
  const totalCount = submissions.length;

  // Filter submissions based on folder & search query
  const filteredSubmissions = submissions.filter(sub => {
    // 1. Filter by Folder
    if (activeFolder === "inbox" && sub.status !== "pending") return false;
    if (activeFolder === "working" && sub.status !== "in-progress") return false;
    if (activeFolder === "reviewed" && sub.status !== "reviewed") return false;
    if (activeFolder === "starred" && !sub.isStarred) return false;

    // 2. Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = sub.title?.toLowerCase().includes(q);
      const matchWriter = sub.writerName?.toLowerCase().includes(q);
      const matchContent = sub.content?.toLowerCase().includes(q);
      return matchTitle || matchWriter || matchContent;
    }

    return true;
  });

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#1c1917] flex flex-col font-sans">
      
      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#785131] text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 border border-[#8e623d] animate-bounce">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-amber-200">
            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
          </svg>
          <span className="text-sm font-semibold">{toast}</span>
        </div>
      )}

      {/* Header Bar */}
      <header className="bg-white border-b border-[#e7e1d5] sticky top-0 z-40 backdrop-blur-md bg-white/95 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#f3efe9] text-[#785131]">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-[#1c1917]">Write It Up</h1>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-[10px] font-bold uppercase tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                Editor Hub
              </span>
            </div>
            <p className="text-[#6b5a4f] text-[10px] font-semibold uppercase tracking-wider">Review & Copy-editing console</p>
          </div>
        </div>

        {/* Gmail Search Bar */}
        <div className="hidden md:flex items-center bg-[#f3efe9] rounded-2xl px-4 py-2 w-full max-w-xl mx-8 border border-transparent focus-within:border-[#785131] focus-within:bg-white transition-all">
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-[#6b5a4f] mr-3">
            <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.602 10.602Z" />
          </svg>
          <input
            type="text"
            placeholder="Search submissions by title, writer name or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent border-none outline-none w-full text-sm text-[#1c1917] placeholder-[#8c7a6b] focus:ring-0"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery("")} className="text-[#6b5a4f] hover:text-[#1c1917] text-xs font-bold cursor-pointer font-sans border-0 bg-transparent">Clear</button>
          )}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#785131] text-white flex items-center justify-center font-bold text-xs shadow-sm">
              {editorUser.fullName?.split(" ").map(n => n[0]).join("") || "ED"}
            </div>
            <div className="hidden lg:block text-left">
              <p className="text-xs font-bold text-[#1c1917] leading-none">{editorUser.fullName}</p>
              <p className="text-[10px] text-[#6b5a4f] mt-0.5">Editor Account</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="border border-[#e7e1d5] hover:bg-[#faf8f5] text-[#1c1917] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Main Layout Container */}
      <div className="flex-1 flex overflow-hidden">
        
        {/* Gmail Sidebar */}
        <aside className={`w-64 bg-white border-r border-[#e7e1d5] p-4 flex flex-col justify-between shrink-0 ${
          selectedSub && isFocusMode ? "hidden" : "hidden md:flex"
        }`}>
          <div className="space-y-6">
            <div className="px-2">
              <div className="w-full bg-[#785131] text-white rounded-2xl px-4 py-3 flex items-center justify-center gap-2 font-semibold shadow-md hover:bg-[#5c3e25] transition select-none">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                </svg>
                <span className="text-xs">Review workspace</span>
              </div>
            </div>

            {/* Folder Links */}
            <nav className="space-y-1">
              <button
                onClick={() => handleFolderClick("inbox")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border-0 bg-transparent text-left ${
                  activeFolder === "inbox" ? "bg-[#f3efe9] text-[#785131]" : "hover:bg-[#faf8f5] text-[#6b5a4f]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                  </svg>
                  <span>Inbox (Pending)</span>
                </div>
                {pendingCount > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    activeFolder === "inbox" ? "bg-[#785131] text-white" : "bg-[#f3efe9] text-[#785131]"
                  }`}>{pendingCount}</span>
                )}
              </button>

              <button
                onClick={() => handleFolderClick("working")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border-0 bg-transparent text-left ${
                  activeFolder === "working" ? "bg-[#f3efe9] text-[#785131]" : "hover:bg-[#faf8f5] text-[#6b5a4f]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
                  </svg>
                  <span>Currently Working</span>
                </div>
                {workingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold">{workingCount}</span>
                )}
              </button>

              <button
                onClick={() => handleFolderClick("reviewed")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border-0 bg-transparent text-left ${
                  activeFolder === "reviewed" ? "bg-[#f3efe9] text-[#785131]" : "hover:bg-[#faf8f5] text-[#6b5a4f]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                  <span>Reviewed</span>
                </div>
                {reviewedCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-[10px] font-bold">{reviewedCount}</span>
                )}
              </button>

              <button
                onClick={() => handleFolderClick("starred")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border-0 bg-transparent text-left ${
                  activeFolder === "starred" ? "bg-[#f3efe9] text-[#785131]" : "hover:bg-[#faf8f5] text-[#6b5a4f]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499c.174-.627 1.056-.627 1.23 0l3.85 7.7 8.5 1.24c.692.101.97.954.47 1.45l-6.14 5.99 1.45 8.48c.118.69-.606 1.21-1.22 1.21-.577 0-1.077-.3-1.4-.75l-7.75-4.08-7.75 4.08c-.32.45-.82.75-1.4.75-.614 0-1.338-.52-1.22-1.21l1.45-8.48-6.14-5.99c-.5-.496-.222-1.349.47-1.45l8.5-1.24 3.85-7.7Z" />
                  </svg>
                  <span>Starred</span>
                </div>
                {starredCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold">{starredCount}</span>
                )}
              </button>

              <button
                onClick={() => handleFolderClick("all")}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer border-0 bg-transparent text-left ${
                  activeFolder === "all" ? "bg-[#f3efe9] text-[#785131]" : "hover:bg-[#faf8f5] text-[#6b5a4f]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M1.5 6h21m-21 6h21m-21 6h21" />
                  </svg>
                  <span>All Submissions</span>
                </div>
                {totalCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#f3efe9] text-[#6b5a4f] text-[10px] font-bold">{totalCount}</span>
                )}
              </button>
            </nav>
          </div>

          {/* Quick Metrics overview */}
          <div className="bg-[#faf8f5] rounded-xl p-4 border border-[#e7e1d5]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#6b5a4f] mb-2.5">Editor Progress</p>
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-[11px] font-semibold text-[#1c1917]">
                  <span>Reviewed Rate</span>
                  <span>{totalCount > 0 ? Math.round((reviewedCount / totalCount) * 100) : 0}%</span>
                </div>
                <div className="w-full bg-[#e7e1d5] h-1.5 rounded-full mt-1 overflow-hidden">
                  <div 
                    className="bg-[#785131] h-full transition-all duration-500" 
                    style={{ width: `${totalCount > 0 ? (reviewedCount / totalCount) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>
              <p className="text-[9px] text-[#6b5a4f] leading-relaxed">Ensure all pending drafts in Inbox are reviewed quickly.</p>
            </div>
          </div>
        </aside>

        {/* Content Pane */}
        <main className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
          
          {/* Submission List Panel */}
          <section className={`flex-col border-r border-[#e7e1d5] overflow-y-auto ${
            isFocusMode ? "hidden" : "flex flex-1"
          }`}>
            
            {/* Folder Header */}
            <div className="bg-[#faf8f5] px-6 py-4 border-b border-[#e7e1d5] flex items-center justify-between sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#1c1917] capitalize font-sans">
                  {activeFolder === "inbox" ? "Inbox (Pending Review)" : 
                   activeFolder === "working" ? "Currently Working" : 
                   activeFolder === "starred" ? "Starred Submissions" : 
                   activeFolder === "reviewed" ? "Reviewed Work" : "All Submissions"}
                </h2>
                <span className="px-2 py-0.5 bg-[#f3efe9] text-[#785131] text-[10px] font-bold rounded-full">
                  {filteredSubmissions.length} items
                </span>
              </div>
              
              {/* Folder Selector for Mobile */}
              <select
                value={activeFolder}
                onChange={(e) => handleFolderClick(e.target.value)}
                className="md:hidden text-xs bg-white border border-[#e7e1d5] px-2 py-1 rounded-lg text-[#1c1917] focus:outline-none"
              >
                <option value="inbox">Inbox</option>
                <option value="working">Currently Working</option>
                <option value="reviewed">Reviewed</option>
                <option value="starred">Starred</option>
                <option value="all">All Submissions</option>
              </select>
            </div>

            {/* List Content */}
            {filteredSubmissions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" className="w-12 h-12 text-[#a89f91] mb-3">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 0 1-2.25 2.25h-15a2.25 2.25 0 0 1-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25m19.5 0v.243a2.25 2.25 0 0 1-1.07 1.916l-7.5 4.615a2.25 2.25 0 0 1-2.36 0L3.32 8.91a2.25 2.25 0 0 1-1.07-1.916V6.75" />
                </svg>
                <p className="text-sm font-semibold text-[#1c1917]">No Submissions Found</p>
                <p className="text-xs text-[#6b5a4f] mt-1">This folder contains no messages matching your criteria.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#f3efe9]">
                {filteredSubmissions.map(sub => (
                  <div
                    key={sub.id}
                    onClick={() => handleSelectSubmission(sub)}
                    onDoubleClick={() => handleDoubleClickSubmission(sub)}
                    className={`
                      px-5 py-4 cursor-pointer transition flex items-start gap-4 hover:bg-[#fcfbf9] relative group
                      ${selectedSub?.id === sub.id ? "bg-[#f5f1e9]" : ""}
                      ${sub.status === "pending" ? "border-l-4 border-l-[#785131]" : ""}
                      ${sub.status === "in-progress" ? "border-l-4 border-l-blue-400" : ""}
                      ${sub.status === "reviewed" ? (sub.decision === "rejected" ? "border-l-4 border-l-red-400" : "border-l-4 border-l-green-400") : ""}
                    `}
                  >
                    
                    {/* Star Checkbox column */}
                    <button
                      onClick={(e) => handleToggleStar(sub.id, e)}
                      className="mt-0.5 text-[#a89f91] hover:text-amber-500 transition cursor-pointer shrink-0 border-0 bg-transparent"
                    >
                      {sub.isStarred ? (
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-amber-500">
                          <path fillRule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" clipRule="evenodd" />
                        </svg>
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499c.174-.627 1.056-.627 1.23 0l3.85 7.7 8.5 1.24c.692.101.97.954.47 1.45l-6.14 5.99 1.45 8.48c.118.69-.606 1.21-1.22 1.21-.577 0-1.077-.3-1.4-.75l-7.75-4.08-7.75 4.08c-.32.45-.82.75-1.4.75-.614 0-1.338-.52-1.22-1.21l1.45-8.48-6.14-5.99c-.5-.496-.222-1.349.47-1.45l8.5-1.24 3.85-7.7Z" />
                        </svg>
                      )}
                    </button>

                    {/* Mail Row Details */}
                    <div className="flex-1 min-w-0 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold text-[#1c1917] truncate ${
                          sub.status === "pending" ? "text-[#785131]" : ""
                        }`}>
                          {sub.writerName}
                        </span>
                        <span className="text-[10px] text-[#8c7a6b] shrink-0 font-medium">{sub.submittedAt}</span>
                      </div>
                      
                      <h3 className={`text-xs text-[#1c1917] mt-0.5 truncate ${
                        sub.status === "pending" ? "font-bold text-black" : "font-semibold"
                      }`}>
                        {sub.title}
                      </h3>
                      
                      <p className="text-[11px] text-[#6b5a4f] mt-1 line-clamp-2 leading-relaxed font-serif">
                        {sub.content}
                      </p>

                      <div className="flex items-center gap-2 mt-2">
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                          sub.status === "reviewed" 
                            ? (sub.decision === "approved"
                               ? "bg-green-50 border-green-200 text-green-700"
                               : sub.decision === "rejected"
                               ? "bg-red-50 border-red-200 text-red-700"
                               : "bg-green-50 border-green-200 text-green-700")
                            : sub.status === "in-progress"
                            ? "bg-blue-50 border-blue-200 text-blue-700"
                            : "bg-yellow-50 border-yellow-200 text-yellow-700"
                        }`}>
                          {sub.status === "reviewed" 
                            ? (sub.decision === "approved" ? "Approved" : sub.decision === "rejected" ? "Rejected" : "Reviewed") 
                            : sub.status === "in-progress" ? "Currently Working" : "Pending Queue"}
                        </span>
                        
                        {sub.notes && (
                          <span className="text-[9px] text-[#8c7a6b] font-medium truncate max-w-48">
                            📝 has notes
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Hover inline action button */}
                    <div className="opacity-0 group-hover:opacity-100 transition absolute right-3 top-3 flex gap-1.5 bg-white p-1 rounded-lg border border-[#e7e1d5] shadow-sm">
                      <button
                        onClick={(e) => handleToggleStar(sub.id, e)}
                        className="p-1 hover:bg-[#faf8f5] rounded text-[#6b5a4f] hover:text-[#785131] border-0 bg-transparent cursor-pointer"
                        title="Star/Unstar"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499c.174-.627 1.056-.627 1.23 0l3.85 7.7 8.5 1.24c.692.101.97.954.47 1.45l-6.14 5.99 1.45 8.48c.118.69-.606 1.21-1.22 1.21-.577 0-1.077-.3-1.4-.75l-7.75-4.08-7.75 4.08c-.32.45-.82.75-1.4.75-.614 0-1.338-.52-1.22-1.21l1.45-8.48-6.14-5.99c-.5-.496-.222-1.349.47-1.45l8.5-1.24 3.85-7.7Z" />
                        </svg>
                      </button>
                    </div>

                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Submission Detail View & Editing Canvas */}
          {selectedSub && (
            <section className={`bg-white transition-all duration-300 ease-in-out ${
              isFocusMode 
                ? "flex-grow flex flex-col overflow-y-auto" 
                : `absolute top-0 right-0 h-full z-30 shadow-2xl border-l border-[#e7e1d5] flex flex-col overflow-y-auto w-full md:w-[600px] lg:w-[700px] xl:w-[800px] ${
                    isOpen ? "translate-x-0" : "translate-x-full"
                  }`
            }`}>
            
            {isFocusMode ? (
                /* ----------------- FOCUS / EDITOR MODE ----------------- */
                <div className="flex-1 flex flex-col h-full bg-[#faf8f5]">
                  
                  {/* Detail View Header */}
                  <div className="bg-[#faf8f5] px-6 py-3 border-b border-[#e7e1d5] flex items-center justify-between sticky top-0 z-10 shrink-0">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setIsFocusMode(false)}
                        className="p-1.5 hover:bg-[#eae4d9] rounded-xl text-[#785131] transition cursor-pointer border-0 bg-transparent"
                        title="Back to Preview"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                        </svg>
                      </button>
                      
                      <div className="h-4 w-px bg-[#e7e1d5]"></div>
                      
                      {/* Star/Unstar directly in detail header */}
                      <button
                        onClick={() => handleToggleStar(selectedSub.id)}
                        className="p-1 text-[#6b5a4f] hover:text-amber-500 transition cursor-pointer border-0 bg-transparent"
                      >
                        {selectedSub.isStarred ? (
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-amber-500">
                            <path fillRule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" clipRule="evenodd" />
                          </svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499c.174-.627 1.056-.627 1.23 0l3.85 7.7 8.5 1.24c.692.101.97.954.47 1.45l-6.14 5.99 1.45 8.48c.118.69-.606 1.21-1.22 1.21-.577 0-1.077-.3-1.4-.75l-7.75-4.08-7.75 4.08c-.32.45-.82.75-1.4.75-.614 0-1.338-.52-1.22-1.21l1.45-8.48-6.14-5.99c-.5-.496-.222-1.349.47-1.45l8.5-1.24 3.85-7.7Z" />
                          </svg>
                        )}
                      </button>
                      
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        selectedSub.status === "reviewed" 
                          ? (selectedSub.decision === "approved"
                             ? "bg-green-50 border-green-200 text-green-700"
                             : selectedSub.decision === "rejected"
                             ? "bg-red-50 border-red-200 text-red-700"
                             : "bg-green-50 border-green-200 text-green-700")
                          : selectedSub.status === "in-progress"
                          ? "bg-blue-50 border-blue-200 text-blue-700"
                          : "bg-yellow-50 border-yellow-200 text-yellow-700"
                      }`}>
                        {selectedSub.status === "reviewed" 
                          ? (selectedSub.decision === "approved" ? "Approved" : selectedSub.decision === "rejected" ? "Rejected" : "Reviewed") 
                          : selectedSub.status === "in-progress" ? "Currently Working" : "Awaiting Review"}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleSaveProgress}
                        className="bg-white border border-[#e7e1d5] hover:bg-[#eae4d9] text-[#785131] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v6m3-3H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                        </svg>
                        Save Progress
                      </button>
                      <button
                        onClick={() => setShowDecisionModal(true)}
                        className="bg-[#785131] hover:bg-[#5c3e25] text-white px-4 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 shadow-sm border-0"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                        </svg>
                        Complete Review
                      </button>
                    </div>
                  </div>

                  {/* Main Scrollable editor window */}
                  <div className="flex-1 overflow-y-auto px-6 py-6 bg-[#faf8f5] flex justify-center">
                    <div className="max-w-7xl w-full space-y-6">
                      
                      {/* Details card shown in editor tool to give context */}
                      <div className="bg-white rounded-2xl border border-[#e7e1d5] p-5 shadow-sm space-y-4 text-left">
                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                          <div>
                            <h2 className="text-xl font-bold text-[#1c1917] tracking-tight">{selectedSub.title}</h2>
                            <div className="flex items-center gap-2 mt-2">
                              <div className="w-6 h-6 rounded-full bg-[#f3efe9] text-[#785131] flex items-center justify-center font-bold text-[10px]">
                                {selectedSub.writerName?.split(" ").map(n => n[0]).join("") || "W"}
                              </div>
                              <span className="text-xs text-[#1c1917] font-semibold">
                                {selectedSub.writerName}
                              </span>
                              <span className="text-[10px] text-[#6b5a4f]">
                                &lt;{selectedSub.writerEmail}&gt;
                              </span>
                            </div>
                          </div>
                          <div className="text-[10px] text-[#6b5a4f] text-left sm:text-right font-medium">
                            <p>{selectedSub.submittedAt}</p>
                            <p className="mt-1 text-[9px] text-[#8c7a6b]">Word Count: {getWordCount(selectedSub.content)} words</p>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                        {/* Interactive Document Sheet (left) */}
                        <div className="xl:col-span-8 bg-white border border-[#e7e1d5] rounded-2xl shadow-sm overflow-hidden">
                          <div className="bg-[#faf8f5] border-b border-[#e7e1d5] px-4 py-2 flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <select 
                                value={fontFamily} 
                                onChange={(e) => setFontFamily(e.target.value)}
                                className="bg-white border border-[#e7e1d5] rounded-md px-1.5 py-0.5 text-xs text-[#1c1917] focus:outline-none cursor-pointer font-medium"
                                title="Font Family"
                              >
                                <option value="font-serif">Lora (Serif)</option>
                                <option value="font-sans">Outfit (Sans)</option>
                              </select>
                              <div className="flex items-center bg-white border border-[#e7e1d5] rounded-md overflow-hidden">
                                <button 
                                  onClick={() => setFontSize(Math.max(10, fontSize - 1))} 
                                  className="px-1.5 py-0.5 text-xs text-[#785131] hover:bg-[#faf8f5] font-bold border-0 bg-transparent cursor-pointer"
                                  title="Decrease font size"
                                >-</button>
                                <span className="px-2 text-xs text-[#1c1917] font-semibold border-x border-[#e7e1d5] min-w-6 text-center">{fontSize}</span>
                                <button 
                                  onClick={() => setFontSize(Math.min(32, fontSize + 1))} 
                                  className="px-1.5 py-0.5 text-xs text-[#785131] hover:bg-[#faf8f5] font-bold border-0 bg-transparent cursor-pointer"
                                  title="Increase font size"
                                >+</button>
                              </div>
                              <div className="w-px h-4 bg-[#e7e1d5] mx-0.5"></div>
                              <select 
                                value={lineHeight} 
                                onChange={(e) => setLineHeight(parseFloat(e.target.value))}
                                className="bg-white border border-[#e7e1d5] rounded-md px-1.5 py-0.5 text-xs text-[#1c1917] focus:outline-none cursor-pointer font-medium"
                                title="Line Spacing"
                              >
                                <option value="1.2">Single</option>
                                <option value="1.5">1.5 lines</option>
                                <option value="2.0">Double</option>
                              </select>
                              <div className="flex items-center bg-white border border-[#e7e1d5] rounded-md">
                                <button 
                                  onClick={() => setAlignment('left')} 
                                  className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] border-0 bg-transparent cursor-pointer ${alignment === 'left' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                                  title="Left Align"
                                >L</button>
                                <button 
                                  onClick={() => setAlignment('center')} 
                                  className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] border-0 bg-transparent cursor-pointer ${alignment === 'center' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                                  title="Center Align"
                                >C</button>
                                <button 
                                  onClick={() => setAlignment('right')} 
                                  className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] border-0 bg-transparent cursor-pointer ${alignment === 'right' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                                  title="Right Align"
                                >R</button>
                              </div>
                            </div>
                            <div className="text-[10px] text-[#785131] font-bold uppercase tracking-wider">
                              EDITING MODE
                            </div>
                          </div>
                          <div className="bg-white p-8 md:p-10 min-h-[480px] flex flex-col">
                            <p className="text-xs font-bold text-[#a89f91] mb-2 border-b border-[#faf8f5] pb-2 text-left">
                              Edit directly below to apply corrections:
                            </p>
                            <textarea
                              placeholder="Loading writer content..."
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              onSelect={handleTextareaSelect}
                              className={`w-full flex-grow focus:outline-none text-[#1c1917] placeholder-[#a89f91] resize-none min-h-[400px] ${fontFamily} cursor-text`}
                              style={{ fontSize: `${fontSize}px`, lineHeight: lineHeight, textAlign: alignment }}
                            />
                            <div className="border-t border-[#f5f1e9] pt-3 mt-4 flex justify-between items-center text-[10px] text-[#6b5a4f] font-semibold">
                              <div>Edited Word Count: {getWordCount(editText)} words</div>
                              <div>Press Save Progress or Complete Review above</div>
                            </div>
                          </div>
                        </div>
                        
                        {/* Right column sidebar */}
                        <div className="xl:col-span-4 space-y-6">
                          {selectedSub.notes && (
                            <div className="bg-white border border-[#e7e1d5] rounded-2xl p-5 shadow-sm space-y-3 text-left">
                              <h3 className="text-xs font-bold uppercase tracking-wider text-[#785131] flex items-center gap-1.5 border-b border-[#faf8f5] pb-1.5">
                                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3h9m-9 3h3m-6 3h12a3 3 0 0 0 3-3V5.25a3 3 0 0 0-3-3H4.5a3 3 0 0 0-3 3v10.5a3 3 0 0 0 3 3Z" />
                                </svg>
                                Writer's Notes & Requests
                              </h3>
                              <p className="italic text-xs text-[#6b5a4f] leading-relaxed">"{selectedSub.notes}"</p>
                            </div>
                          )}
                          <div className="bg-white border border-[#e7e1d5] rounded-2xl p-5 shadow-sm space-y-3">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6b5a4f] flex items-center gap-1.5">
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-[#785131]">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H8.25m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0H12m4.125 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 20.97a5.969 5.969 0 0 1-.474-.065 4.48 4.48 0 0 0 .978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9 8.25s9 3.694 9 8.25Z" />
                              </svg>
                              Overall Comments
                            </h3>
                            <textarea
                              placeholder="Provide summary feedback, grammar notes, or motivational reviews..."
                              value={editorComments}
                              onChange={(e) => setEditorComments(e.target.value)}
                              className="w-full border border-[#e7e1d5] rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#926b47]/20 focus:border-[#926b47] hover:border-[#c5bba6] h-32 text-[#1c1917] placeholder-[#a89f91] resize-none"
                            />
                          </div>
                          <div className="bg-white border border-[#e7e1d5] rounded-2xl p-5 shadow-sm space-y-4 text-left">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6b5a4f] flex items-center gap-1.5">
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-[#785131]">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 18v-5.25m0 0a3 3 0 1 0-2.243-5.01c-.2.204-.33.486-.33.76H7.5A3 3 0 0 1 12 4.5" />
                              </svg>
                              Line Suggestions
                            </h3>
                            
                            {selectionInfo ? (
                              <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 space-y-2 text-left animate-[fadeIn_0.2s_ease-out] relative">
                                <div className="flex justify-between items-center">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-800 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span>
                                    Highlight on Line {selectionInfo.lineNo}
                                  </span>
                                  <button 
                                    onClick={() => setSelectionInfo(null)}
                                    className="text-red-600 hover:text-red-800 font-bold text-[10px] border-0 bg-transparent cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                                <p className="text-[11px] text-[#6b5a4f] italic line-clamp-2 leading-relaxed bg-white p-2 rounded-lg border border-red-100">
                                  "{selectionInfo.text}"
                                </p>
                                <div className="flex gap-2">
                                  <input
                                    type="text"
                                    placeholder="Enter suggestion for this text..."
                                    value={newHighlightSuggestion}
                                    onChange={(e) => setNewHighlightSuggestion(e.target.value)}
                                    onKeyDown={(e) => { if(e.key === 'Enter') handleAddHighlightSuggestion(); }}
                                    className="flex-1 border border-red-200 bg-white rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500/20 text-[#1c1917] placeholder-red-300"
                                    autoFocus
                                  />
                                  <button
                                    onClick={handleAddHighlightSuggestion}
                                    className="bg-[#785131] hover:bg-[#5c3e25] text-white px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border-0"
                                  >
                                    Add
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  placeholder="e.g. Line 15: Change 'bold' to 'fearless'"
                                  value={newSuggestion}
                                  onChange={(e) => setNewSuggestion(e.target.value)}
                                  onKeyDown={(e) => { if(e.key === 'Enter') handleAddSuggestion(); }}
                                  className="flex-1 border border-[#e7e1d5] rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#926b47]/20 focus:border-[#926b47] text-[#1c1917] placeholder-[#a89f91]"
                                />
                                <button
                                  onClick={handleAddSuggestion}
                                  className="bg-[#785131] hover:bg-[#5c3e25] text-white px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border-0"
                                >
                                  Add
                                </button>
                              </div>
                            )}

                            {suggestions.length > 0 ? (
                              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                {suggestions.map((sug, i) => (
                                  <div key={i} className="flex items-center justify-between bg-[#faf8f5] p-2 rounded-lg border border-[#e7e1d5] text-[11px]">
                                    <span className="text-[#6b5a4f] pr-3 leading-relaxed">{sug}</span>
                                    <button
                                      onClick={() => handleRemoveSuggestion(i)}
                                      className="text-red-500 hover:text-red-700 font-bold shrink-0 cursor-pointer text-xs border-0 bg-transparent"
                                    >
                                      &times;
                                    </button>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[10px] text-[#8c7a6b] italic text-center py-2">No detailed suggestions added yet.</p>
                            )}
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                </div>
              ) : (
                /* ----------------- READ-ONLY PREVIEW MODE ----------------- */
                <div 
                  className="flex-1 flex flex-col bg-white h-full relative"
                >
                  {/* Detail View Header */}
                  <div className="bg-[#faf8f5] px-6 py-3 border-b border-[#e7e1d5] flex items-center justify-between sticky top-0 z-10 shrink-0 select-none">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] text-[#8c7a6b] font-medium hidden sm:inline">
                        🖱️ Double-click text to start copy-editing
                      </span>
                    </div>
                    
                    <button
                      onClick={handleClosePreview}
                      className="p-1.5 text-[#6b5a4f] hover:text-[#1c1917] hover:bg-[#f3efe9] rounded-xl transition-colors cursor-pointer border-0 bg-transparent"
                      title="Close Preview"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  {/* Clean Page Preview Container - appears directly, no nested cards */}
                  <div 
                    onDoubleClick={() => setIsFocusMode(true)}
                    className="flex-1 overflow-y-auto px-6 py-12 md:py-16 flex justify-center cursor-pointer select-text"
                    title="Double-click anywhere to start copy-editing"
                  >
                    <div className="max-w-3xl w-full text-left space-y-6 pt-6">
                      {/* Title */}
                      <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#1c1917] border-b border-[#f3efe9] pb-5 font-sans">
                        {selectedSub.title}
                      </h1>
                      
                      {/* Story Content */}
                      <div 
                        className="font-serif leading-relaxed text-[#1c1917] whitespace-pre-wrap text-base md:text-lg cursor-text"
                        style={{ lineHeight: 1.8 }}
                      >
                        {renderContentWithHighlights(editText || selectedSub.content, highlights)}
                      </div>

                      <div className="border-t border-[#f3efe9] pt-6 mt-12 text-center">
                        <span className="text-xs text-[#a89f91] font-semibold uppercase tracking-wider select-none">
                          ⚡ Double-click anywhere to open editor tool
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )
            }
          </section>
          )}

        </main>
      </div>

      {/* Decision Modal */}
      {showDecisionModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-[fadeIn_0.2s_ease-out]">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-[#e7e1d5] text-center space-y-4 animate-[scaleUp_0.2s_ease-out]">
            <div className="w-12 h-12 rounded-full bg-[#f3efe9] text-[#785131] flex items-center justify-center mx-auto text-xl">
              ✍️
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#1c1917]">Complete Review</h3>
              <p className="text-xs text-[#6b5a4f] mt-1">
                Please make your final decision on the writer's submission. Would you like to approve or reject this work?
              </p>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                onClick={() => handleCompleteReview("approved")}
                className="w-full bg-green-700 hover:bg-green-800 text-white py-2.5 rounded-xl font-semibold text-xs cursor-pointer transition flex items-center justify-center gap-1.5 shadow-sm border-0"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                </svg>
                Approve Work
              </button>
              <button
                onClick={() => handleCompleteReview("rejected")}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-xl font-semibold text-xs cursor-pointer transition flex items-center justify-center gap-1.5 shadow-sm border-0"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
                Reject Work
              </button>
              <button
                onClick={() => setShowDecisionModal(false)}
                className="w-full bg-white border border-[#e7e1d5] hover:bg-[#faf8f5] text-[#6b5a4f] py-2 rounded-xl text-xs font-semibold cursor-pointer transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default EditorDashboard;
