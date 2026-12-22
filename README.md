# Clarity — Smart Quiz & Examination System

An offline-first quiz and examination application built with HTML5, CSS3, and vanilla JavaScript. The interface uses a full dark, low-contrast charcoal palette with muted sage accents and warm secondary colors.

## Run the project on Windows

1. Extract the complete ZIP archive.
2. Open the `smart-quiz-system` folder.
3. Double-click `OPEN-CLARITY.bat`.
4. The batch file starts a local web server and opens `http://127.0.0.1:8000` in your browser.
5. Keep the minimized server window open while using the application.

The local server is used so the browser can provide the Web Crypto API needed for password hashing. If the batch file cannot find Python, open a terminal in this folder and run:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000`.

## Accounts

Clarity includes local registration, sign-in, and sign-out. Create an account with:

- Full name
- Unique username (3–20 letters, numbers, underscores, or hyphens)
- Password (at least 8 characters)

Each account has its own question bank, attempt history, analytics, settings, and saved examination. Signing out keeps the account's data in the browser. Sign in again with the same username and password to restore it. The first account created can inherit question and progress data from the earlier single-user edition, if that old data is still present in browser storage.

Passwords are stored as salted PBKDF2-SHA-256 hashes rather than plain text. This remains an educational, browser-only authentication demonstration. The account database and app code are accessible to the person using the browser. It does not provide server-side authorization, secure account recovery, cloud backup, or cross-device synchronization. Do not use it for sensitive information or real high-stakes examinations.

## Features

- Dashboard with attempt counts, average score, accuracy, recent activity, and a score chart.
- Practice mode with immediate answer feedback and explanations.
- Adaptive practice difficulty: starts at medium, moves up after three consecutive correct answers, and moves down after two consecutive incorrect answers.
- Timed examinations with a fixed question set, countdown, question navigation, review flags, and automatic submission.
- Question bank with add, edit, delete, search, and restore-starter-bank actions.
- Performance analytics grouped by subject and topic.
- Attempt history and mistake notebook.
- Responsive desktop, tablet, and mobile layout.
- Per-account local persistence through `localStorage`.
- Saved examinations can be resumed after refreshing in the same browser.

## Project structure

```text
smart-quiz-system/
├── index.html
├── OPEN-CLARITY.bat
├── README.md
├── START-HERE.txt
├── css/
│   └── style.css
└── js/
    ├── app.js
    ├── auth.js
    ├── analytics.js
    ├── exam.js
    ├── questions.js
    ├── quiz.js
    └── storage.js
```

## How to use

1. Create an account or sign in.
2. Open **Question bank** to inspect the starter questions or add your own.
3. Open **Practice** to choose a subject, topic, difficulty, and question count.
4. Open **Examinations** to configure a timed assessment. Answers and explanations are revealed after submission.
5. Review **Analytics**, **Attempt history**, and **Mistake notebook** after completing sessions.
6. Use the arrow button beside your profile in the sidebar to sign out.

## Add your own questions

Use **Question bank → Add question**. Every question needs a subject, topic, difficulty, question text, four options, and a correct option. An explanation is recommended.

Question objects in `js/questions.js` use this format:

```javascript
{
  id: "my-question-01",
  subject: "JavaScript",
  topic: "Arrays",
  difficulty: "easy", // easy, medium, or hard
  question: "Which method adds an item to the end of an array?",
  options: ["push()", "pop()", "shift()", "slice()"],
  correctIndex: 0, // zero-based: 0=A, 1=B, 2=C, 3=D
  explanation: "push() appends an item to the end of an array."
}
```

## Important limitations

- Accounts, question banks, attempts, and exam state are stored only in the current browser's local storage. Clearing site data can erase them.
- The same browser profile on the same device is required to access the same local accounts and progress.
- Users can inspect and modify client-side data and answer keys with browser developer tools.
- The examination timer and scoring run in the browser and cannot provide secure, proctored, high-stakes examination controls.

A production platform needs a backend, database, server-side password verification, authenticated sessions, authorization checks, server-side answer evaluation, secure exam timing, and backups.

## Reset data

Use **Question bank → Restore starter bank** to restore the built-in question set without deleting attempt history. To remove a local account and its data, clear this site's local storage in the browser. The current interface does not yet include an account-deletion control.
