import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../utils/api";
import { diffLines } from "../utils/diff";

function WriterDashboard() {
  const navigate = useNavigate();
  const [works, setWorks] = useState([]);
  const [newWork, setNewWork] = useState("");
  const [workTitle, setWorkTitle] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [notes, setNotes] = useState("");
  const [selectedWork, setSelectedWork] = useState(null);
  const [editorOnline, setEditorOnline] = useState(true); // Simulate editor status
  const [submittedWorks, setSubmittedWorks] = useState([]);
  const [droppedItem, setDroppedItem] = useState(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const [versions, setVersions] = useState([]);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [previewVersion, setPreviewVersion] = useState(null);
  const [compareVersion, setCompareVersion] = useState(null);

  // Formatting Toolbar States
  const [fontFamily, setFontFamily] = useState("font-serif");
  const [fontSize, setFontSize] = useState(16);
  const [lineHeight, setLineHeight] = useState(1.5);
  const [alignment, setAlignment] = useState("left");

  // Load drafts/works, uploaded files, and submitted works from backend on mount
  useEffect(() => {
    async function loadData() {
      try {
        const dbWorks = await api.works.getAll();
        setWorks(dbWorks);
        
        const savedFiles = dbWorks.filter(w => w.isUploadedFile).map(w => ({
          id: w.id,
          name: w.fileName || w.title,
          size: w.fileSize || "0.00",
          type: w.fileType || "text/plain",
          uploadedAt: w.createdAt,
        }));
        setUploadedFiles(savedFiles);

        const dbSubmissions = await api.submissions.getAll();
        setSubmittedWorks(dbSubmissions);
      } catch (err) {
        console.error("Failed to load dashboard data from database:", err);
      }
    }
    loadData();
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const getWordCount = (text) => {
    if (!text || typeof text !== "string") return 0;
    const cleanText = text.trim();
    if (!cleanText) return 0;
    return cleanText.split(/\s+/).length;
  };

  const loadVersions = async (workId) => {
    if (!workId) return;
    try {
      const history = await api.works.getVersions(workId);
      setVersions(history);
    } catch (err) {
      console.error("Failed to load versions:", err);
    }
  };

  const handleRestoreVersion = async (version) => {
    if (!selectedWork) return;
    if (window.confirm(`Are you sure you want to restore Version ${version.versionNumber}? This will replace your current editor content.`)) {
      try {
        const updatedWork = await api.works.update(selectedWork, {
          title: version.title,
          content: version.content,
          wordCount: version.wordCount
        });
        
        // Update states
        setWorkTitle(version.title);
        setNewWork(version.content);
        setWorks(works.map(w => w.id === selectedWork ? updatedWork : w));
        
        // Close preview modal if open
        setPreviewVersion(null);
        
        // Reload versions
        await loadVersions(selectedWork);
        alert(`Version ${version.versionNumber} restored successfully! A new version has been saved in history.`);
      } catch (err) {
        console.error("Failed to restore version:", err);
        alert("Failed to restore version.");
      }
    }
  };

  const handleAddWork = async () => {
    if (!workTitle.trim() || !newWork.trim()) return;

    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const writerEmail = currentUser.email || "";

    if (selectedWork) {
      try {
        const updatedWork = await api.works.update(selectedWork, {
          title: workTitle,
          content: newWork,
          wordCount: getWordCount(newWork)
        });
        setWorks(works.map(w => w.id === selectedWork ? updatedWork : w));
        alert("Draft updated successfully!");
        loadVersions(selectedWork);
      } catch (err) {
        console.error("Failed to update work", err);
        alert("Failed to update draft.");
      }
    } else {
      try {
        const workData = {
          title: workTitle,
          content: newWork,
          createdAt: new Date().toLocaleDateString(),
          wordCount: getWordCount(newWork),
          isUploadedFile: false,
          writerEmail
        };
        const newWorkObj = await api.works.create(workData);
        setWorks([newWorkObj, ...works]);
        setSelectedWork(newWorkObj.id);
        alert("Draft saved successfully!");
        loadVersions(newWorkObj.id);
      } catch (err) {
        console.error("Failed to save work", err);
        alert("Failed to save draft.");
      }
    }
  };

  const handleNewWork = () => {
    setSelectedWork(null);
    setWorkTitle("");
    setNewWork("");
    setVersions([]);
    setShowHistoryDrawer(false);
    setPreviewVersion(null);
    setCompareVersion(null);
  };

  const handleSelectWork = (work) => {
    setSelectedWork(work.id);
    setWorkTitle(work.title);
    setNewWork(work.content);
    setPreviewVersion(null);
    setCompareVersion(null);
    loadVersions(work.id);
  };

  const handleSelectUploadedFile = (fileId) => {
    const matchingWork = works.find(w => w.id === fileId);
    if (matchingWork) {
      handleSelectWork(matchingWork);
    }
  };

  const handleDragStart = (e, id, type) => {
    e.dataTransfer.setData("text/plain", JSON.stringify({ id, type }));
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDraggingOver(false);
    try {
      const dataStr = e.dataTransfer.getData("text/plain");
      if (!dataStr) return;
      const data = JSON.parse(dataStr);
      
      let item = null;
      if (data.type === "work" || data.type === "file") {
        item = works.find(w => w.id === data.id);
      }
      
      if (item) {
        setDroppedItem(item);
      } else {
        alert("Unable to locate item details. Please try dragging again.");
      }
    } catch (err) {
      console.error("Error processing dropped item:", err);
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const writerEmail = currentUser.email || "";

    files.forEach(file => {
      const reader = new FileReader();
      
      reader.onload = async (event) => {
        const textContent = event.target.result || "";
        const cleanContent = typeof textContent === "string" ? textContent : "";
        const wordCount = getWordCount(cleanContent);
        
        const workData = {
          title: file.name.replace(/\.[^/.]+$/, ""),
          content: cleanContent || `[Uploaded file: ${file.name}]\n\nContent details for this file type cannot be parsed dynamically in-browser.`,
          createdAt: new Date().toLocaleDateString(),
          wordCount: wordCount || 150,
          isUploadedFile: true,
          fileName: file.name,
          fileSize: (file.size / 1024).toFixed(2),
          fileType: file.type,
          writerEmail
        };
        
        try {
          const newWorkObj = await api.works.create(workData);
          setWorks(prevWorks => [newWorkObj, ...prevWorks]);
          
          const fileObj = {
            id: newWorkObj.id,
            name: file.name,
            size: (file.size / 1024).toFixed(2),
            type: file.type,
            uploadedAt: new Date().toLocaleDateString(),
          };
          setUploadedFiles(prevFiles => [fileObj, ...prevFiles]);
        } catch (err) {
          console.error("Failed to upload file to DB", err);
        }
      };

      if (file.type.includes("text") || file.name.endsWith(".txt") || file.name.endsWith(".md")) {
        reader.readAsText(file);
      } else {
        reader.onload = async () => {
          const workData = {
            title: file.name.replace(/\.[^/.]+$/, ""),
            content: `[Uploaded Document Content: ${file.name}]\n\nThis is a placeholder for the content of your uploaded document. In a live system, this content would be extracted directly from the PDF or Word document.`,
            createdAt: new Date().toLocaleDateString(),
            wordCount: 35,
            isUploadedFile: true,
            fileName: file.name,
            fileSize: (file.size / 1024).toFixed(2),
            fileType: file.type,
            writerEmail
          };
          
          try {
            const newWorkObj = await api.works.create(workData);
            setWorks(prevWorks => [newWorkObj, ...prevWorks]);
            
            const fileObj = {
              id: newWorkObj.id,
              name: file.name,
              size: (file.size / 1024).toFixed(2),
              type: file.type,
              uploadedAt: new Date().toLocaleDateString(),
            };
            setUploadedFiles(prevFiles => [fileObj, ...prevFiles]);
          } catch (err) {
            console.error("Failed to upload file to DB", err);
          }
        };
        reader.readAsText(file);
      }
    });
  };

  const handleSubmitWork = async (workId) => {
    const work = works.find(w => w.id === workId) || (droppedItem && droppedItem.id === workId ? droppedItem : null);
    if (!work) return;

    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const writerName = currentUser.fullName || currentUser.email?.split("@")[0] || "Anonymous Writer";
    const writerEmail = currentUser.email || "writer@example.com";

    const submissionData = {
      workId: work.id,
      storyId: work.id, // for backward compatibility
      title: work.title,
      content: work.content,
      writerName,
      writerEmail,
      notes: notes.trim() || "No notes provided.",
      uploadedFiles: work.isUploadedFile ? [{
        id: work.id,
        name: work.fileName,
        size: work.fileSize,
        type: work.fileType,
      }] : [],
      submittedAt: new Date().toLocaleString()
    };

    try {
      const newSubmission = await api.submissions.create(submissionData);
      setSubmittedWorks([newSubmission, ...submittedWorks]);
      alert("Work submitted successfully to the editor!");
      
      // Clear editor only if the submitted work was the active selection
      if (selectedWork === workId) {
        setWorkTitle("");
        setNewWork("");
        setSelectedWork(null);
      }
      
      setNotes("");
      setDroppedItem(null);
    } catch (err) {
      console.error("Failed to submit work", err);
      alert("Failed to submit work to the editor.");
    }
  };

  const deleteWork = async (id) => {
    try {
      await api.works.delete(id);
      
      const updatedWorks = works.filter(w => w.id !== id);
      setWorks(updatedWorks);
      
      // Also remove from uploadedFiles list if it exists there
      setUploadedFiles(prev => prev.filter(f => f.id !== id));
      
      if (selectedWork === id) {
        setSelectedWork(null);
        setWorkTitle("");
        setNewWork("");
      }
      if (droppedItem && droppedItem.id === id) {
        setDroppedItem(null);
      }
    } catch (err) {
      console.error("Failed to delete work", err);
      alert("Failed to delete draft.");
    }
  };

  const deleteFile = (id) => {
    // Delete file from works (and storage) which in turn removes it from uploadedFiles
    deleteWork(id);
  };

  const feedbackCount = submittedWorks.filter(
    sub => sub.status === "reviewed"
  ).length;

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#1c1917]">
      
      {/* Header */}
      <div className="bg-white border-b border-[#e7e1d5] sticky top-0 z-40 backdrop-blur-md bg-white/95">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#f3efe9] text-[#785131]">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-[#1c1917]">Write It Up</h1>
                  {editorOnline ? (
                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-green-50 border border-green-200 text-green-700 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                      Editor Online
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
                      Editor Offline
                    </span>
                  )}
                </div>
                <p className="text-[#6b5a4f] text-xs font-medium">Your Creative Writing Space</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <Link 
                to="/feedback" 
                className="relative bg-[#f3efe9] hover:bg-[#eae4d9] text-[#785131] px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 3.75H6.912a2.25 2.25 0 0 0-2.152 1.624L3 13.5v6.525c0 .621.504 1.125 1.125 1.125h15.75c.621 0 1.125-.504 1.125-1.125V13.5l-1.76-8.126a2.25 2.25 0 0 0-2.152-1.624H15" />
                </svg>
                Feedback
                {feedbackCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#785131] text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                    {feedbackCount}
                  </span>
                )}
              </Link>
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Sidebar - Works & Uploads */}
          <div className="lg:col-span-3 space-y-6">
            
            {/* Your Works */}
            <div className="bg-white rounded-2xl border border-[#e7e1d5] p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 0 0 6 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 0 1 6 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 0 1 6-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0 0 18 18a8.967 8.967 0 0 0-6 2.292m0-14.25v14.25" />
                </svg>
                Your Works
              </h2>
              
              {works.length === 0 ? (
                <p className="text-[#6b5a4f] text-sm text-center py-6">No works yet. Start writing!</p>
              ) : (
                <div className="divide-y divide-[#f3efe9] max-h-[300px] overflow-y-auto pr-1">
                  {works.map(work => (
                    <div
                      key={work.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, work.id, "work")}
                      onClick={() => handleSelectWork(work)}
                      className={`
                        py-2.5
                        px-2
                        cursor-pointer
                        transition-all
                        flex
                        items-center
                        justify-between
                        group
                        relative
                        rounded-lg
                        ${selectedWork === work.id ? 'bg-[#faf8f5]' : 'hover:bg-[#faf8f5]/50'}
                      `}
                    >
                      <div className="truncate pr-4 flex-1">
                        <p className="font-semibold text-xs text-[#1c1917] truncate">{work.title || "Untitled"}</p>
                        <p className="text-[9px] text-[#6b5a4f] mt-0.5">
                          {work.wordCount} words • {work.createdAt}
                        </p>
                      </div>
                      
                      {/* Drag handle icon */}
                      <div className="opacity-40 group-hover:opacity-80 transition-opacity mr-2 cursor-grab shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5 text-[#a89f91]">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                        </svg>
                      </div>

                      {/* Delete button (visible on hover) */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteWork(work.id);
                        }}
                        className="
                          opacity-0 
                          group-hover:opacity-100 
                          transition-all 
                          duration-200 
                          text-[#6b5a4f] 
                          hover:text-red-600 
                          p-1
                          rounded
                          cursor-pointer
                          shrink-0
                        "
                        title="Delete Draft"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                          <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upload Documents */}
            <div className="bg-white rounded-2xl border border-[#e7e1d5] p-5 shadow-sm">
              <h2 className="text-base font-bold text-[#1c1917] mb-4 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 16.5V9.75m0 0 3 3m-3-3-3 3M6.75 19.5h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
                </svg>
                Upload Documents
              </h2>
              
              <div className="border border-dashed border-[#dcd4c4] hover:border-[#785131] hover:bg-[#faf8f5] rounded-xl p-6 text-center transition cursor-pointer"
                   onClick={() => document.getElementById('fileInput').click()}>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-[#a89f91] mx-auto mb-2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 10.5v6m3-3H9m4.062-7.158-1.077-1.077a2.25 2.25 0 0 0-1.591-.659H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a2.25 2.25 0 0 1-1.59-.659Z" />
                </svg>
                <p className="text-xs font-semibold text-[#1c1917] mb-0.5">Drop files here</p>
                <p className="text-[10px] text-[#6b5a4f]">Or click to browse (.txt, .md, .docx, .pdf)</p>
                <input
                  id="fileInput"
                  type="file"
                  multiple
                  accept=".doc,.docx,.pdf,.txt,.md"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </div>

              {uploadedFiles.length > 0 && (
                <div className="mt-4">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#6b5a4f] mb-2">Uploaded Files</h3>
                  <div className="space-y-2 max-h-[150px] overflow-y-auto pr-1">
                    {uploadedFiles.map(file => (
                      <div 
                        key={file.id} 
                        draggable
                        onDragStart={(e) => handleDragStart(e, file.id, "file")}
                        onClick={() => handleSelectUploadedFile(file.id)}
                        className="
                          group
                          relative
                          flex 
                          items-center 
                          justify-between 
                          bg-white 
                          p-2 
                          rounded-xl 
                          border 
                          border-[#e7e1d5] 
                          hover:border-[#785131]
                          cursor-pointer
                          transition-all
                        "
                      >
                        <div className="flex items-center gap-2 truncate flex-1 pr-4">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4 text-[#785131] shrink-0">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" />
                          </svg>
                          <div className="truncate">
                            <p className="text-xs font-semibold text-[#1c1917] truncate">{file.name}</p>
                            <p className="text-[9px] text-[#6b5a4f]">{file.size} KB</p>
                          </div>
                        </div>

                        {/* Drag Handle */}
                        <div className="opacity-40 group-hover:opacity-80 transition-opacity mr-2 cursor-grab shrink-0">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5 text-[#a89f91]">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                          </svg>
                        </div>

                        {/* Delete button (visible on hover) */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteFile(file.id);
                          }}
                          className="
                            opacity-0 
                            group-hover:opacity-100 
                            transition-all 
                            duration-200 
                            text-[#6b5a4f] 
                            hover:text-red-600 
                            p-1
                            rounded
                            cursor-pointer
                            shrink-0
                          "
                          title="Delete Uploaded File"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Center Column - Google Docs Writing Pad */}
          <div className="lg:col-span-6 space-y-4">
            <div className="bg-white rounded-2xl border border-[#e7e1d5] shadow-sm overflow-hidden">
              
              {/* Document Title Header bar & controls */}
              <div className="bg-[#faf8f5] px-6 py-3 border-b border-[#e7e1d5] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="text-xs text-[#785131] font-bold uppercase tracking-wider">
                    {selectedWork ? "Editing Draft" : "New Work"}
                  </div>
                  {selectedWork && (
                    <button 
                      onClick={handleNewWork}
                      className="text-xs text-[#785131] hover:underline font-semibold cursor-pointer px-2 py-0.5 rounded bg-[#f3efe9]">
                      + New
                    </button>
                  )}
                </div>
                
                {/* Version History Toggle & Save Draft Button */}
                <div className="flex items-center gap-2">
                  {selectedWork && (
                    <button
                      onClick={() => {
                        setShowHistoryDrawer(true);
                        loadVersions(selectedWork);
                      }}
                      className="bg-[#f3efe9] hover:bg-[#eae4d9] text-[#785131] px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                      title="View Version History"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                      </svg>
                      History
                    </button>
                  )}
                  <button
                    onClick={handleAddWork}
                    className="bg-[#785131] hover:bg-[#5c3e25] text-white px-4 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer shadow-sm"
                  >
                    {selectedWork ? "Update Draft" : "Save Draft"}
                  </button>
                </div>
              </div>

              {/* Formatting Toolbar */}
              <div className="bg-[#f5f1e9]/60 border-b border-[#e7e1d5] px-4 py-2 flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Undo & Redo (Visual placeholder) */}
                  <button className="p-1 hover:bg-[#eae4d9] rounded text-[#785131] transition" title="Undo (Ctrl+Z)">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3" />
                    </svg>
                  </button>
                  <button className="p-1 hover:bg-[#eae4d9] rounded text-[#785131] transition" title="Redo (Ctrl+Y)">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="m15 15 6-6m0 0-6-6m6 6H9a6 6 0 0 0 0 12h3" />
                    </svg>
                  </button>
                  
                  <div className="w-px h-4 bg-[#e7e1d5] mx-0.5"></div>
                  
                  {/* Font Family Selection */}
                  <select 
                    value={fontFamily} 
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="bg-white border border-[#e7e1d5] rounded-md px-1.5 py-0.5 text-xs text-[#1c1917] focus:outline-none cursor-pointer"
                    title="Font Family"
                  >
                    <option value="font-serif">Lora (Serif)</option>
                    <option value="font-sans">Outfit (Sans)</option>
                  </select>
                  
                  {/* Font Size Selection */}
                  <div className="flex items-center bg-white border border-[#e7e1d5] rounded-md overflow-hidden">
                    <button 
                      onClick={() => setFontSize(Math.max(10, fontSize - 1))} 
                      className="px-1.5 py-0.5 text-xs text-[#785131] hover:bg-[#faf8f5] font-bold"
                      title="Decrease Font Size"
                    >-</button>
                    <span className="px-1.5 text-xs text-[#1c1917] font-medium border-x border-[#e7e1d5] min-w-6 text-center">{fontSize}</span>
                    <button 
                      onClick={() => setFontSize(Math.min(32, fontSize + 1))} 
                      className="px-1.5 py-0.5 text-xs text-[#785131] hover:bg-[#faf8f5] font-bold"
                      title="Increase Font Size"
                    >+</button>
                  </div>

                  <div className="w-px h-4 bg-[#e7e1d5] mx-0.5"></div>

                  {/* Bold, Italic, Underline (Visual feedback) */}
                  <button className="p-1 hover:bg-[#eae4d9] rounded text-xs font-bold text-[#785131]" title="Bold (Ctrl+B)">B</button>
                  <button className="p-1 hover:bg-[#eae4d9] rounded text-xs italic font-serif text-[#785131]" title="Italic (Ctrl+I)">I</button>
                  <button className="p-1 hover:bg-[#eae4d9] rounded text-xs underline text-[#785131]" title="Underline (Ctrl+U)">U</button>
                  
                  <div className="w-px h-4 bg-[#e7e1d5] mx-0.5"></div>

                  {/* Spacing Selector */}
                  <select 
                    value={lineHeight} 
                    onChange={(e) => setLineHeight(parseFloat(e.target.value))}
                    className="bg-white border border-[#e7e1d5] rounded-md px-1.5 py-0.5 text-xs text-[#1c1917] focus:outline-none cursor-pointer"
                    title="Line Spacing"
                  >
                    <option value="1.2">Single</option>
                    <option value="1.5">1.5 Lines</option>
                    <option value="2.0">Double</option>
                  </select>

                  {/* Alignment Selector */}
                  <div className="flex items-center bg-white border border-[#e7e1d5] rounded-md">
                    <button 
                      onClick={() => setAlignment('left')} 
                      className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] transition ${alignment === 'left' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                      title="Left Align"
                    >L</button>
                    <button 
                      onClick={() => setAlignment('center')} 
                      className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] transition ${alignment === 'center' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                      title="Center Align"
                    >C</button>
                    <button 
                      onClick={() => setAlignment('right')} 
                      className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] transition ${alignment === 'right' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                      title="Right Align"
                    >R</button>
                    <button 
                      onClick={() => setAlignment('justify')} 
                      className={`px-1.5 py-0.5 text-xs hover:bg-[#faf8f5] transition ${alignment === 'justify' ? 'bg-[#f3efe9] font-bold text-[#785131]' : 'text-[#6b5a4f]'}`}
                      title="Justify"
                    >J</button>
                  </div>
                </div>

                <div className="text-[10px] text-green-700 bg-green-50 px-2 py-0.5 rounded-full border border-green-200 font-semibold flex items-center gap-1">
                  <span className="w-1 h-1 rounded-full bg-green-500"></span>
                  Doc Mode
                </div>
              </div>

              {/* White Sheet of Paper writing pad */}
              <div className="bg-white p-10 md:p-14 min-h-[750px] flex flex-col">
                <input
                  type="text"
                  placeholder="Give your work a title..."
                  value={workTitle}
                  onChange={(e) => setWorkTitle(e.target.value)}
                  className="w-full text-3xl font-bold tracking-tight text-[#1c1917] border-b border-[#f3efe9] pb-4 mb-6 focus:outline-none placeholder-[#d1c8b9]"
                />

                <textarea
                  placeholder="Begin your creative journey here..."
                  value={newWork}
                  onChange={(e) => setNewWork(e.target.value)}
                  className={`
                    w-full
                    flex-grow
                    focus:outline-none
                    text-base
                    text-[#1c1917]
                    placeholder-[#a89f91]
                    resize-none
                    min-h-[600px]
                    ${fontFamily}
                  `}
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: lineHeight,
                    textAlign: alignment,
                  }}
                />

                <div className="border-t border-[#f5f1e9] pt-4 mt-6 flex justify-between items-center text-xs text-[#6b5a4f] font-medium">
                  <div>Word count: {getWordCount(newWork)} words</div>
                  <div>Press save at top right to commit draft</div>
                </div>
              </div>

            </div>
          </div>

          {/* Right Sidebar - Drag & Drop Submit Work Panel */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-2xl border border-[#e7e1d5] p-5 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-[#1c1917] flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5" />
                </svg>
                Submit to Editor
              </h2>
              
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDragEnter={() => setIsDraggingOver(true)}
                onDragLeave={() => setIsDraggingOver(false)}
                onDrop={handleDrop}
                className={`
                  border-2 border-dashed rounded-2xl p-6 text-center transition-all duration-200
                  ${isDraggingOver 
                    ? 'border-[#785131] bg-[#f5f1e9] scale-[1.02]' 
                    : 'border-[#dcd4c4] bg-[#faf8f5] hover:border-[#785131]'
                  }
                  ${droppedItem ? 'hidden' : 'block'}
                `}
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8 text-[#a89f91] mx-auto mb-2 animate-pulse">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                <p className="text-xs font-semibold text-[#1c1917] mb-1">Drag work/file here</p>
                <p className="text-[10px] text-[#6b5a4f]">Drag a draft or file card from the left panel to submit</p>
              </div>

              {droppedItem && (
                <div className="bg-[#faf8f5] rounded-xl border border-[#e7e1d5] p-4 space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between pb-2 border-b border-[#e7e1d5]">
                    <div className="flex items-center gap-1.5 truncate flex-1">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-green-700 shrink-0">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                      </svg>
                      <span className="text-xs font-bold text-[#1c1917] truncate">{droppedItem.title}</span>
                    </div>
                    <button 
                      onClick={() => setDroppedItem(null)} 
                      className="text-xs text-red-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#6b5a4f] mb-1">
                      Notes for Editor (Optional)
                    </label>
                    <textarea
                      placeholder="Provide any feedback requests, guidelines, or context for the editor..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="
                        w-full
                        border
                        border-[#e7e1d5]
                        rounded-xl
                        px-3
                        py-2
                        text-xs
                        focus:outline-none
                        focus:ring-2
                        focus:ring-[#926b47]/20
                        focus:border-[#926b47]
                        hover:border-[#c5bba6]
                        h-24
                        font-serif
                        text-[#1c1917]
                        placeholder-[#a89f91]
                        resize-none
                      "
                    />
                  </div>

                  <button
                    onClick={() => handleSubmitWork(droppedItem.id)}
                    className="
                      w-full
                      bg-[#785131]
                      hover:bg-[#5c3e25]
                      text-white
                      py-2
                      rounded-xl
                      font-semibold
                      text-xs
                      transition-all
                      duration-200
                      shadow-sm
                      hover:shadow-md
                      cursor-pointer
                    "
                  >
                    Submit Work
                  </button>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Sliding Version History Drawer */}
      <div 
        className={`fixed inset-y-0 right-0 z-50 w-80 bg-white border-l border-[#e7e1d5] shadow-2xl transition-all duration-300 ease-out transform ${
          showHistoryDrawer ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="bg-[#faf8f5] px-5 py-4 border-b border-[#e7e1d5] flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1c1917] flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4 text-[#785131]">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                </svg>
                Version History
              </h3>
              <p className="text-[10px] text-[#6b5a4f] mt-0.5 truncate max-w-[200px]">
                {works.find(w => w.id === selectedWork)?.title || "Draft"}
              </p>
            </div>
            <button 
              onClick={() => setShowHistoryDrawer(false)}
              className="text-[#6b5a4f] hover:text-[#1c1917] hover:bg-[#f3efe9] p-1.5 rounded-lg transition cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {versions.length === 0 ? (
              <div className="text-center py-10">
                <div className="text-[#a89f91] mb-2 font-serif italic text-xs animate-pulse">Loading history...</div>
              </div>
            ) : (
              versions.map((ver) => (
                <div 
                  key={ver.id} 
                  className="bg-[#faf8f5] border border-[#e7e1d5] rounded-xl p-3.5 hover:border-[#785131] transition-all group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#f3efe9] text-[#785131]">
                        v{ver.versionNumber}
                      </span>
                      <p className="text-[11px] font-semibold text-[#1c1917] truncate max-w-[220px]">{ver.title}</p>
                      <p className="text-[9px] text-[#6b5a4f]">{ver.savedAt}</p>
                      <p className="text-[9px] text-[#a89f91] font-medium">{ver.wordCount} words</p>
                    </div>
                  </div>
                  
                  {/* Actions */}
                  <div className="mt-3 flex gap-1.5">
                    <button 
                      onClick={() => setPreviewVersion(ver)}
                      className="flex-1 bg-white border border-[#e7e1d5] hover:bg-[#f3efe9] text-[#785131] text-[10px] font-bold py-1.5 rounded-lg transition cursor-pointer text-center font-sans"
                    >
                      Preview
                    </button>
                    <button 
                      onClick={() => setCompareVersion(ver)}
                      className="flex-1 bg-white border border-[#e7e1d5] hover:bg-[#f3efe9] text-[#785131] text-[10px] font-bold py-1.5 rounded-lg transition cursor-pointer text-center font-sans"
                    >
                      Compare
                    </button>
                    <button 
                      onClick={() => handleRestoreVersion(ver)}
                      className="flex-1 bg-[#785131] hover:bg-[#5c3e25] text-white text-[10px] font-bold py-1.5 rounded-lg transition cursor-pointer text-center font-sans"
                    >
                      Restore
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Backdrop for drawer */}
      {showHistoryDrawer && (
        <div 
          onClick={() => setShowHistoryDrawer(false)}
          className="fixed inset-0 z-45 bg-black/15 backdrop-blur-[2px] transition-all"
        />
      )}

      {/* Premium Preview Modal */}
      {previewVersion && (
        <div className="fixed inset-0 z-55 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4">
          <div className="bg-white border border-[#e7e1d5] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-[#faf8f5] px-6 py-4 border-b border-[#e7e1d5] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-[#f3efe9] text-[#785131]">
                    Version {previewVersion.versionNumber}
                  </span>
                  <h3 className="text-base font-bold text-[#1c1917] truncate max-w-[350px]">{previewVersion.title}</h3>
                </div>
                <p className="text-[10px] text-[#6b5a4f] mt-0.5">Saved on {previewVersion.savedAt} • {previewVersion.wordCount} words</p>
              </div>
              <button 
                onClick={() => setPreviewVersion(null)}
                className="text-[#6b5a4f] hover:text-[#1c1917] hover:bg-[#f3efe9] p-1.5 rounded-lg transition cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content Preview Sheet */}
            <div className="flex-1 overflow-y-auto p-8 md:p-12 bg-white">
              <h1 className="text-2xl font-bold tracking-tight text-[#1c1917] border-b border-[#f3efe9] pb-3 mb-5 font-serif">
                {previewVersion.title}
              </h1>
              <div 
                className={`text-base text-[#1c1917] leading-relaxed whitespace-pre-wrap ${fontFamily}`}
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: lineHeight,
                  textAlign: alignment
                }}
              >
                {previewVersion.content}
              </div>
            </div>

            {/* Footer */}
            <div className="bg-[#faf8f5] px-6 py-3.5 border-t border-[#e7e1d5] flex items-center justify-end gap-3">
              <button 
                onClick={() => setPreviewVersion(null)}
                className="border border-[#e7e1d5] hover:bg-white text-[#1c1917] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              >
                Close Preview
              </button>
              <button 
                onClick={() => handleRestoreVersion(previewVersion)}
                className="bg-[#785131] hover:bg-[#5c3e25] text-white px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shadow-sm"
              >
                Restore this Version
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version Comparison Modal */}
      {compareVersion && (
        <div className="fixed inset-0 z-55 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white border border-[#e7e1d5] rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="bg-[#faf8f5] px-6 py-4 border-b border-[#e7e1d5] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1c1917] flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-5 h-5 text-[#785131]">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21 3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0-4.5 4.5M21 7.5H7.5" />
                  </svg>
                  Compare Version {compareVersion.versionNumber} with Current Editor State
                </h3>
                <p className="text-[10px] text-[#6b5a4f] mt-0.5">
                  Comparing revisions of <span className="font-semibold">"{works.find(w => w.id === selectedWork)?.title}"</span>
                </p>
              </div>
              <button 
                onClick={() => setCompareVersion(null)}
                className="text-[#6b5a4f] hover:text-[#1c1917] hover:bg-[#f3efe9] p-1.5 rounded-lg transition cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Meta info headers */}
            <div className="bg-[#fcfbfa] px-6 py-3 border-b border-[#e7e1d5] grid grid-cols-2 gap-4 text-xs font-medium text-[#6b5a4f]">
              <div className="border-r border-[#e7e1d5] pr-4">
                <p className="text-[10px] uppercase font-bold text-[#785131] mb-1">Original Revision (v{compareVersion.versionNumber})</p>
                <p className="text-[#1c1917] font-semibold">{compareVersion.title}</p>
                <p className="text-[10px] text-[#8a7b70] mt-0.5">Saved: {compareVersion.savedAt} • {compareVersion.wordCount} words</p>
              </div>
              <div className="pl-2">
                <p className="text-[10px] uppercase font-bold text-[#785131] mb-1">Current Active Draft</p>
                <p className="text-[#1c1917] font-semibold">{workTitle || "Untitled"}</p>
                <p className="text-[10px] text-[#8a7b70] mt-0.5">Current: {getWordCount(newWork)} words</p>
              </div>
            </div>

            {/* Diff View Box */}
            <div className="flex-1 overflow-y-auto bg-white p-4 font-mono text-xs select-text">
              <div className="border border-[#e7e1d5] rounded-xl overflow-hidden divide-y divide-[#f3efe9]">
                {(() => {
                  const diffs = diffLines(compareVersion.content, newWork);
                  let lineOld = 1;
                  let lineNew = 1;
                  
                  return diffs.map((d, index) => {
                    const oldNo = d.type !== "added" ? lineOld++ : "";
                    const newNo = d.type !== "removed" ? lineNew++ : "";
                    
                    let rowBg = "hover:bg-[#faf8f5]";
                    let rowText = "text-[#1c1917]";
                    let sign = " ";
                    let signBg = "text-[#a89f91]";
                    
                    if (d.type === "added") {
                      rowBg = "bg-green-50/70 hover:bg-green-50 border-l-[3px] border-green-500";
                      rowText = "text-green-800";
                      sign = "+";
                      signBg = "text-green-600 font-bold";
                    } else if (d.type === "removed") {
                      rowBg = "bg-red-50/70 hover:bg-red-50 border-l-[3px] border-red-500";
                      rowText = "text-red-800";
                      sign = "-";
                      signBg = "text-red-600 font-bold";
                    }
                    
                    return (
                      <div key={index} className={`flex items-stretch ${rowBg} min-h-6`}>
                        {/* Old Line Number */}
                        <div className="w-10 text-right pr-2 text-[10px] text-[#a89f91] select-none bg-[#faf8f5] py-0.5 border-r border-[#e7e1d5] shrink-0 font-sans">
                          {oldNo}
                        </div>
                        {/* New Line Number */}
                        <div className="w-10 text-right pr-2 text-[10px] text-[#a89f91] select-none bg-[#faf8f5] py-0.5 border-r border-[#e7e1d5] shrink-0 font-sans">
                          {newNo}
                        </div>
                        {/* Diff Sign */}
                        <div className={`w-6 text-center select-none py-0.5 shrink-0 ${signBg}`}>
                          {sign}
                        </div>
                        {/* Line Content */}
                        <div className={`flex-1 pl-2 py-0.5 whitespace-pre-wrap break-all ${rowText}`}>
                          {d.value}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Footer */}
            <div className="bg-[#faf8f5] px-6 py-3.5 border-t border-[#e7e1d5] flex items-center justify-between">
              <div className="flex gap-4 text-[10px] text-[#6b5a4f] font-medium select-none">
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-red-100 border border-red-300 rounded"></span>
                  <span>Deleted Lines</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 bg-green-100 border border-green-300 rounded"></span>
                  <span>Added Lines</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setCompareVersion(null)}
                  className="border border-[#e7e1d5] hover:bg-white text-[#1c1917] px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer font-sans"
                >
                  Close Comparison
                </button>
                <button 
                  onClick={() => {
                    handleRestoreVersion(compareVersion);
                    setCompareVersion(null);
                  }}
                  className="bg-[#785131] hover:bg-[#5c3e25] text-white px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shadow-sm font-sans"
                >
                  Restore this Version
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WriterDashboard;
