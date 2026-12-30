/**
 * Code2Print - email-only Google Apps Script endpoint.
 * GitHub Pages hosts the application. The browser creates the PDF.
 * This script only receives the finished PDF and emails it to the student.
 */

const APP_NAME = "Code2Print";
const MAX_PDF_BYTES = 8 * 1024 * 1024;

function doGet() {
  return ContentService
    .createTextOutput("Code2Print email service is running.")
    .setMimeType(ContentService.MimeType.TEXT);
}

function doPost(e) {
  let requestId = "";
  try {
    if (!e || !e.parameter || !e.parameter.payload) {
      throw new Error("Missing submission payload.");
    }

    const payload = JSON.parse(e.parameter.payload);
    requestId = String(payload.requestId || "");
    validatePayload_(payload);

    const bytes = Utilities.base64Decode(payload.pdfBase64);
    if (bytes.length > MAX_PDF_BYTES) {
      throw new Error("PDF is too large. Please reduce the code or output and try again.");
    }

    const fileName = sanitizeFileName_(payload.fileName || "Code2Print.pdf");
    const pdfBlob = Utilities.newBlob(bytes, MimeType.PDF, fileName);
    const recipient = String(payload.email).trim();
    const studentName = clean_(payload.studentName, 100);
    const rollNumber = clean_(payload.rollNumber, 40);

    GmailApp.sendEmail(
      recipient,
      "Code2Print | Practical submission | " + rollNumber,
      "Hello " + studentName + ",\n\nYour Code2Print practical PDF is attached.\n\nRoll number: " + rollNumber + "\n\nPlease verify the document before printing.\n\nRegards,\n" + APP_NAME,
      {
        attachments: [pdfBlob],
        name: APP_NAME
      }
    );

    return responsePage_({
      success: true,
      requestId: requestId,
      email: recipient,
      message: "Email sent successfully."
    });
  } catch (error) {
    return responsePage_({
      success: false,
      requestId: requestId,
      message: error && error.message ? error.message : "Unable to send email."
    });
  }
}

function validatePayload_(p) {
  if (!p || typeof p !== "object") throw new Error("Invalid submission.");
  ["requestId", "email", "studentName", "rollNumber", "pdfBase64"].forEach(function (key) {
    if (!String(p[key] || "").trim()) throw new Error("Missing required field: " + key);
  });

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(p.email).trim())) {
    throw new Error("Please provide a valid email address.");
  }

  if (String(p.pdfBase64).length > Math.ceil(MAX_PDF_BYTES * 4 / 3) + 100) {
    throw new Error("PDF is too large.");
  }
}

function clean_(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function sanitizeFileName_(name) {
  let safe = String(name || "Code2Print.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!/\.pdf$/i.test(safe)) safe += ".pdf";
  return safe.slice(0, 120);
}

function responsePage_(result) {
  const json = JSON.stringify(result).replace(/</g, "\\u003c");
  const html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<script>window.top.postMessage(Object.assign({type:"CODE2PRINT_RESULT"},' + json + '),"*");<\/script>' +
    '</body></html>';

  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
