# Code2Print

GitHub Pages hosts the entire frontend. Google Apps Script is a separate email-only endpoint.

## Architecture

- GitHub Pages: `index.html`, CSS and JavaScript.
- Browser: validates the form and generates the PDF with jsPDF.
- Google Apps Script: receives the finished PDF and sends it to the student using `GmailApp`.
- No Node.js server, database, or Apps Script-hosted frontend is used.

## 1. Configure the Apps Script email endpoint

1. Open https://script.google.com/ and create a new project called `Code2Print-Mailer`.
2. Copy `appscript/Code.gs` into the Apps Script editor.
3. In Project Settings, enable showing `appsscript.json` if you want to copy the manifest; the included manifest requests Gmail send permission only.
4. Save.
5. Deploy → New deployment → Web app.
6. Execute as: Me.
7. Access: choose the narrowest option that works for your college. Public access may be restricted by a Google Workspace administrator.
8. Deploy and authorize Gmail sending.
9. Copy the deployed URL ending in `/exec`.

## 2. Connect the frontend to Apps Script

Open `assets/js/app.js` and replace:

```js
const APPS_SCRIPT_URL = "PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE";
```

with your actual deployed `/exec` URL.

The Apps Script URL is an endpoint, not a password. Still, protect it against abuse using account-access restrictions or additional verification. Do not put Gmail passwords, app passwords, or OAuth client secrets in the frontend.

## 3. Run locally

You can open `index.html` in a browser or use VS Code Live Server to test form UI and PDF download. Email submission requires the deployed Apps Script endpoint and a valid Apps Script URL.

## 4. Deploy the frontend to GitHub Pages

1. Create a GitHub repository, for example `Code2Print`.
2. Commit and push the root files and folders.
3. GitHub repository → Settings → Pages.
4. Under Build and deployment, select Deploy from a branch.
5. Select `main` and `/ (root)`, then Save.
6. Open the published GitHub Pages URL.

## 5. Update workflow

- Frontend changes: edit in VS Code, `git add .`, `git commit`, `git push`. GitHub Pages updates.
- Apps Script changes: edit `appscript/Code.gs` in VS Code, copy/paste into the Apps Script editor (or use clasp if you prefer), then update the existing Apps Script deployment with a new version. The frontend URL stays the same.

## Important technical and security notes

- PDF generation is entirely client-side using jsPDF loaded from cdnjs. If the CDN is unavailable, PDF generation will not work until the library loads.
- The PDF is sent to Apps Script as Base64 in a POST request. This implementation has an 8 MB decoded PDF limit. Large payloads may also hit Google Apps Script request or execution limits.
- Apps Script sends mail from the Google account that deployed the web app, not from the student's Gmail account. The recipient is the student's entered email.
- A typed email address does not prove ownership. Consider restricting the portal to college Google accounts or adding email verification.
- The public endpoint can be abused to consume Gmail quotas. For a college-wide deployment, add robust access control, rate limiting and monitoring. A static GitHub Pages frontend cannot keep a shared secret hidden.
- Do not execute student source code. Code is included in the PDF as text.
- No database or Drive storage is used.
- The Apps Script response is relayed to the parent page using a hidden iframe and `postMessage`; test this with your actual deployed web app and account access settings before launch.


## Form fields
The simplified student form asks only for full name, roll number, Gmail address, source code, program input, and program output. The PDF is generated in the browser; Apps Script only emails the PDF.
