import express from "express";
import cors from "cors";
import { initDb } from "./db.js";

const app = express();
app.use(cors());
app.use(express.json());

let db;

// Initialize Database before starting the server
initDb()
  .then((database) => {
    db = database;
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });

// --- API ROUTES ---

// 1. Auth: Register
app.post("/api/auth/register", async (req, res) => {
  const { email, password, fullName, role, writerType } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const existingUser = await db.get("SELECT * FROM users WHERE email = ?", [email.toLowerCase()]);
    if (existingUser) {
      return res.status(400).json({ error: "Email is already registered" });
    }

    const result = await db.run(
      "INSERT INTO users (email, password, fullName, role, writerType) VALUES (?, ?, ?, ?, ?)",
      [email.toLowerCase(), password, fullName, role || "writer", writerType || "fiction"]
    );

    const newUser = await db.get("SELECT id, email, fullName, role, writerType FROM users WHERE id = ?", [result.lastID]);
    res.status(201).json(newUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to register user" });
  }
});

// 2. Auth: Login
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const user = await db.get("SELECT * FROM users WHERE email = ?", [email.toLowerCase()]);
    if (!user || user.password !== password) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    res.json({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      writerType: user.writerType
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to login" });
  }
});

// 3. Works: Get all works for writer
app.get("/api/works", async (req, res) => {
  const email = req.headers["x-user-email"] || req.query.email;
  if (!email) {
    return res.status(400).json({ error: "Email header (x-user-email) or query param is required" });
  }

  try {
    const works = await db.all("SELECT * FROM works WHERE writerEmail = ? ORDER BY id DESC", [email.toLowerCase()]);
    res.json(works);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to retrieve works" });
  }
});

// 4. Works: Create new work
app.post("/api/works", async (req, res) => {
  const { title, content, createdAt, wordCount, isUploadedFile, fileName, fileSize, fileType, writerEmail } = req.body;
  if (!title || !content || !writerEmail) {
    return res.status(400).json({ error: "Title, content and writerEmail are required" });
  }

  try {
    const result = await db.run(
      `INSERT INTO works (title, content, createdAt, wordCount, isUploadedFile, fileName, fileSize, fileType, writerEmail) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        content,
        createdAt || new Date().toLocaleDateString(),
        wordCount || 0,
        isUploadedFile ? 1 : 0,
        fileName || null,
        fileSize || null,
        fileType || null,
        writerEmail.toLowerCase()
      ]
    );

    const workId = result.lastID;
    const savedAt = new Date().toLocaleString();
    await db.run(
      `INSERT INTO work_versions (workId, title, content, wordCount, savedAt, versionNumber)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [workId, title, content, wordCount || 0, savedAt, 1]
    );

    const newWork = await db.get("SELECT * FROM works WHERE id = ?", [workId]);
    res.status(201).json(newWork);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create work" });
  }
});

// 5. Works: Update existing work
app.put("/api/works/:id", async (req, res) => {
  const { id } = req.params;
  const { title, content, wordCount } = req.body;

  try {
    const existingWork = await db.get("SELECT * FROM works WHERE id = ?", [id]);
    if (!existingWork) {
      return res.status(404).json({ error: "Work not found" });
    }

    const updatedTitle = title !== undefined ? title : existingWork.title;
    const updatedContent = content !== undefined ? content : existingWork.content;
    const updatedWordCount = wordCount !== undefined ? wordCount : existingWork.wordCount;

    await db.run(
      "UPDATE works SET title = ?, content = ?, wordCount = ? WHERE id = ?",
      [updatedTitle, updatedContent, updatedWordCount, id]
    );

    // Save version history
    const latestVer = await db.get("SELECT MAX(versionNumber) as maxVer FROM work_versions WHERE workId = ?", [id]);
    const nextVer = (latestVer.maxVer || 0) + 1;
    const savedAt = new Date().toLocaleString();
    await db.run(
      `INSERT INTO work_versions (workId, title, content, wordCount, savedAt, versionNumber)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, updatedTitle, updatedContent, updatedWordCount, savedAt, nextVer]
    );

    const updatedWork = await db.get("SELECT * FROM works WHERE id = ?", [id]);
    res.json(updatedWork);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update work" });
  }
});

// 6. Works: Delete work
app.delete("/api/works/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const existingWork = await db.get("SELECT * FROM works WHERE id = ?", [id]);
    if (!existingWork) {
      return res.status(404).json({ error: "Work not found" });
    }

    await db.run("DELETE FROM works WHERE id = ?", [id]);
    // Also delete version history
    await db.run("DELETE FROM work_versions WHERE workId = ?", [id]);
    res.json({ message: "Work deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete work" });
  }
});

// 6.1 Works: Get versions of a work
app.get("/api/works/:id/versions", async (req, res) => {
  const { id } = req.params;

  try {
    const versions = await db.all("SELECT * FROM work_versions WHERE workId = ? ORDER BY versionNumber DESC", [id]);
    
    // If no versions exist yet (legacy support), initialize Version 1 with the work's current state
    if (versions.length === 0) {
      const work = await db.get("SELECT * FROM works WHERE id = ?", [id]);
      if (work) {
        const savedAt = work.createdAt || new Date().toLocaleString();
        await db.run(
          `INSERT INTO work_versions (workId, title, content, wordCount, savedAt, versionNumber)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, work.title, work.content, work.wordCount || 0, savedAt, 1]
        );
        const initializedVersions = await db.all("SELECT * FROM work_versions WHERE workId = ? ORDER BY versionNumber DESC", [id]);
        return res.json(initializedVersions);
      }
    }
    
    res.json(versions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to retrieve version history" });
  }
});

// 7. Submissions: Get all submissions (filtered by role/email)
app.get("/api/submissions", async (req, res) => {
  const email = req.headers["x-user-email"] || req.query.email;
  const role = req.headers["x-user-role"] || req.query.role;

  if (!email) {
    return res.status(400).json({ error: "Email header (x-user-email) or query param is required" });
  }

  try {
    let submissions;
    if (role === "editor") {
      // Editor gets all submissions
      submissions = await db.all("SELECT * FROM submissions ORDER BY id DESC");
    } else {
      // Writer gets their own submissions
      submissions = await db.all("SELECT * FROM submissions WHERE writerEmail = ? ORDER BY id DESC", [email.toLowerCase()]);
    }

    // Parse stringified JSON arrays
    const formatted = submissions.map(sub => ({
      ...sub,
      isStarred: !!sub.isStarred,
      uploadedFiles: JSON.parse(sub.uploadedFiles || "[]"),
      suggestions: JSON.parse(sub.suggestions || "[]"),
      highlights: JSON.parse(sub.highlights || "[]")
    }));

    res.json(formatted);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to retrieve submissions" });
  }
});

// 8. Submissions: Create new submission
app.post("/api/submissions", async (req, res) => {
  const {
    workId,
    storyId,
    title,
    content,
    writerName,
    writerEmail,
    notes,
    uploadedFiles,
    submittedAt
  } = req.body;

  if (!title || !content || !writerEmail) {
    return res.status(400).json({ error: "Title, content and writerEmail are required" });
  }

  try {
    const result = await db.run(
      `INSERT INTO submissions (
        workId, storyId, title, content, writerName, writerEmail, isStarred, notes, uploadedFiles, submittedAt, status, decision, correctedContent, editorComments, suggestions, highlights
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 'pending', NULL, '', '', '[]', '[]')`,
      [
        workId || null,
        storyId || null,
        title,
        content,
        writerName || "Anonymous Writer",
        writerEmail.toLowerCase(),
        notes || "No notes provided.",
        JSON.stringify(uploadedFiles || []),
        submittedAt || new Date().toLocaleString()
      ]
    );

    const newSub = await db.get("SELECT * FROM submissions WHERE id = ?", [result.lastID]);
    res.status(201).json({
      ...newSub,
      isStarred: false,
      uploadedFiles: JSON.parse(newSub.uploadedFiles || "[]"),
      suggestions: [],
      highlights: []
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create submission" });
  }
});

// 9. Submissions: Update submission (comments, corrections, status, decision, star)
app.put("/api/submissions/:id", async (req, res) => {
  const { id } = req.params;
  const {
    isStarred,
    status,
    decision,
    correctedContent,
    editorComments,
    suggestions,
    highlights
  } = req.body;

  try {
    const existing = await db.get("SELECT * FROM submissions WHERE id = ?", [id]);
    if (!existing) {
      return res.status(404).json({ error: "Submission not found" });
    }

    // Prepare fields to update
    const updatedIsStarred = isStarred !== undefined ? (isStarred ? 1 : 0) : existing.isStarred;
    const updatedStatus = status || existing.status;
    const updatedDecision = decision !== undefined ? decision : existing.decision;
    const updatedCorrectedContent = correctedContent !== undefined ? correctedContent : existing.correctedContent;
    const updatedEditorComments = editorComments !== undefined ? editorComments : existing.editorComments;
    const updatedSuggestions = suggestions ? JSON.stringify(suggestions) : existing.suggestions;
    const updatedHighlights = highlights ? JSON.stringify(highlights) : existing.highlights;

    await db.run(
      `UPDATE submissions SET 
        isStarred = ?, 
        status = ?, 
        decision = ?, 
        correctedContent = ?, 
        editorComments = ?, 
        suggestions = ?, 
        highlights = ? 
       WHERE id = ?`,
      [
        updatedIsStarred,
        updatedStatus,
        updatedDecision,
        updatedCorrectedContent,
        updatedEditorComments,
        updatedSuggestions,
        updatedHighlights,
        id
      ]
    );

    const updated = await db.get("SELECT * FROM submissions WHERE id = ?", [id]);
    res.json({
      ...updated,
      isStarred: !!updated.isStarred,
      uploadedFiles: JSON.parse(updated.uploadedFiles || "[]"),
      suggestions: JSON.parse(updated.suggestions || "[]"),
      highlights: JSON.parse(updated.highlights || "[]")
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update submission" });
  }
});
