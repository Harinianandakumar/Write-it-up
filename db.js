import sqlite3 from "sqlite3";
import { open } from "sqlite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(__dirname, "stories.db");

// Initialize Database connection
export async function initDb() {
  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  // Create Users Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      fullName TEXT,
      role TEXT NOT NULL,
      writerType TEXT
    )
  `);

  // Create Works/Drafts Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS works (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      createdAt TEXT,
      wordCount INTEGER,
      isUploadedFile INTEGER DEFAULT 0,
      fileName TEXT,
      fileSize TEXT,
      fileType TEXT,
      writerEmail TEXT NOT NULL
    )
  `);

  // Create Work Versions Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS work_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workId INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      wordCount INTEGER NOT NULL,
      savedAt TEXT NOT NULL,
      versionNumber INTEGER NOT NULL,
      FOREIGN KEY (workId) REFERENCES works(id) ON DELETE CASCADE
    )
  `);

  // Create Submissions/Reviews Table
  await db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      workId REAL,
      storyId REAL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      writerName TEXT,
      writerEmail TEXT NOT NULL,
      isStarred INTEGER DEFAULT 0,
      notes TEXT,
      uploadedFiles TEXT, -- JSON stringified array
      submittedAt TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      decision TEXT,
      correctedContent TEXT,
      editorComments TEXT,
      suggestions TEXT, -- JSON stringified array
      highlights TEXT   -- JSON stringified array
    )
  `);

  // Seed default data if tables are empty
  await seedDb(db);

  return db;
}

async function seedDb(db) {
  // 1. Seed Users
  const userCount = await db.get("SELECT COUNT(*) as count FROM users");
  if (userCount.count === 0) {
    console.log("Seeding mock users...");
    const mockUsers = [
      { email: "writer@example.com", password: "password", fullName: "Writer Jane", role: "writer", writerType: "fiction" },
      { email: "editor@example.com", password: "password", fullName: "Editor John", role: "editor", writerType: "editor" },
      { email: "hemingway@example.com", password: "password", fullName: "Ernest Hemingway", role: "writer", writerType: "fiction" }
    ];

    for (const u of mockUsers) {
      await db.run(
        "INSERT INTO users (email, password, fullName, role, writerType) VALUES (?, ?, ?, ?, ?)",
        [u.email, u.password, u.fullName, u.role, u.writerType]
      );
    }
  }

  // 2. Seed default submissions if submissions are empty
  const subCount = await db.get("SELECT COUNT(*) as count FROM submissions");
  if (subCount.count === 0) {
    console.log("Seeding mock submissions...");
    
    // Sub 1: The Lighthouse Journey (Pending)
    await db.run(`
      INSERT INTO submissions (
        id, workId, storyId, title, content, writerName, writerEmail, isStarred, notes, uploadedFiles, submittedAt, status, decision, correctedContent, editorComments, suggestions, highlights
      ) VALUES (
        1, 101, 101, 
        'The Lighthouse Journey', 
        'The light of the lighthouse sliced through the thick evening fog like a silver needle through dark velvet. Mrs. Ramsay looked out, wondering if the weather would hold for tomorrow. She could hear the rhythmic crashing of the waves against the stone foundation. It was a sound that had rocked her children to sleep for years, yet tonight it felt heavy, laden with an unspoken question...', 
        'Virginia Woolf', 'virginia@example.com', 
        0, 
        'I am trying to capture a stream-of-consciousness feel here. Please let me know if the transitions are too abrupt, especially between Mrs. Ramsay''s internal thoughts and the descriptions of the sea.', 
        '[]', 
        'Today, 4:15 PM', 
        'pending', 
        NULL, 
        '', 
        '', 
        '[]', 
        '[]'
      )
    `);

    // Sub 2: The Stream in Autumn (In-Progress)
    await db.run(`
      INSERT INTO submissions (
        id, workId, storyId, title, content, writerName, writerEmail, isStarred, notes, uploadedFiles, submittedAt, status, decision, correctedContent, editorComments, suggestions, highlights
      ) VALUES (
        2, 102, 102, 
        'The Stream in Autumn', 
        'The water was cold and clear. It ran fast over the white stones. Nick stood by the edge of the pool. He could see the trout holding themselves against the current. The sun was warm on his back, but the breeze smelled of dry leaves and pine. He rigged his line carefully. He did not want to rush. The big trout were in the deep shadow beneath the log...', 
        'Ernest Hemingway', 'hemingway@example.com', 
        1, 
        'Looking for editing on sentence structure. Kept it brief as usual, but want to make sure the rhythm is right. No edits to the ending, please.', 
        '[]', 
        'Yesterday, 11:30 AM', 
        'in-progress', 
        NULL, 
        'The water was cold and clear. It ran fast over the white stone bed. Nick stood by the edge of the pool. He could see the large trout holding themselves steady against the current. The sun was warm on his back, but the breeze smelled of dry leaves and pine needle. He rigged his line carefully. He did not want to rush. The big trout lay in the deep shadow beneath the log...', 
        'Excellent economy of words. I made some minor tweaks for flow, and suggested a few stronger descriptive terms to paint the picture more vividly without compromising your signature style.', 
        '["Line 2: ''white stone bed'' flows slightly better than ''white stones''","Line 4: Added ''steady'' to describe the trout position in current","Line 5: ''pine needle'' sounds more aromatic"]', 
        '[{"text":"white stones","suggestion":"''white stone bed'' flows slightly better than ''white stones''","lineNo":2,"start":41,"end":53}]'
      )
    `);

    // Sub 3: A Night in West Egg (Reviewed & Approved)
    await db.run(`
      INSERT INTO submissions (
        id, workId, storyId, title, content, writerName, writerEmail, isStarred, notes, uploadedFiles, submittedAt, status, decision, correctedContent, editorComments, suggestions, highlights
      ) VALUES (
        3, 103, 103, 
        'A Night in West Egg', 
        'The music drifted across the harbor, a faint, syncopated melody that blended with the laughter from the gardens. Gatsby''s house was lit from top to bottom, a palace of spun glass and golden thread. I watched the cars arrive in the driveway, discharging their passengers like colorful birds into the warm summer night. Daisy had not come yet...', 
        'F. Scott Fitzgerald', 'fitzgerald@example.com', 
        0, 
        'Please help polish the descriptions. I want it to sound lavish but not overwrought.', 
        '[]', 
        'Jun 23, 2026', 
        'reviewed', 
        'approved', 
        'The music drifted across the harbor, a faint, syncopated melody that blended with the laughter from the lawns. Gatsby''s house was lit from top to bottom, a palace of spun glass and golden light. I watched the cars arrive in the driveway, discharging their passengers like colorful birds into the warm summer night. Daisy had not come yet...', 
        'Breathtaking prose! I changed ''gardens'' to ''lawns'' to fit the estate scale, and replaced ''golden thread'' with ''golden light'' to keep it luminous. Keep writing!', 
        '["Line 1: ''lawns'' fits the estate setting better than ''gardens''","Line 2: ''golden light'' provides a better visual contrast"]', 
        '[{"text":"golden thread","suggestion":"''golden light'' provides a better visual contrast","lineNo":2,"start":161,"end":174}]'
      )
    `);
  }
}
